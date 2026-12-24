package expo.modules.brisavault

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import android.util.Base64
import org.json.JSONObject
import java.io.File
import java.nio.charset.StandardCharsets
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.PublicKey
import java.security.SecureRandom
import java.security.UnrecoverableKeyException
import java.security.spec.MGF1ParameterSpec
import java.security.spec.X509EncodedKeySpec
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.OAEPParameterSpec
import javax.crypto.spec.PSource
import javax.crypto.spec.SecretKeySpec

private const val DEPOSIT_ALIAS_PREFIX = "brisa.deposit.v1."
private const val DEPOSIT_WRAP = "RSA/ECB/OAEPWithSHA-256AndMGF1Padding"
private const val DEPOSIT_SEAL = "AES/GCM/NoPadding"
private val DEPOSIT_NAME = Regex("[A-Za-z0-9_-]{1,80}")

// The Keystore only accepts MGF1 with SHA-1 here, and the software provider would
// otherwise pick SHA-256. Both sides must receive this same explicit specification.
private val DEPOSIT_OAEP =
  OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA1, PSource.PSpecified.DEFAULT)

/**
 * Write-only box. Writing uses the public key and needs no authentication. Reading uses the
 * private key, which never leaves the Keystore and only works after the person authenticates.
 * It has its own folder and alias prefix, so the cycle checks in VaultDisk do not see it.
 * Caller serializes all operations with the vault disk lock.
 */
@android.annotation.TargetApi(30)
internal class VaultDeposits(context: Context) {
  private val folder = File(context.noBackupFilesDir, "brisa-deposit-v1")
  private val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  init {
    check(folder.isDirectory || folder.mkdirs())
  }

