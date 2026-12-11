package com.clipi.videoexport

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.util.Base64
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.min
import kotlin.math.ceil

@OptIn(UnstableApi::class)
class ClipiVideoExportModule : Module() {
  private val exporting = AtomicBoolean(false)
  private val main = Handler(Looper.getMainLooper())

  private data class Caption(
    val text: String, val x: Float, val y: Float, val size: Float,
    val family: String, val weight: Int, val shade: Boolean
  )

  private fun parseCaption(encoded: String): Caption {
    require(encoded.length <= 1600)
    val data = JSONObject(encoded)
    val family = when (data.optString("font")) {
      "serif" -> "serif"
      "mono" -> "monospace"
      else -> "sans-serif"
    }
    return Caption(
      data.getString("text"), data.getDouble("x").toFloat().coerceIn(0f, 1f),
      data.getDouble("y").toFloat().coerceIn(0f, 1f), data.getInt("size").coerceIn(30, 68).toFloat(),
      family, if (data.optString("font") == "bold") Typeface.BOLD else Typeface.NORMAL,
      data.optBoolean("shade")
    )
  }

  override fun definition() = ModuleDefinition {
    Name("ClipiVideoExport")

    AsyncFunction("renderStyledPhoto") { photo: String, caption: String ->
      require(photo.length <= 790000)
      val style = parseCaption(caption)
      require(style.text.length <= 160 && style.x.isFinite() && style.y.isFinite())
      renderFrame(photo, style) { frame ->
        ByteArrayOutputStream().use { output ->
          for (quality in listOf(87, 76, 64, 52)) {
            output.reset()
            check(frame.compress(Bitmap.CompressFormat.JPEG, quality, output))
            if (output.size() <= 592500) break
          }
          check(output.size() <= 592500)
          Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
        }
      }
    }

    AsyncFunction("exportAlbum") { photos: List<String>, captions: List<String>, audio: String?, promise: Promise ->
      exportAlbum(photos, captions.map { Caption(it, .5f, .71875f, 39f, "sans-serif", Typeface.NORMAL, true) }, audio, promise)
    }
    AsyncFunction("exportStyledAlbum") { photos: List<String>, captions: List<String>, audio: String?, promise: Promise ->
      val styles = try {
        require(captions.size in 1..10)
        captions.map(::parseCaption)
      } catch (error: Exception) {
        promise.reject("INVALID_ALBUM", "Invalid photo captions", error)
        return@AsyncFunction
      }
      exportAlbum(photos, styles, audio, promise)
    }
  }

  private fun exportAlbum(photos: List<String>, captions: List<Caption>, audio: String?, promise: Promise) {
    val context = appContext.reactContext
    if (context == null || photos.size !in 1..10 || photos.size != captions.size ||
      photos.any { it.length > 800000 } || captions.any { it.text.length > 160 || !it.x.isFinite() || !it.y.isFinite() }) {
      promise.reject("INVALID_ALBUM", "Invalid clip images", null)
      return
    }
    if (!exporting.compareAndSet(false, true)) {
      promise.reject("ALBUM_BUSY", "Another clip is exporting", null)
      return
    }
    val folder = File(context.cacheDir, "clipi-export-" + UUID.randomUUID())
    val output = File(folder, "clip.mp4")
    fun fail(error: Exception) {
      folder.deleteRecursively()
      exporting.set(false)
      promise.reject("ALBUM_EXPORT", "Could not create the slideshow video", error)
    }
    try {
      check(folder.mkdirs())
      val images = photos.mapIndexed { index, encoded ->
        val file = File(folder, "frame-$index.jpg")
        renderFrame(encoded, captions[index]) { frame ->
          file.outputStream().use { check(frame.compress(Bitmap.CompressFormat.JPEG, 87, it)) }
        }
        EditedMediaItem.Builder(MediaItem.Builder()
          .setUri(Uri.fromFile(file)).setMimeType(MimeTypes.IMAGE_JPEG).setImageDurationMs(2800).build())
          .setFrameRate(30).build()
      }
      val sequences = mutableListOf(EditedMediaItemSequence(images))
      if (audio != null) {
        val item = EditedMediaItem.Builder(MediaItem.fromUri(audio)).setRemoveVideo(true).build()
        sequences.add(EditedMediaItemSequence(listOf(item), true))
      }
      val composition = Composition.Builder(sequences).build()
      main.post {
        try {
          Transformer.Builder(context)
            .setVideoMimeType(MimeTypes.VIDEO_H264)
            .setAudioMimeType(MimeTypes.AUDIO_AAC)
            .addListener(object : Transformer.Listener {
              override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                folder.listFiles()?.filter { it != output }?.forEach { it.delete() }
                exporting.set(false)
                promise.resolve(Uri.fromFile(output).toString())
              }

              override fun onError(composition: Composition, exportResult: ExportResult, exception: ExportException) {
                fail(exception)
              }
            })
            .build().start(composition, output.absolutePath)
        } catch (error: Exception) {
          fail(error)
        }
      }
    } catch (error: Exception) {
      fail(error)
    }
  }

  private fun <T> renderFrame(encoded: String, caption: Caption, encode: (Bitmap) -> T): T {
    val bytes = Base64.decode(encoded, Base64.DEFAULT)
    val image = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
      ?: throw IllegalArgumentException("Invalid image")
    val frame = Bitmap.createBitmap(720, 1280, Bitmap.Config.ARGB_8888)
    try {
      val canvas = Canvas(frame)
      canvas.drawColor(Color.BLACK)
      val scale = min(720f / image.width, 1280f / image.height)
      val width = image.width * scale
      val height = image.height * scale
      val left = (720 - width) / 2
      val top = (1280 - height) / 2
      canvas.drawBitmap(image, null, RectF(left, top, left + width, top + height), Paint(Paint.FILTER_BITMAP_FLAG))
      if (caption.text.isNotBlank()) drawCaption(canvas, frame.width, frame.height, caption)
      return encode(frame)
    } finally {
      image.recycle()
      frame.recycle()
    }
  }

  private fun drawCaption(canvas: Canvas, width: Int, height: Int, caption: Caption) {
    val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = caption.size
      typeface = Typeface.create(caption.family, caption.weight)
    }
    val maxWidth = (width * .88f).toInt() - 28
    val textWidth = ceil(Layout.getDesiredWidth(caption.text, paint)).toInt().coerceIn(1, maxWidth)
    val layout = StaticLayout.Builder.obtain(caption.text, 0, caption.text.length, paint, textWidth)
      .setAlignment(Layout.Alignment.ALIGN_CENTER).setIncludePad(false)
      .setMaxLines(10).setEllipsize(TextUtils.TruncateAt.END).build()
    val halfWidth = textWidth / 2f + 14f
    val halfHeight = layout.height / 2f + 9f
    val x = (caption.x * width).coerceIn(halfWidth + 8, width - halfWidth - 8)
    val y = (caption.y * height).coerceIn(halfHeight + 8, height - halfHeight - 8)
    if (caption.shade) {
      canvas.drawRoundRect(x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight, 16f, 16f,
        Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xA8000000.toInt() })
    }
    canvas.save()
    canvas.translate(x - textWidth / 2f, y - layout.height / 2f)
    layout.draw(canvas)
    canvas.restore()
  }
}
