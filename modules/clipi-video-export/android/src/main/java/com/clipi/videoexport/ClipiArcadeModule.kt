package com.clipi.videoexport

import android.app.Activity
import android.content.Context
import android.content.pm.ActivityInfo
import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.os.SystemClock
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.UUID

private const val ARCADE_HOST = "clipi-arcade.androidplatform.net"
private const val ARCADE_ORIGIN = "https://$ARCADE_HOST"
private const val ARCADE_BRIDGE = "ClipiArcadeBridge"
private const val ARCADE_SOCKET = "wss://clipi-mainnet.liddawiw.workers.dev/android-arena/socket/"
private const val ARCADE_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self'; " +
  "connect-src 'self' $ARCADE_SOCKET; worker-src 'self'; object-src 'none'; " +
  "base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'"
private val ARCADE_HEADERS = mapOf(
  "Content-Security-Policy" to ARCADE_CSP,
  "X-Content-Type-Options" to "nosniff",
  "Referrer-Policy" to "no-referrer",
  "Cache-Control" to "no-store",
  "Permissions-Policy" to "camera=(), microphone=(), geolocation=()"
)
private val ARCADE_GAMES = setOf("guardian", "rally", "arena")
private val ARCADE_OPS = setOf(
  "androidArcadeProgress", "androidArcadeStageClear",
  "androidArenaPublicProfile", "androidArenaPublicEquip", "androidArenaPublicLeaderboard",
  "androidArenaPublicQueue", "androidArenaPublicTicket",
  "androidArenaTicket", "androidArenaProfile", "androidArenaEquip", "androidArenaLeaderboard",
  "androidArenaInviteChoices", "androidArenaInvite"
)
private val ARCADE_ROOM_OPS = setOf("androidArenaTicket", "androidArenaProfile", "androidArenaEquip",
  "androidArenaLeaderboard", "androidArenaInviteChoices", "androidArenaInvite")
private val ARCADE_PROGRESS_OPS = setOf("androidArcadeProgress", "androidArcadeStageClear")
private val ARCADE_ID = Regex("^[A-Za-z0-9_-]{12,96}$")
private val ARCADE_ROOM = Regex("^[A-Za-z0-9_-]{1,128}$")
private const val EMPTY_ROOM_STATE = "{\"arenaEnabled\":false,\"arena\":null}"
private const val MAX_ROOM_STATE = 16 * 1024
private val ARCADE_LANG = Regex("^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$")
private val ARCADE_ASSET = Regex("^/(assets|chunks)/[A-Za-z0-9_][A-Za-z0-9._/-]{0,220}\\.(js|mjs|css|json|png|jpg|jpeg|webp|svg|mp3|ogg|wav|glb|gltf|bin|ktx2|woff2|wasm)$")
private const val MAX_REQUEST = 12 * 1024
private const val MAX_RESPONSE = 128 * 1024
private const val MAX_PENDING = 16
private const val PENDING_LIFETIME = 35_000L
private const val GAME_ORIENTATION = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE

class ClipiArcadeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ClipiArcade")
    View(ClipiArcadeView::class) {
      Events("onArcadeRequest", "onArcadeClose", "onArcadeError")
      Prop("session") { view: ClipiArcadeView, value: String ->
        view.open(value)
      }
      Prop("response") { view: ClipiArcadeView, value: String ->
        view.respond(value)
      }
      Prop("roomState") { view: ClipiArcadeView, value: String ->
        view.updateRoomState(value)
      }
    }
  }
}