  /** Replaces the previous deposit of the same name. */
  fun put(name: String, payload: String) {
    val file = record(name)
    val alias = usableAlias()
    val random = SecureRandom()
    val secret = ByteArray(32).also { random.nextBytes(it) }
    val clear = payload.toByteArray(StandardCharsets.UTF_8)
    try {
      val iv = ByteArray(12).also { random.nextBytes(it) }
      val cipher = Cipher.getInstance(DEPOSIT_SEAL)
      cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(secret, "AES"), GCMParameterSpec(128, iv))
      cipher.updateAAD(aad(alias, name))
      val sealed = cipher.doFinal(clear)
      val wrapper = Cipher.getInstance(DEPOSIT_WRAP)
      wrapper.init(Cipher.ENCRYPT_MODE, publicKey(alias), DEPOSIT_OAEP)
      val wrapped = wrapper.doFinal(secret)
      val envelope = JSONObject()
        .put("version", 1)
        .put("alias", alias)
        .put("wrapped", Base64.encodeToString(wrapped, Base64.NO_WRAP))
        .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
        .put("sealed", Base64.encodeToString(sealed, Base64.NO_WRAP))
      writeAtomic(file, envelope.toString().toByteArray(StandardCharsets.UTF_8))
    } finally {
      clear.fill(0)
      secret.fill(0)
    }
  }

  /** Only inside an authenticated session. A deposit that fails to open is listed without payload. */
  fun list(): List<Map<String, String>> = names().map { name ->
    val envelope = try { readEnvelope(name) } catch (_: Exception) { null }
    val payload = try { envelope?.let { decrypt(name, it) } } catch (_: Exception) { null }
    val item = mutableMapOf("key" to name, "stamp" to (envelope?.optString("iv") ?: ""))
    if (payload != null) item["payload"] = payload
    item
  }

  /** The IV is new on every write, so it also identifies the version that was read. */
  fun remove(name: String, stamp: String, commit: VaultCommit): Boolean {
    val current = readEnvelope(name) ?: return false
    if (current.getString("iv") != stamp) return false
    commit { AtomicFile(record(name)).delete() }
    return true
  }

  /** Destroys the private key first, so an interrupted cleanup leaves nothing readable. */
  fun clear(commit: VaultCommit) {
    commit {
      for (alias in aliases()) keyStore.deleteEntry(alias)
      folder.listFiles()?.forEach { it.delete() }
    }
    check(aliases().isEmpty() && folder.list()?.isEmpty() == true)
  }

  private fun decrypt(name: String, envelope: JSONObject): String {
    check(envelope.getInt("version") == 1)
    val alias = envelope.getString("alias")
    check(alias.startsWith(DEPOSIT_ALIAS_PREFIX))
    val wrapper = Cipher.getInstance(DEPOSIT_WRAP)
    wrapper.init(Cipher.DECRYPT_MODE, checkNotNull(privateKey(alias)), DEPOSIT_OAEP)
    val secret = wrapper.doFinal(Base64.decode(envelope.getString("wrapped"), Base64.NO_WRAP))
    try {
      val iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP)
      check(secret.size == 32 && iv.size == 12)
      val cipher = Cipher.getInstance(DEPOSIT_SEAL)
      cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(secret, "AES"), GCMParameterSpec(128, iv))
      cipher.updateAAD(aad(alias, name))
      val clear = cipher.doFinal(Base64.decode(envelope.getString("sealed"), Base64.NO_WRAP))
      return try { String(clear, StandardCharsets.UTF_8) } finally { clear.fill(0) }
    } finally { secret.fill(0) }
  }

  // A lost key is left alone: clear() removes it, and nothing readable is ever thrown away here.
  private fun usableAlias(): String = aliases().firstOrNull { !permanentlyLost(it) } ?: createKey()

  /**
   * Removing the screen lock kills the private key, while the public one would keep
   * accepting deposits nobody can open. Starting an operation reveals that state. The
   * usual answer without authentication is UserNotAuthenticatedException, which is fine.
   */
  private fun permanentlyLost(alias: String): Boolean {
    return try {
      val key = privateKey(alias) ?: return true
      Cipher.getInstance(DEPOSIT_WRAP).init(Cipher.DECRYPT_MODE, key, DEPOSIT_OAEP)
      false
    } catch (_: KeyPermanentlyInvalidatedException) {
      true
    } catch (_: UnrecoverableKeyException) {
      true
    } catch (_: Exception) {
      false
    }
  }

  private fun createKey(): String {
    val alias = DEPOSIT_ALIAS_PREFIX + UUID.randomUUID().toString()
    val config = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_DECRYPT)
      .setKeySize(2048)
      // SHA-1 is authorized only because MGF1 uses it (see DEPOSIT_OAEP); some builds check it here.
      .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA1)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
      .setUserAuthenticationRequired(true)
      .setUserAuthenticationParameters(VAULT_AUTH_SECONDS, ANDROID_KEY_AUTH)
      .build()
    val generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, "AndroidKeyStore")
    generator.initialize(config)
    generator.generateKeyPair()
    return alias
  }

  /** Rebuilt outside the Keystore: the Keystore version would inherit the authentication rule. */
  private fun publicKey(alias: String): PublicKey {
    val encoded = checkNotNull(keyStore.getCertificate(alias)).publicKey.encoded
    return KeyFactory.getInstance("RSA").generatePublic(X509EncodedKeySpec(encoded))
  }

  private fun privateKey(alias: String): PrivateKey? = keyStore.getKey(alias, null) as? PrivateKey

  private fun aliases(): List<String> =
    keyStore.aliases().toList().filter { it.startsWith(DEPOSIT_ALIAS_PREFIX) }

  private fun names(): List<String> =
    (folder.list() ?: emptyArray()).filter { DEPOSIT_NAME.matches(it) }.sorted()

  private fun record(name: String): File {
    check(DEPOSIT_NAME.matches(name))
    return File(folder, name)
  }

  private fun readEnvelope(name: String): JSONObject? =
    readAtomic(record(name))?.let { JSONObject(String(it, StandardCharsets.UTF_8)) }

  private fun aad(alias: String, name: String) =
    "brisa-deposit-v1/$alias/$name".toByteArray(StandardCharsets.UTF_8)
}
