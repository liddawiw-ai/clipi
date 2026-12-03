package com.clipi.videoexport

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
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
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.min

@OptIn(UnstableApi::class)
class ClipiVideoExportModule : Module() {
  private val exporting = AtomicBoolean(false)
  private val main = Handler(Looper.getMainLooper())

  override fun definition() = ModuleDefinition {
    Name("ClipiVideoExport")

    AsyncFunction("exportAlbum") { photos: List<String>, captions: List<String>, audio: String?, promise: Promise ->
      val context = appContext.reactContext
      if (context == null || photos.size !in 1..10 || photos.size != captions.size ||
        photos.any { it.length > 800000 } || captions.any { it.length > 160 }) {
        promise.reject("INVALID_ALBUM", "Invalid clip images", null)
        return@AsyncFunction
      }
      if (!exporting.compareAndSet(false, true)) {
        promise.reject("ALBUM_BUSY", "Another clip is exporting", null)
        return@AsyncFunction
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
          renderFrame(encoded, captions[index], file)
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
  }

  private fun renderFrame(encoded: String, caption: String, file: File) {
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
      if (caption.isNotBlank()) {
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textSize = 39f }
        val text = StaticLayout.Builder.obtain(caption, 0, caption.length, paint, 610)
          .setAlignment(Layout.Alignment.ALIGN_CENTER).setIncludePad(false).build()
        val y = 920f - text.height / 2
        canvas.drawRoundRect(39f, y - 14, 681f, y + text.height + 14, 18f, 18f,
          Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xAA000000.toInt() })
        canvas.save()
        canvas.translate(55f, y)
        text.draw(canvas)
        canvas.restore()
      }
      file.outputStream().use { check(frame.compress(Bitmap.CompressFormat.JPEG, 87, it)) }
    } finally {
      image.recycle()
      frame.recycle()
    }
  }
}