/** Dedicated local arcade surface. The camera WebView and live media never enter this class. */
@SuppressLint("SetJavaScriptEnabled")
class ClipiArcadeView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true
  private val onArcadeRequest by EventDispatcher<Map<String, String>>()
  private val onArcadeClose by EventDispatcher<Map<String, String>>()
  private val onArcadeError by EventDispatcher<Map<String, String>>()
  private val ownerContext = appContext
  private var web: WebView? = null
  private var bridge: ArcadeBridge? = null
  private var specification: String? = null
  private var roomStateSpecification: String? = null
  private var gameActivity: Activity? = null
  private var previousOrientation: Int? = null

  fun open(value: String) {
    if (specification == value && web != null) return
    disposeWeb()
    specification = value
    if (isAttachedToWindow) createWeb()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (specification != null && web == null) createWeb()
  }

  private fun createWeb() {
    var sessionId = ""
    try {
      val raw = requireNotNull(specification)
      require(raw.length in 1..4096)
      val config = JSONObject(raw)
      sessionId = config.getString("sessionId")
      require(ARCADE_ID.matches(sessionId))
      val game = config.getString("game")
      require(game in ARCADE_GAMES)
      val uid = config.getString("uid")
      require(uid.length in 1..128 && !uid.startsWith("pi:") && uid.none { it.isWhitespace() || it.isISOControl() })
      val name = config.optString("name").take(80)
      val language = config.optString("language", "en").takeIf { ARCADE_LANG.matches(it) } ?: "en"
      val roomId = if (config.isNull("roomId")) null else config.getString("roomId")
      require(roomId == null || (game == "arena" && ARCADE_ROOM.matches(roomId)))
      val isHost = if (roomId == null) false else {
        require(config.opt("isHost") is Boolean)
        config.getBoolean("isHost")
      }
      val identity = JSONObject().put("uid", uid).put("name", name).put("language", language)
        .put("roomId", roomId ?: JSONObject.NULL).put("isHost", isHost).toString()
      val localBridge = ArcadeBridge(sessionId, game, roomId != null, identity)
      roomStateSpecification?.let { rawRoom ->
        if (roomId != null) normalizeRoomState(rawRoom, sessionId)?.let { localBridge.setRoomState(it) }
      }
      val localWeb = WebView(context)
      bridge = localBridge
      web = localWeb
      localWeb.settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        allowFileAccess = false
        allowContentAccess = false
        allowFileAccessFromFileURLs = false
        allowUniversalAccessFromFileURLs = false
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        mediaPlaybackRequiresUserGesture = true
        javaScriptCanOpenWindowsAutomatically = false
        setSupportMultipleWindows(false)
        setGeolocationEnabled(false)
        setSupportZoom(false)
        cacheMode = WebSettings.LOAD_NO_CACHE
      }
      localWeb.addJavascriptInterface(localBridge, ARCADE_BRIDGE)
      localWeb.setDownloadListener { _, _, _, _, _ -> }
      localWeb.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
          val url = request.url
          val path = url.path.orEmpty()
          if (request.method != "GET" || !localOrigin(url) || url.encodedPath != path || !allowedAsset(path)) {
            return denied()
          }
          val mime = assetMime(path)
          return runCatching {
            WebResourceResponse(mime, if (mime.startsWith("text/") || mime in setOf("application/javascript", "application/json")) "UTF-8" else null,
              200, "OK", ARCADE_HEADERS, context.assets.open("clipi-arcade" + path))
          }.getOrElse { denied() }
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
          val parsed = Uri.parse(url)
          if (!localOrigin(parsed) || parsed.path != "/index.html") {
            view.stopLoading()
            error(localBridge, "ARCADE_NAVIGATION")
          }
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, failure: WebResourceError) {
          if (request.isForMainFrame) error(localBridge, "ARCADE_LOAD")
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
          if (request.isForMainFrame) error(localBridge, "ARCADE_LOAD")
        }

        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, failure: SslError) {
          handler.cancel()
          error(localBridge, "ARCADE_TLS")
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
          error(localBridge, "ARCADE_RENDERER")
          return true
        }
      }
      localWeb.webChromeClient = object : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) = request.deny()
      }
      android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(localWeb, false)
      addView(localWeb, LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
      localWeb.loadUrl("$ARCADE_ORIGIN/index.html?game=$game&lang=$language")
      lockLandscape()
    } catch (_: Exception) {
      disposeWeb()
      restoreOrientation()
      val failedId = sessionId
      post { onArcadeError(mapOf("sessionId" to failedId, "code" to "ARCADE_LOAD")) }
    }
  }

  private fun localOrigin(url: Uri): Boolean =
    url.scheme == "https" && url.host == ARCADE_HOST && url.port == -1 && url.userInfo == null

  private fun allowedAsset(path: String): Boolean =
    path in setOf("/index.html", "/arcade.js", "/arcade.css") ||
      (ARCADE_ASSET.matches(path) && path.drop(1).split('/').none { it.isEmpty() || it == "." || it == ".." })

  private fun assetMime(path: String): String = when (path.substringAfterLast('.')) {
    "html" -> "text/html"
    "js", "mjs" -> "application/javascript"
    "css" -> "text/css"
    "json", "gltf" -> "application/json"
    "png" -> "image/png"
    "jpg", "jpeg" -> "image/jpeg"
    "webp" -> "image/webp"
    "svg" -> "image/svg+xml"
    "mp3" -> "audio/mpeg"
    "ogg" -> "audio/ogg"
    "wav" -> "audio/wav"
    "glb" -> "model/gltf-binary"
    "woff2" -> "font/woff2"
    "wasm" -> "application/wasm"
    else -> "application/octet-stream"
  }

  private fun denied() = WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", ARCADE_HEADERS, ByteArrayInputStream(ByteArray(0)))

  private fun lockLandscape() {
    val activity = ownerContext.currentActivity ?: return
    if (gameActivity === activity) return
    restoreOrientation()
    previousOrientation = activity.requestedOrientation
    gameActivity = activity
    activity.requestedOrientation = GAME_ORIENTATION
  }

  private fun restoreOrientation() {
    val activity = gameActivity
    val previous = previousOrientation
    gameActivity = null
    previousOrientation = null
    if (activity != null && previous != null && !activity.isDestroyed && activity.requestedOrientation == GAME_ORIENTATION) {
      activity.requestedOrientation = previous
    }
  }

  private fun error(source: ArcadeBridge, code: String) {
    if (bridge !== source) return
    val sessionId = source.session
    disposeWeb()
    restoreOrientation()
    onArcadeError(mapOf("sessionId" to sessionId, "code" to code))
  }

  /** Native game-room state is data-only and can change without remounting the WebView. */
  fun updateRoomState(raw: String) {
    if (raw.length !in 1..MAX_ROOM_STATE) return
    roomStateSpecification = raw
    val current = bridge ?: return
    if (!current.roomMode) return
    val clean = normalizeRoomState(raw, current.session) ?: return
    if (!current.setRoomState(clean)) return
    val quoted = JSONObject.quote(clean).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    web?.evaluateJavascript("if (typeof window.__clipiArcadeRoomState === 'function') window.__clipiArcadeRoomState(JSON.parse($quoted));", null)
  }

  private fun normalizeRoomState(raw: String, session: String): String? = runCatching {
    require(raw.length in 1..MAX_ROOM_STATE)
    val message = JSONObject(raw)
    require(message.optString("sessionId") == session && message.opt("arenaEnabled") is Boolean && message.has("arena"))
    val enabled = message.getBoolean("arenaEnabled")
    val output = JSONObject().put("arenaEnabled", enabled).put("arena", JSONObject.NULL)
    if (enabled && !message.isNull("arena")) {
      val arena = message.getJSONObject("arena")
      val id = arena.getString("id")
      val status = arena.getString("status")
      require(ARCADE_ROOM.matches(id) && status in setOf("lobby", "running", "finished"))
      val events = arena.getJSONArray("events")
      require(events.length() <= 8)
      val safeEvents = JSONArray()
      for (i in 0 until events.length()) {
        val item = events.getJSONObject(i)
        val type = item.getString("type")
        val player = item.getString("player")
        require(type in setOf("out", "win") && ARCADE_ROOM.matches(player))
        safeEvents.put(JSONObject().put("id", roomInteger(item, "id", 1L)).put("type", type)
          .put("name", roomText(item, "name", false)).put("player", player)
          .put("by", roomText(item, "by", true)).put("time", roomInteger(item, "time", 0L)))
      }
      output.put("arena", JSONObject().put("id", id).put("status", status)
        .put("until", roomInteger(arena, "until", 0L)).put("winner", roomText(arena, "winner", true))
        .put("events", safeEvents))
    }
    output.toString()
  }.getOrNull()

  private fun roomInteger(source: JSONObject, key: String, minimum: Long): Long {
    val number = source.get(key) as? Number ?: throw IllegalArgumentException("Invalid room number")
    val value = number.toLong()
    require(value in minimum..9_007_199_254_740_991L && number.toDouble() == value.toDouble())
    return value
  }

  private fun roomText(source: JSONObject, key: String, nullable: Boolean): Any {
    require(source.has(key))
    if (nullable && source.isNull(key)) return JSONObject.NULL
    val value = source.get(key) as? String ?: throw IllegalArgumentException("Invalid room text")
    require(value.length <= 120)
    return value.filterNot { it.isISOControl() }
  }

  /** Accept only a pending same-session reply, serialized as JSON data, never as executable source. */
  fun respond(raw: String) {
    val activeBridge = bridge ?: return
    if (raw.length !in 1..MAX_RESPONSE) return
    val message = runCatching { JSONObject(raw) }.getOrNull() ?: return
    val id = message.optString("id")
    if (message.optString("sessionId") != activeBridge.session || message.opt("ok") !is Boolean ||
      !ARCADE_ID.matches(id) || !message.has("value") || !activeBridge.consume(id)) return
    val clean = JSONObject().put("sessionId", activeBridge.session).put("id", id)
      .put("ok", message.getBoolean("ok")).put("value", message.get("value")).toString()
    val quoted = JSONObject.quote(clean).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    web?.evaluateJavascript("if (typeof window.__clipiArcadeReceive === 'function') window.__clipiArcadeReceive(JSON.parse($quoted));", null)
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    if (visibility == View.VISIBLE) web?.onResume() else web?.onPause()
  }

  private fun disposeWeb() {
    bridge?.disable()
    bridge = null
    val old = web
    web = null
    if (old != null) {
      removeView(old)
      old.removeJavascriptInterface(ARCADE_BRIDGE)
      old.stopLoading()
      old.onPause()
      old.destroy()
    }
  }

  override fun onDetachedFromWindow() {
    disposeWeb()
    restoreOrientation()
    super.onDetachedFromWindow()
  }

  private inner class ArcadeBridge(val session: String, private val game: String, val roomMode: Boolean, private val publicIdentity: String) {
    private val instance = UUID.randomUUID().toString()
    private var active = true
    private val pending = mutableMapOf<String, Long>()
    private var rangeStart = 0L
    private var count = 0
    private var lastSequence = 0L
    private var stateJson = EMPTY_ROOM_STATE

    @Synchronized
    @JavascriptInterface
    fun identity(): String = if (active) publicIdentity else "{}"

    @Synchronized
    @JavascriptInterface
    fun sessionId(): String = if (active) session else ""

    @Synchronized
    @JavascriptInterface
    fun generation(): String = if (active) instance else ""

    @Synchronized
    @JavascriptInterface
    fun roomState(): String = if (active && roomMode) stateJson else EMPTY_ROOM_STATE

    @Synchronized
    fun setRoomState(value: String): Boolean {
      if (!active || !roomMode || stateJson == value) return false
      stateJson = value
      return true
    }

    @Synchronized
    @JavascriptInterface
    fun request(id: String, op: String, raw: String): Boolean {
      if (!active || !ARCADE_ID.matches(id) || op !in ARCADE_OPS || raw.length !in 2..MAX_REQUEST ||
        (game == "arena") != (op !in ARCADE_PROGRESS_OPS) ||
        (game == "arena" && roomMode != (op in ARCADE_ROOM_OPS))) return false
      val prefix = "$instance-"
      val sequence = id.takeIf { it.startsWith(prefix) }?.removePrefix(prefix)?.toLongOrNull() ?: return false
      if (sequence !in 1L..9_999_999_999L || sequence <= lastSequence || id != prefix + sequence) return false
      val payload = runCatching { JSONObject(raw) }.getOrNull() ?: return false
      // The native account API, never the embedded client, supplies credentials and account UID.
      if (listOf("accountUid", "uid", "token", "accessToken", "refreshToken", "firebaseToken", "wallet", "payment")
          .any { payload.has(it) }) return false
      if (op in ARCADE_PROGRESS_OPS && payload.optString("kind") != game) return false
      val now = SystemClock.elapsedRealtime()
      pending.entries.removeAll { now - it.value > PENDING_LIFETIME }
      if (pending.size >= MAX_PENDING || pending.containsKey(id)) return false
      if (now - rangeStart >= 1000) { rangeStart = now; count = 0 }
      if (++count > 20) return false
      lastSequence = sequence
      pending[id] = now
      val accepted = post {
        if (bridge === this && isAttachedToWindow) {
          onArcadeRequest(mapOf("sessionId" to session, "id" to id, "op" to op, "payload" to payload.toString()))
        }
      }
      if (!accepted) pending.remove(id)
      return accepted
    }

    @Synchronized
    fun consume(id: String): Boolean {
      val whenSent = pending.remove(id) ?: return false
      return active && SystemClock.elapsedRealtime() - whenSent <= PENDING_LIFETIME
    }

    @Synchronized
    @JavascriptInterface
    fun close() {
      if (!active) return
      active = false
      pending.clear()
      post {
        if (bridge === this) {
          disposeWeb()
          restoreOrientation()
          onArcadeClose(mapOf("sessionId" to session))
        }
      }
    }

    @Synchronized
    fun disable() {
      active = false
      stateJson = EMPTY_ROOM_STATE
      pending.clear()
    }
  }
}

