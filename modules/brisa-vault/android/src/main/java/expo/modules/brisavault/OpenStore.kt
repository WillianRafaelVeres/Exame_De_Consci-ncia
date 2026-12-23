package expo.modules.brisavault

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import android.util.Base64
import org.json.JSONObject
import java.io.File
import java.io.FileNotFoundException
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val OPEN_ALIAS = "brisa.open.v1"

/**
 * Encrypted at rest with a Keystore key that asks for no authentication. Holds what the person
 * wants to read without unlocking and what must outlive a cycle. Never put exam notes here.
 * Caller serializes all operations with the vault disk lock.
 */
internal class OpenStore(context: Context) {
  private val folder = File(context.noBackupFilesDir, "brisa-open-v1")
  private val slots = setOf("intentions")
  private val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  init {
    check(folder.isDirectory || folder.mkdirs())
  }

  fun read(slot: String): String? {
    val bytes = readAtomic(record(slot)) ?: return null
    // Without the key the old content is unrecoverable and must not block new content.
    val key = existingKey() ?: return null
    val envelope = JSONObject(String(bytes, StandardCharsets.UTF_8))
    check(envelope.getInt("version") == 1)
    val iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP)
    check(iv.size == 12)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
    cipher.updateAAD(aad(slot))
    val clear = cipher.doFinal(Base64.decode(envelope.getString("sealed"), Base64.NO_WRAP))
    return try { String(clear, StandardCharsets.UTF_8) } finally { clear.fill(0) }
  }

  fun replace(slot: String, expected: String?, replacement: String): Boolean {
    if (read(slot) != expected) return false
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, existingKey() ?: createKey())
    cipher.updateAAD(aad(slot))
    check(cipher.iv.size == 12)
    val clear = replacement.toByteArray(StandardCharsets.UTF_8)
    val sealed = try { cipher.doFinal(clear) } finally { clear.fill(0) }
    val envelope = JSONObject()
      .put("version", 1)
      .put("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
      .put("sealed", Base64.encodeToString(sealed, Base64.NO_WRAP))
    writeAtomic(record(slot), envelope.toString().toByteArray(StandardCharsets.UTF_8))
    return true
  }

  private fun existingKey(): SecretKey? = keyStore.getKey(OPEN_ALIAS, null) as? SecretKey

  private fun createKey(): SecretKey {
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    generator.init(
      KeyGenParameterSpec.Builder(OPEN_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setKeySize(256)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setRandomizedEncryptionRequired(true)
        .build()
    )
    return generator.generateKey()
  }

  private fun record(slot: String): File {
    check(slot in slots)
    return File(folder, slot)
  }

  private fun aad(slot: String) = "brisa-open-v1/$slot".toByteArray(StandardCharsets.UTF_8)
}

/** Null when nothing was ever committed, including a first write interrupted before its commit. */
internal fun readAtomic(file: File): ByteArray? = try {
  AtomicFile(file).readFully()
} catch (error: FileNotFoundException) {
  if (file.exists()) throw error
  null
}

internal fun writeAtomic(file: File, data: ByteArray) {
  val atomic = AtomicFile(file)
  val output = atomic.startWrite()
  var finished = false
  try {
    output.write(data)
    atomic.finishWrite(output)
    finished = true
  } finally {
    if (!finished) atomic.failWrite(output)
  }
  check(atomic.readFully().contentEquals(data))
}
