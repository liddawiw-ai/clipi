package com.clipi.shortprotection

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Window
import android.view.WindowManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The foreground protected short owns a lease. Android's secure window
 * suppresses OS capture; the API 29+ playback-capture policy prevents capture
 * of newly created audio playback. It does not change speaker volume or mute
 * the viewer. No restrictions are retained after the last lease is released.
 */
class ClipiShortProtectionModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private val leases = mutableSetOf<String>()
  private var securedWindow: Window? = null
  private var priorSecure = false
  private var audio: AudioManager? = null
  private var priorAudioPolicy: Int? = null

  private fun clearWindow() {
    if (!priorSecure) securedWindow?.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    securedWindow = null
    priorSecure = false
  }

  private fun secureWindow() {
    val window = requireNotNull(appContext.currentActivity?.window)
    if (securedWindow !== window) {
      clearWindow()
      securedWindow = window
      priorSecure = (window.attributes.flags and WindowManager.LayoutParams.FLAG_SECURE) != 0
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
  }

  private fun enableAudioPolicy() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && priorAudioPolicy == null) {
      val manager = requireNotNull(appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager)
      audio = manager
      priorAudioPolicy = manager.allowedCapturePolicy
      manager.allowedCapturePolicy = AudioAttributes.ALLOW_CAPTURE_BY_NONE
    }
  }

  private fun restore() {
    clearWindow()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      priorAudioPolicy?.let { audio?.allowedCapturePolicy = it }
    }
    priorAudioPolicy = null
    audio = null
  }

  override fun definition() = ModuleDefinition {
    Name("ClipiShortProtection")
    AsyncFunction("acquire") { lease: String, promise: Promise ->
      main.post {
        try {
          require(lease.length <= 64 && lease.isNotBlank())
          secureWindow()
          enableAudioPolicy()
          leases.add(lease)
          promise.resolve(true)
        } catch (e: Exception) {
          if (leases.isEmpty()) runCatching { restore() }
          promise.reject("SHORT_PROTECTION", "Protected playback unavailable", e)
        }
      }
    }
    AsyncFunction("release") { lease: String, promise: Promise ->
      main.post {
        try {
          if (leases.remove(lease) && leases.isEmpty()) restore()
          promise.resolve(true)
        } catch (e: Exception) {
          promise.reject("SHORT_PROTECTION", "Could not restore capture policy", e)
        }
      }
    }
    OnActivityEntersForeground {
      main.post { if (leases.isNotEmpty()) runCatching { secureWindow() } }
    }
    OnDestroy {
      main.post { leases.clear(); runCatching { restore() } }
    }
  }
}
