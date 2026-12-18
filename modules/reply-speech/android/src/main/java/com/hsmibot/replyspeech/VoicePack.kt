package com.hsmibot.replyspeech

import android.content.Context
import expo.modules.kotlin.Promise
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

// Shared, immutable model data only. No messages or account details leave the device.
internal class VoicePack(context: Context) {
  companion object {
    private const val URL_MODEL = "https://huggingface.co/datmt24/tiny-voca-vi/resolve/40703fc2ed3a846139b9d33adad60646433585e0/onnx/tiny-voca-vi-v0.2.4-hnvocos-fp16.onnx"
    private const val SIZE = 14326476L
    private const val SHA = "b55f879d98662d55e85c77b93d9bf642b4ba534c0d419aac045ebeb24190161b"
  }

  val file = File(context.noBackupFilesDir, "tiny-voca-vi-024.onnx")
  private val partial = File(file.parentFile, "tiny-voca-vi-024.part")
  private val worker = Executors.newSingleThreadExecutor()
  @Volatile private var progress = -1
  @Volatile private var cancelled = false

  fun state(): Int = if (file.length() == SIZE) 100 else progress

  @Synchronized fun install(promise: Promise) {
    if (state() >= 0) return promise.resolve(state() == 100)
    progress = 0
    cancelled = false
    worker.execute {
      try {
        val connection = URL(URL_MODEL).openConnection() as HttpsURLConnection
        connection.connectTimeout = 20000
        connection.readTimeout = 45000
        connection.setRequestProperty("Accept-Encoding", "identity")
        try {
          check(connection.responseCode == 200)
          val digest = MessageDigest.getInstance("SHA-256")
          connection.inputStream.buffered().use { input ->
            partial.outputStream().buffered().use { output ->
              val bytes = ByteArray(32768)
              var total = 0L
              while (!cancelled) {
                val count = input.read(bytes)
                if (count == -1) break
                total += count
                check(total <= SIZE)
                digest.update(bytes, 0, count)
                output.write(bytes, 0, count)
                progress = minOf(99, (total * 100 / SIZE).toInt())
              }
              check(!cancelled && total == SIZE)
            }
          }
          check(digest.digest().joinToString("") { "%02x".format(it) } == SHA)
          check(!cancelled && partial.renameTo(file))
        } finally {
          connection.disconnect()
        }
      } catch (_: Exception) {
        partial.delete()
      } finally {
        progress = -1
        promise.resolve(state() == 100)
      }
    }
  }

  fun close() {
    cancelled = true
    worker.shutdown()
  }
}
