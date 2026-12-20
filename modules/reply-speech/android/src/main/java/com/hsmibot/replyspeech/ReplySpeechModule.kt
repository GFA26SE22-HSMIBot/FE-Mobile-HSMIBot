package com.hsmibot.replyspeech

import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

// Expo Speech only uses the system default. Bind a second engine for this
// utterance alone when the default cannot read the requested language.
class ReplySpeechModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var engine: TextToSpeech? = null
  private var pending: Promise? = null
  private val timeout = Runnable { finish("failed") }
  private val player = TinyVoice()
  private val pack = lazy { VoicePack(requireNotNull(appContext.reactContext).applicationContext) }
  private var rate = 1f
  private var pitch = 1f

  override fun definition() = ModuleDefinition {
    Name("ReplySpeech")

    AsyncFunction("read") { text: String, language: String, speed: Double, tone: Double, promise: Promise ->
      main.post {
        rate = speed.toFloat().coerceIn(0.7f, 1.5f)
        pitch = tone.toFloat().coerceIn(0.65f, 1.6f)
        start(text, Locale.forLanguageTag(language), promise)
      }
      Unit
    }

    AsyncFunction("packState") { pack.value.state() }
    AsyncFunction("installPack") { promise: Promise -> pack.value.install(promise) }
    AsyncFunction("removePack") {
      player.release()
      pack.value.state() == 100 && pack.value.file.delete()
    }
    AsyncFunction("playPack") { payload: String, promise: Promise ->
      if (pack.value.state() == 100) player.play(pack.value.file, payload, promise)
      else promise.resolve("missing")
    }
    AsyncFunction("releasePack") { player.release() }

    AsyncFunction("stop") { promise: Promise ->
      player.stop()
      main.post {
        finish("stopped")
        promise.resolve()
      }
      Unit
    }

    OnActivityDestroys { player.stop(); main.post { finish("stopped") } }
    OnDestroy {
      player.close()
      if (pack.isInitialized()) pack.value.close()
      main.post { finish("stopped") }
    }
  }

  private fun finish(result: String) {
    val request = pending ?: return
    pending = null
    main.removeCallbacks(timeout)
    val previous = engine
    engine = null
    runCatching { previous?.stop() }
    runCatching { previous?.shutdown() }
    request.resolve(result)
  }

  private fun start(text: String, locale: Locale, request: Promise) {
    finish("stopped")
    pending = request
    val context = appContext.reactContext?.applicationContext ?: return finish("failed")
    main.postDelayed(timeout, 15000)
    try {
      engine = TextToSpeech(context, { status ->
        // onInit can run synchronously or after another request has started.
        main.post {
          if (pending !== request) return@post
          val tts = engine
          if (tts == null || status != TextToSpeech.SUCCESS) {
            finish("missing")
          } else {
            try {
              speak(tts, text, locale, request)
            } catch (_: RuntimeException) {
              finish("failed")
            }
          }
        }
      }, "com.google.android.tts")
    } catch (_: RuntimeException) {
      finish("missing")
    }
  }

  private fun speak(tts: TextToSpeech, text: String, locale: Locale, request: Promise) {
    if (tts.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) return finish("missing")
    // Prefer an installed voice. Let the engine manage first-time voice data
    // when it only advertises voices that are still awaiting installation.
    val local = tts.voices.orEmpty().filter {
      it.locale.language == locale.language && !it.isNetworkConnectionRequired &&
        TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
    }.minWithOrNull(compareBy({ it.locale.country != locale.country }, { it.name }))
    if (local != null) tts.voice = local
    tts.setSpeechRate(rate)
    tts.setPitch(pitch)
    tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(id: String) {
        main.post {
          if (pending === request) {
            main.removeCallbacks(timeout)
            main.postDelayed(timeout, 15000L + text.length * 250L)
          }
        }
      }

      private fun complete(result: String) {
        main.post { if (pending === request) finish(result) }
      }

      override fun onDone(id: String) = complete("done")
      override fun onStop(id: String, interrupted: Boolean) = complete("stopped")
      override fun onError(id: String) = complete("failed")
      override fun onError(id: String, code: Int) =
        complete(if (code == TextToSpeech.ERROR_NOT_INSTALLED_YET) "missing" else "failed")
    })
    if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "reply") == TextToSpeech.ERROR) {
      finish("failed")
    }
  }
}
