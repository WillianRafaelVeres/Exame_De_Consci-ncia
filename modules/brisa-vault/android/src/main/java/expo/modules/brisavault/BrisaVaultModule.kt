package expo.modules.brisavault

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.os.SystemClock
import android.view.WindowManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference

private const val FOCUS_RETRY_MS = 50L
private const val FOCUS_TIMEOUT_MS = 2000L
private val AUTHENTICATORS = BiometricManager.Authenticators.BIOMETRIC_STRONG or
  BiometricManager.Authenticators.DEVICE_CREDENTIAL
private val diskLock = Any()

class BrisaVaultModule : Module() {
  private val requests = ConcurrentHashMap<String, VaultRequest>()
  private val io = Executors.newSingleThreadExecutor()

  override fun definition() = ModuleDefinition {
    Name("BrisaVault")

    Function("isAvailable") { available() }
    Function("availabilityReason") { availabilityReason() }
    Function("prepare") { requestId: String, purpose: String -> prepare(requestId, purpose) }
    Function("revoke") { requestId: String -> revoke(requestId) }

    AsyncFunction("authenticate") { requestId: String, purpose: String, promise: Promise ->
      authenticate(requestId, purpose, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("read") { requestId: String, slot: String ->
      withSession(requestId, "access") { request, disk -> disk.read(request.cycleId(), slot) }
    }

    AsyncFunction("replace") { requestId: String, slot: String, expected: String?, replacement: String ->
      withSession(requestId, "access") { request, disk ->
        disk.replace(request.cycleId(), slot, expected, replacement, request::commit)
      }
    }

    AsyncFunction("seal") { requestId: String ->
      withSession(requestId, "discard") { request, disk ->
        disk.seal(request.cycleId(), request::commit) { VaultDeposits(applicationContext()).clear(request::commit) }
      }
    }

    AsyncFunction("discard") { requestId: String ->
      withSession(requestId, "discard") { request, disk -> disk.discard(request.cycleId(), request::commit) }
    }

    AsyncFunction("verifyDiscard") { requestId: String ->
      withSession(requestId, "discard") { request, disk -> disk.verifyDiscard(request.cycleId(), request::commit) }
    }

    // Writing never asks for authentication: the content is sealed with a public key.
    AsyncFunction("deposit") { key: String, payload: String ->
      withoutSession {
        check(available())
        VaultDeposits(applicationContext()).put(key, payload)
      }
    }

    AsyncFunction("listDeposits") { requestId: String ->
      withSession(requestId, "access") { _, _ -> VaultDeposits(applicationContext()).list() }
    }

    AsyncFunction("removeDeposit") { requestId: String, key: String, stamp: String ->
      withSession(requestId, "access") { request, _ ->
        VaultDeposits(applicationContext()).remove(key, stamp, request::commit)
      }
    }

    Function("hasLegacyIntentions") {
      File(applicationContext().noBackupFilesDir, "brisa-vault-v1/intentions").exists()
    }

    AsyncFunction("clearIntentions") { requestId: String ->
      withSession(requestId, "access") { request, disk -> disk.clearIntentions(request.cycleId(), request::commit) }
    }

    AsyncFunction("readOpen") { slot: String ->
      withoutSession { OpenStore(applicationContext()).read(slot) }
    }

    AsyncFunction("replaceOpen") { slot: String, expected: String?, replacement: String ->
      withoutSession { OpenStore(applicationContext()).replace(slot, expected, replacement) }
    }

    AsyncFunction("protectScreen") {
      appContext.currentActivity?.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground { revokeAll() }
    OnActivityDestroys { revokeAll() }
    OnDestroy { revokeAll(); io.shutdown() }
  }

  private fun available(): Boolean = availabilityReason() == "available"

  @android.annotation.TargetApi(30)
  private fun availabilityReason(): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return "android-version"
    val context = appContext.reactContext ?: return "native-unavailable"
    return try {
      if (context.getSystemService(KeyguardManager::class.java)?.isDeviceSecure != true) return "screen-lock"
      if (context.getSystemService(BiometricManager::class.java)
          ?.canAuthenticate(AUTHENTICATORS) != BiometricManager.BIOMETRIC_SUCCESS) return "authentication"
      "available"
    } catch (_: Exception) { "native-unavailable" }
  }

  private fun prepare(requestId: String, purpose: String): Boolean {
    if (!available() || (purpose != "access" && purpose != "discard")) return false
    return try {
      check(UUID.fromString(requestId).toString() == requestId)
      revokeAll()
      requests.putIfAbsent(requestId, VaultRequest(purpose)) == null
    } catch (_: Exception) { false }
  }

  @android.annotation.TargetApi(30)
  private fun authenticate(requestId: String, purpose: String, promise: Promise) {
    val request = requests[requestId]
    if (!available() || request == null || request.purpose != purpose || !request.launch()) {
      promise.resolve(null)
      return
    }
    try {
      val activity = checkNotNull(appContext.currentActivity)
      check(!activity.isFinishing && !activity.isDestroyed && activity.hasWindowFocus())
      // Keep the window protected for its lifetime so an older view cannot appear in Recents after revocation.
      activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      val prompt = BiometricPrompt.Builder(activity)
        .setTitle("Cofre privado do Brisa")
        .setAllowedAuthenticators(AUTHENTICATORS)
        .build()
      prompt.authenticate(request.cancelSignal, activity.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
          requests.remove(requestId, request)
          request.revoke()
          promise.resolve(null)
        }

        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
          if (result.authenticationType != BiometricPrompt.AUTHENTICATION_RESULT_TYPE_BIOMETRIC &&
              result.authenticationType != BiometricPrompt.AUTHENTICATION_RESULT_TYPE_DEVICE_CREDENTIAL) {
            revoke(requestId, request)
            promise.resolve(null)
            return
          }
          openWhenFocused(activity, requestId, request, promise, SystemClock.elapsedRealtime())
        }
      })
    } catch (_: Exception) {
      revoke(requestId, request)
      fail(promise)
    }
  }

  private fun openWhenFocused(
    activity: Activity,
    id: String,
    request: VaultRequest,
    promise: Promise,
    started: Long
  ) {
    if (requests[id] !== request || activity !== appContext.currentActivity || activity.isFinishing ||
        activity.isDestroyed || SystemClock.elapsedRealtime() - started >= FOCUS_TIMEOUT_MS) {
      revoke(id, request)
      promise.resolve(null)
      return
    }
    // A caixa do sistema pode manter o foco por um instante após a resposta.
    // O ciclo só fica ativo depois que o foco retorna à nossa Activity.
    if (!activity.hasWindowFocus()) {
      activity.window.decorView.postDelayed({ openWhenFocused(activity, id, request, promise, started) }, FOCUS_RETRY_MS)
      return
    }
    if (!request.start()) {
      promise.resolve(null)
      return
    }
    io.execute {
      try {
        val cycle = synchronized(diskLock) {
          request.checkActive()
          VaultDisk(activity.applicationContext).start(request.purpose, request::commit)
        }
        if (cycle == null) {
          revoke(id, request)
          promise.resolve(null)
        } else {
          request.cycle = cycle.id
          request.checkActive()
          promise.resolve(cycle.response())
        }
      } catch (_: Exception) {
        revoke(id, request)
        fail(promise)
      }
    }
  }

  private fun <T> withSession(id: String, purpose: String, action: (VaultRequest, VaultDisk) -> T): T {
    try {
      check(available())
      val request = checkNotNull(requests[id])
      // The person authenticated to open the vault. The app still requires the explicit
      // confirmation, so the same session may discard. A discard session never reads.
      check(request.purpose == purpose || (purpose == "discard" && request.purpose == "access"))
      val context = applicationContext()
      return synchronized(diskLock) {
        request.checkActive()
        val result = action(request, VaultDisk(context))
        request.checkActive()
        result
      }
    } catch (_: Exception) {
      revoke(id)
      throw CodedException("ERR_BRISA_VAULT", "vault-operation-failed", null)
    }
  }

  private fun applicationContext(): Context = checkNotNull(appContext.reactContext).applicationContext

  private fun <T> withoutSession(action: () -> T): T {
    try {
      return synchronized(diskLock) { action() }
    } catch (_: Exception) {
      throw CodedException("ERR_BRISA_VAULT", "vault-operation-failed", null)
    }
  }

  private fun revoke(id: String) {
    requests.remove(id)?.revoke()
  }

  private fun revoke(id: String, expected: VaultRequest) {
    if (requests.remove(id, expected)) expected.revoke()
  }

  private fun revokeAll() {
    for ((id, request) in requests) revoke(id, request)
  }

  private fun fail(promise: Promise) {
    promise.reject("ERR_BRISA_VAULT", "vault-operation-failed", null)
  }
}

