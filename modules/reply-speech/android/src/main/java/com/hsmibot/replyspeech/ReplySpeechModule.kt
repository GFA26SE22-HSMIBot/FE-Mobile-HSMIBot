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

  override fun definition() = ModuleDefinition {
    Name("ReplySpeech")

    AsyncFunction("read") { text: String, language: String, promise: Promise ->
      main.post { start(text, Locale.forLanguageTag(language), promise) }
      Unit
    }

    AsyncFunction("stop") { promise: Promise ->
      main.post {
        finish("stopped")
        promise.resolve()
      }
      Unit
    }

    OnActivityDestroys { main.post { finish("stopped") } }
    OnDestroy { main.post { finish("stopped") } }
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
    tts.setSpeechRate(0.97f)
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
