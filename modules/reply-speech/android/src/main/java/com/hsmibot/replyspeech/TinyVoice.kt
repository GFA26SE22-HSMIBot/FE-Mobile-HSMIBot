package com.hsmibot.replyspeech

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.SystemClock
import android.util.Log
import expo.modules.kotlin.Promise
import org.json.JSONObject
import java.io.File
import java.nio.FloatBuffer
import java.nio.LongBuffer
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.abs

internal class TinyVoice {
  private val worker = Executors.newSingleThreadExecutor()
  private val revision = AtomicLong()
  private var session: OrtSession? = null
  private val env by lazy { OrtEnvironment.getEnvironment() }

  // One writer owns the session and AudioTrack. Cancellation is also checked
  // after inference, before any sound can start on a stale request.
  fun stop() { revision.incrementAndGet() }

  fun release() {
    stop()
    worker.execute {
      session?.close()
      session = null
    }
  }

  fun close() {
    release()
    worker.shutdown()
  }

  fun play(model: File, payload: String, promise: Promise) {
    val ticket = revision.incrementAndGet()
    worker.execute {
      var played = false
      try {
        if (revision.get() != ticket) return@execute promise.resolve("stopped")
        val request = JSONObject(payload)
        val chunks = request.getJSONArray("chunks")
        require(chunks.length() in 1..100)
        val synth = session ?: OrtSession.SessionOptions().use { options ->
          options.setIntraOpNumThreads(2)
          options.setInterOpNumThreads(1)
          options.setMemoryPatternOptimization(false)
          env.createSession(model.absolutePath, options).also { session = it }
        }
        for (i in 0 until chunks.length()) {
          if (revision.get() != ticket) break
          val samples = render(synth, request, chunks.getJSONObject(i))
          if (revision.get() != ticket) break
          playSamples(samples, ticket)
          played = true
        }
        promise.resolve(if (revision.get() == ticket) "done" else "stopped")
      } catch (ex: Throwable) {
        if (ex !is Exception && ex !is LinkageError) throw ex
        Log.w("HSMIBotVoice", "Voice playback failed: " + ex.javaClass.simpleName)
        promise.resolve(if (played || revision.get() != ticket) "stopped" else "failed")
      }
    }
  }

  private fun render(synth: OrtSession, request: JSONObject, chunk: JSONObject): FloatArray {
    val n = chunk.getJSONArray("phoneme_ids").length()
    require(n in 3..320)
    val inputs = mutableMapOf<String, OnnxTensor>()
    try {
      for (key in listOf("phoneme_ids", "tone_ids", "syl_pos")) {
        val values = chunk.getJSONArray(key)
        val data = LongArray(n) { values.getLong(it) }
        inputs[key] = OnnxTensor.createTensor(env, LongBuffer.wrap(data), longArrayOf(1, n.toLong()))
      }
      val id = request.getLong("voice_id")
      require(id in 0L..1L)
      inputs["voice_id"] = OnnxTensor.createTensor(env, longArrayOf(id))
      for (key in listOf("speed", "pitch_shift", "pause")) {
        inputs[key] = OnnxTensor.createTensor(env, floatArrayOf(request.getDouble(key).toFloat()))
      }
      val stress = chunk.getJSONArray("stress")
      val data = FloatArray(n * 3) { stress.getDouble(it).toFloat() }
      inputs["stress"] = OnnxTensor.createTensor(env, FloatBuffer.wrap(data), longArrayOf(1, n.toLong(), 3))
      return synth.run(inputs).use { result ->
        val samples = (result.get("audio").get().value as Array<*>)[0] as FloatArray
        require(samples.isNotEmpty())
        val peak = samples.maxOf { abs(it) }
        require(peak.isFinite() && peak > 0.0001f)
        if (peak > 0.97f) for (i in samples.indices) samples[i] *= 0.97f / peak
        samples
      }
    } finally {
      inputs.values.forEach { it.close() }
    }
  }

  private fun playSamples(samples: FloatArray, ticket: Long) {
    val rate = 24000
    val track = AudioTrack.Builder()
      .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
      .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
        .setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
      .setTransferMode(AudioTrack.MODE_STATIC)
      .setBufferSizeInBytes(samples.size * 4)
      .build()
    try {
      check(track.write(samples, 0, samples.size, AudioTrack.WRITE_BLOCKING) == samples.size)
      if (revision.get() != ticket) return
      track.play()
      val deadline = SystemClock.elapsedRealtime() + samples.size * 1000L / rate + 2000L
      while (ticket == revision.get() && track.playbackHeadPosition < samples.size) {
        if (SystemClock.elapsedRealtime() > deadline) break
        Thread.sleep(20)
      }
      if (ticket == revision.get()) Thread.sleep(65)
    } finally {
      track.release()
    }
  }
}