private enum class RequestState { RESERVED, PENDING, ACTIVE, COMMITTING, REVOKED }

private class VaultRequest(val purpose: String) {
  val cancelSignal = CancellationSignal()
  private val state = AtomicReference(RequestState.RESERVED)
  @Volatile private var since = 0L
  @Volatile var cycle: String? = null

  fun launch(): Boolean = state.compareAndSet(RequestState.RESERVED, RequestState.PENDING)

  fun start(): Boolean {
    since = SystemClock.elapsedRealtime()
    return state.compareAndSet(RequestState.PENDING, RequestState.ACTIVE)
  }

  fun cycleId(): String = checkNotNull(cycle)

  fun checkActive() {
    val elapsed = SystemClock.elapsedRealtime() - since
    check(state.get() == RequestState.ACTIVE && elapsed in 0L until VAULT_AUTH_SECONDS * 1000L)
  }

  // Reserving the commit and revoking the lease use the same atomic state. A
  // revocation after a commit starts may leave a complete write, never a partial one.
  fun commit(action: () -> Unit) {
    checkActive()
    check(state.compareAndSet(RequestState.ACTIVE, RequestState.COMMITTING))
    try { action() } finally {
      state.compareAndSet(RequestState.COMMITTING, RequestState.ACTIVE)
    }
  }

  fun revoke() {
    if (state.getAndSet(RequestState.REVOKED) == RequestState.PENDING) cancelSignal.cancel()
    cycle = null
  }
}
