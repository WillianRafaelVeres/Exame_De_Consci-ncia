package expo.modules.brisavault

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import android.util.Base64
import org.json.JSONObject
import java.io.File
import java.io.FileNotFoundException
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.SecureRandom
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec

internal const val VAULT_AUTH_SECONDS = 300
internal val ANDROID_KEY_AUTH = KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL

internal data class VaultCycle(val id: String, val phase: String) {
  fun response(): Map<String, String> = mapOf("id" to id, "phase" to if (phase == "retired") "discarded" else phase)
}

internal typealias VaultCommit = (() -> Unit) -> Unit

/** Caller serializes all disk operations and binds each one to an authenticated session. */
@android.annotation.TargetApi(30)
internal class VaultDisk(context: Context) {
  private val folder = File(context.noBackupFilesDir, "brisa-vault-v1")
  private val marker = File(folder, "cycle")
  private val slots = setOf("legacy", "exam", "intentions")
  private val aliasPrefix = "brisa.vault.v1."
  private val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  init {
    check(folder.isDirectory || folder.mkdirs())
  }

  fun start(purpose: String, commit: VaultCommit): VaultCycle? {
    var cycle = readMarker()
    if (cycle == null) {
      check(folder.list()?.isEmpty() == true && !keyStore.aliases().toList().any { it.startsWith(aliasPrefix) })
      if (purpose != "access") return null
      cycle = provision(commit)
    }

    if (cycle.phase == "retired" && purpose == "access") {
      check(isDisposed(cycle))
      cycle = provision(commit)
    }
    if (cycle.phase == "provisioning") {
      if (purpose != "access") return null
      check(folder.list()?.all { it == marker.name } == true)
      if (!keyStore.containsAlias(alias(cycle))) {
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val config = KeyGenParameterSpec.Builder(alias(cycle), KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
          .setKeySize(256)
          .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
          .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
          .setRandomizedEncryptionRequired(true)
          .setUserAuthenticationRequired(true)
          .setUserAuthenticationParameters(VAULT_AUTH_SECONDS, ANDROID_KEY_AUTH)
          .build()
        generator.init(config)
        commit { generator.generateKey() }
      }
      verifyAuthenticatedKey(cycle)
      return cycle.copy(phase = "open").also { writeMarker(it, commit) }
    }

    if (cycle.phase == "open" && purpose == "access") verifyAuthenticatedKey(cycle)
    return cycle
  }

  fun read(id: String, slot: String): String? {
    val cycle = current(id, "open")
    return decode(cycle, slot)
  }

  fun replace(id: String, slot: String, expected: String?, replacement: String, commit: VaultCommit): Boolean {
    val cycle = current(id, "open")
    if (decode(cycle, slot) != expected) return false

    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key(cycle))
    cipher.updateAAD(aad(cycle, slot))
    check(cipher.iv.size == 12)
    val clear = replacement.toByteArray(StandardCharsets.UTF_8)
    val sealed = try { cipher.doFinal(clear) } finally { clear.fill(0) }
    val envelope = JSONObject()
      .put("version", 1)
      .put("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
      .put("sealed", Base64.encodeToString(sealed, Base64.NO_WRAP))
    write(record(slot), envelope.toString().toByteArray(StandardCharsets.UTF_8), commit)
    return true
  }

  /**
   * Pending deposits belong to the period being confessed, so they go before the seal. A resumed
   * discard finds the cycle already sealed and leaves newer deposits for the next cycle.
   */
  fun seal(id: String, commit: VaultCommit, clearDeposits: () -> Unit) {
    val cycle = current(id, "open", "discard-pending")
    if (cycle.phase == "open") {
      clearDeposits()
      writeMarker(cycle.copy(phase = "discard-pending"), commit)
    }
  }

  /** Version 2.0.2 kept the rosary intentions in the cycle. They now live in the open store. */
  fun clearIntentions(id: String, commit: VaultCommit) {
    current(id, "open")
    commit { AtomicFile(record("intentions")).delete() }
  }

  fun discard(id: String, commit: VaultCommit) {
    val cycle = current(id, "discard-pending")
    commit {
      if (keyStore.containsAlias(alias(cycle))) keyStore.deleteEntry(alias(cycle))
    }
    check(keyAbsent(cycle))
    for (slot in slots) commit { AtomicFile(record(slot)).delete() }
    check(isDisposed(cycle))
    writeMarker(cycle.copy(phase = "discarded"), commit)
  }

  fun verifyDiscard(id: String, commit: VaultCommit): Map<String, Any>? {
    val cycle = current(id, "discarded", "retired")
    if (!isDisposed(cycle)) return null
    if (cycle.phase == "discarded") writeMarker(cycle.copy(phase = "retired"), commit)
    return mapOf("cycleId" to cycle.id, "keyUnavailable" to true, "artifactsCleared" to true)
  }

  private fun provision(commit: VaultCommit): VaultCycle =
    VaultCycle(UUID.randomUUID().toString(), "provisioning").also { writeMarker(it, commit) }

  private fun current(id: String, vararg phases: String): VaultCycle {
    val cycle = checkNotNull(readMarker())
    check(cycle.id == id && cycle.phase in phases)
    return cycle
  }

  private fun readMarker(): VaultCycle? {
    val bytes = read(marker) ?: return null
    val json = JSONObject(String(bytes, StandardCharsets.UTF_8))
    check(json.getInt("version") == 1 && json.length() == 3)
    val id = json.getString("id")
    val phase = json.getString("phase")
    check(UUID.fromString(id).toString() == id && phase in setOf("provisioning", "open", "discard-pending", "discarded", "retired"))
    return VaultCycle(id, phase)
  }

  private fun writeMarker(cycle: VaultCycle, commit: VaultCommit) {
    val json = JSONObject().put("version", 1).put("id", cycle.id).put("phase", cycle.phase)
    write(marker, json.toString().toByteArray(StandardCharsets.UTF_8), commit)
  }

  private fun record(slot: String): File {
    check(slot in slots)
    return File(folder, slot)
  }

  private fun alias(cycle: VaultCycle) = aliasPrefix + cycle.id

  private fun key(cycle: VaultCycle): SecretKey =
    checkNotNull(keyStore.getKey(alias(cycle), null) as? SecretKey)

  @Suppress("DEPRECATION")
  private fun verifyAuthenticatedKey(cycle: VaultCycle) {
    val key = key(cycle)
    val factory = SecretKeyFactory.getInstance(key.algorithm, "AndroidKeyStore")
    val info = factory.getKeySpec(key, KeyInfo::class.java) as KeyInfo
    check(info.isInsideSecureHardware && info.isUserAuthenticationRequired &&
      info.userAuthenticationValidityDurationSeconds == VAULT_AUTH_SECONDS)

    // A fresh authenticated request must actually be able to use the key.
    // The challenge never leaves memory and is unrelated to private records.
    val challenge = ByteArray(32).also { SecureRandom().nextBytes(it) }
    try {
      val aad = aad(cycle, "probe")
      val encoder = Cipher.getInstance("AES/GCM/NoPadding").apply {
        init(Cipher.ENCRYPT_MODE, key)
        updateAAD(aad)
      }
      check(encoder.iv.size == 12)
      val sealed = encoder.doFinal(challenge)
      val decoder = Cipher.getInstance("AES/GCM/NoPadding").apply {
        init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, encoder.iv))
        updateAAD(aad)
      }
      val verified = decoder.doFinal(sealed)
      try { check(verified.contentEquals(challenge)) } finally { verified.fill(0) }
    } finally { challenge.fill(0) }
  }

  private fun keyAbsent(cycle: VaultCycle): Boolean =
    !keyStore.containsAlias(alias(cycle)) && keyStore.getKey(alias(cycle), null) == null

  private fun isDisposed(cycle: VaultCycle): Boolean =
    keyAbsent(cycle) && folder.list()?.all { it == marker.name } == true

  private fun aad(cycle: VaultCycle, slot: String) =
    "brisa-vault-v1/${cycle.id}/$slot".toByteArray(StandardCharsets.UTF_8)

  private fun decode(cycle: VaultCycle, slot: String): String? {
    val key = key(cycle)
    val bytes = read(record(slot)) ?: return null
    val envelope = JSONObject(String(bytes, StandardCharsets.UTF_8))
    check(envelope.getInt("version") == 1 && envelope.length() == 3)
    val iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP)
    val sealed = Base64.decode(envelope.getString("sealed"), Base64.NO_WRAP)
    check(iv.size == 12 && sealed.size >= 16)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
    cipher.updateAAD(aad(cycle, slot))
    val clear = cipher.doFinal(sealed)
    return try { String(clear, StandardCharsets.UTF_8) } finally { clear.fill(0) }
  }

  private fun read(file: File): ByteArray? = try {
    AtomicFile(file).readFully()
  } catch (error: FileNotFoundException) {
    val directory = folder.list() ?: throw error
    if (file.name in directory || file.name + ".bak" in directory || file.name + ".new" in directory) throw error
    null
  }

  private fun write(file: File, data: ByteArray, commit: VaultCommit) {
    val atomic = AtomicFile(file)
    val output = atomic.startWrite()
    var finished = false
    try {
      output.write(data)
      commit {
        atomic.finishWrite(output)
        finished = true
      }
    } finally {
      if (!finished) atomic.failWrite(output)
    }
    check(atomic.readFully().contentEquals(data))
  }
}
