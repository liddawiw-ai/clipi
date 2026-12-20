package com.clipi.videoexport

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import androidx.core.content.ContextCompat
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

private const val ORIGIN = "https://appassets.androidplatform.net"
private const val HOST = "appassets.androidplatform.net"
private const val VIDEO_LIMIT = 50L * 1024 * 1024
private const val PHOTO_LIMIT = 640L * 1024
private const val AUDIO_LIMIT = 12L * 1024 * 1024

class ClipiCameraEffectsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ClipiCameraEffects")

    View(ClipiCameraEffectsView::class) {
      Events("onFilterResult", "onFilterClose", "onFilterError")
      Prop("session") { view: ClipiCameraEffectsView, value: String ->
        view.open(value)
      }
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
class ClipiCameraEffectsView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true
  private val onFilterResult by EventDispatcher<Map<String, String>>()
  private val onFilterClose by EventDispatcher<Unit>()
  private val onFilterError by EventDispatcher<Unit>()
  private var web: WebView? = null
  private var session: String? = null
  private var source: File? = null
  private var soundtrack: File? = null
  private var kind = ""
  private var bridge: ExportBridge? = null

  fun open(value: String) {
    if (session == value && web != null) return
    session = value
    dispose()
    try {
      val config = JSONObject(value)
      kind = config.optString("media")
      source = if (kind == "photo" || kind == "video") {
        localInput(config.getString("uri"), if (kind == "photo") PHOTO_LIMIT else VIDEO_LIMIT)
      } else {
        require(kind.isEmpty())
        null
      }
      soundtrack = config.optString("soundtrack").takeIf { it.isNotBlank() }?.let {
        require(kind == "video")
        localInput(it, AUDIO_LIMIT)
      }
      val newWeb = WebView(context)
      web = newWeb
      val presets = config.optJSONArray("presets")?.toString().orEmpty()
      val newBridge = ExportBridge(presets.takeIf { it.length <= 8192 }.orEmpty())
      bridge = newBridge
      newWeb.settings.apply {
        javaScriptEnabled = true
        allowFileAccess = false
        allowContentAccess = false
        mediaPlaybackRequiresUserGesture = false
        javaScriptCanOpenWindowsAutomatically = false
        setSupportMultipleWindows(false)
      }
      newWeb.addJavascriptInterface(newBridge, "ClipiEffectBridge")
      newWeb.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
          val url = request.url
          if (url.scheme != "https" || url.host != HOST || request.method != "GET") return missing()
          val path = url.path.orEmpty()
          if (path == "/source") {
            val file = source ?: return missing()
            return runCatching {
              WebResourceResponse(if (kind == "photo") "image/jpeg" else "video/mp4", null, file.inputStream())
            }.getOrElse { missing() }
          }
          if (path == "/soundtrack") {
            val file = soundtrack ?: return missing()
            return runCatching { WebResourceResponse("application/octet-stream", null, file.inputStream()) }
              .getOrElse { missing() }
          }
          if (!allowedAsset(path)) return missing()
          val mime = when (path.substringAfterLast('.')) {
            "html" -> "text/html"
            "js" -> "application/javascript"
            "css" -> "text/css"
            "wasm" -> "application/wasm"
            "webp" -> "image/webp"
            else -> "application/octet-stream"
          }
          return runCatching {
            WebResourceResponse(mime, if (mime.startsWith("text/") || mime == "application/javascript") "UTF-8" else null,
              context.assets.open("clipi-effects" + path))
          }.getOrElse { missing() }
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
          if (request.isForMainFrame) onFilterError(Unit)
        }
      }
      newWeb.webChromeClient = object : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) {
          if (request.origin.scheme != "https" || request.origin.host != HOST || kind.isNotEmpty()) {
            request.deny()
            return
          }
          val grants = request.resources.filter { resource ->
            val permission = when (resource) {
              PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
              PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
              else -> null
            }
            permission != null && ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
          }
          if (grants.isEmpty()) request.deny() else request.grant(grants.toTypedArray())
        }
      }
      addView(newWeb, LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
      val language = if (config.optString("language") == "ar") "ar" else "en"
      val mix = if (soundtrack != null) "&soundtrack=1" else ""
      newWeb.loadUrl("$ORIGIN/index.html?lang=$language&media=$kind$mix")
    } catch (_: Exception) {
      dispose()
      post { onFilterError(Unit) }
    }
  }

  private fun localInput(value: String, limit: Long): File {
    val uri = Uri.parse(value)
    require(uri.scheme == "file")
    val candidate = File(requireNotNull(uri.path)).canonicalFile
    val roots = listOf(context.cacheDir.canonicalPath, context.filesDir.canonicalPath)
    require(roots.any { candidate.path.startsWith(it + File.separator) })
    require(candidate.isFile && candidate.length() in 1L..limit)
    return candidate
  }

  private fun allowedAsset(path: String): Boolean =
    path == "/index.html" || path == "/filters.js" || path == "/filters.css" ||
      path == "/photo-encoder-v1.js" ||
      Regex("^/clipi-filters/hair-v1/hair(-fade|-curly|-gray)?\\.webp$").matches(path) ||
      path == "/clipi-filters/v1/face_landmarker.task" ||
      Regex("^/clipi-filters/v1/vision_wasm_(nosimd_)?internal\\.(js|wasm)$").matches(path)

  private fun missing(): WebResourceResponse =
    WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

  private fun dispose() {
    bridge?.disable()
    bridge = null
    web?.let {
      removeView(it)
      it.removeJavascriptInterface("ClipiEffectBridge")
      it.stopLoading()
      it.destroy()
    }
    web = null
    source = null
    soundtrack = null
  }

  override fun onDetachedFromWindow() {
    dispose()
    super.onDetachedFromWindow()
  }

  private inner class ExportBridge(private val presets: String) {
    @JavascriptInterface
    fun filterPresets(): String = presets

    private var active = true
    private var destination: File? = null
    private var stream: FileOutputStream? = null
    private var type = ""
    private var expected = 0L
    private var received = 0L

    @Synchronized
    @JavascriptInterface
    fun begin(media: String, bytes: Long): Boolean {
      if (!active || destination != null || (kind.isNotEmpty() && media != kind)) return false
      val limit = when (media) {
        "photo" -> PHOTO_LIMIT
        "video" -> VIDEO_LIMIT
        else -> return false
      }
      if (bytes !in 1L..limit) return false
      return runCatching {
        type = media
        expected = bytes
        received = 0L
        val extension = if (media == "photo") ".jpg" else ".mp4"
        val file = File(context.cacheDir, "clipi-filter-$media-" + UUID.randomUUID() + extension)
        destination = file
        stream = file.outputStream()
        true
      }.getOrElse { abort(); false }
    }

    @Synchronized
    @JavascriptInterface
    fun write(encoded: String): Boolean {
      val output = stream ?: return false
      if (!active || encoded.length > 256 * 1024) return false
      return runCatching {
        val bytes = Base64.decode(encoded, Base64.NO_WRAP)
        if (bytes.isEmpty() || received + bytes.size > expected) return false
        output.write(bytes)
        received += bytes.size
        true
      }.getOrElse { abort(); false }
    }

    @Synchronized
    @JavascriptInterface
    fun finish(): Boolean {
      val file = destination ?: return false
      if (!active || received != expected) return false
      return runCatching {
        stream?.close()
        stream = null
        destination = null
        val media = type
        post {
          if (bridge === this && isAttachedToWindow) onFilterResult(mapOf("kind" to media, "uri" to Uri.fromFile(file).toString()))
          else file.delete()
        }
        true
      }.getOrElse { abort(); false }
    }

    @Synchronized
    @JavascriptInterface
    fun abort() {
      runCatching { stream?.close() }
      stream = null
      destination?.delete()
      destination = null
    }

    @JavascriptInterface
    fun close() {
      post { if (bridge === this) onFilterClose(Unit) }
    }

    @Synchronized
    fun disable() {
      active = false
      abort()
    }
  }
}
