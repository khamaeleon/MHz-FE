package com.m6media.mhz.ytbackground

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.drawable.Icon
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import org.json.JSONObject
import java.net.URL
import kotlin.concurrent.thread
import kotlin.math.abs

/**
 * [실험 전용] 소리는 WebView 가 낸다. 이 서비스는 앱을 내린 뒤에도 소리가 허용되게 자리를 지키고
 * (Android 17 은 mediaPlayback 포그라운드 서비스가 없는 앱의 백그라운드 소리를 막는다),
 * 알림·잠금화면 플레이어에 지금 재생 중인 유튜브 곡을 보여 준다.
 */
class YtBackgroundService : Service() {
  private lateinit var session: MediaSession
  private val main = Handler(Looper.getMainLooper())

  private var videoId = ""
  private var title = "유튜브 재생 준비 중"
  private var author = "YouTube"
  private var durationMs = 0L
  private var positionMs = 0L
  private var positionAt = 0L
  private var playing = true
  private var hasList = false
  private var artwork: Bitmap? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "유튜브 백그라운드 실험", NotificationManager.IMPORTANCE_LOW)
    )
    session = MediaSession(this, "MHzYouTubeTest").apply {
      setCallback(object : MediaSession.Callback() {
        override fun onPlay() = send("play()")
        override fun onPause() = send("pause()")
        override fun onSkipToNext() = send("next()")
        override fun onSkipToPrevious() = send("prev()")
        override fun onSeekTo(pos: Long) = send("seek(${pos / 1000.0})")
      })
      isActive = true
    }
    publish()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // 알림 버튼 (Android 12 이하는 세션이 아니라 알림의 버튼을 쓴다)
    intent?.action?.let { send(it) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, notification())
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    instance = null
    session.release()
    super.onDestroy()
  }

  private fun send(js: String) {
    onCommand?.invoke(js)
  }

  /** 페이지에서 읽은 지금 상태. 바뀐 것이 있을 때만 다시 그린다 */
  fun update(s: JSONObject) {
    val id = s.optString("id")
    if (id.isEmpty()) return
    val now = System.currentTimeMillis()
    val pos = (s.optDouble("t", 0.0) * 1000).toLong()
    val dur = (s.optDouble("dur", 0.0) * 1000).toLong()
    val isPlaying = s.optBoolean("playing")
    val list = s.optBoolean("list")
    val expected = if (playing) positionMs + (now - positionAt) else positionMs
    val newVideo = id != videoId
    if (!newVideo && isPlaying == playing && dur == durationMs && list == hasList && abs(expected - pos) < 2000) return
    if (newVideo) {
      videoId = id
      title = s.optString("title").ifEmpty { "YouTube" }
      author = s.optString("author").ifEmpty { "YouTube" }
      artwork = null
      loadArtwork(id)
    }
    durationMs = dur
    positionMs = pos
    positionAt = now
    playing = isPlaying
    hasList = list
    publish()
    getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification())
  }

  private fun loadArtwork(id: String) {
    if (!Regex("[A-Za-z0-9_-]{6,20}").matches(id)) return
    thread {
      val bitmap = runCatching {
        URL("https://i.ytimg.com/vi/$id/mqdefault.jpg").openStream().use { BitmapFactory.decodeStream(it) }
      }.getOrNull() ?: return@thread
      main.post {
        if (instance !== this || id != videoId) return@post
        artwork = bitmap
        publish()
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification())
      }
    }
  }

  private fun publish() {
    session.setMetadata(
      MediaMetadata.Builder()
        .putString(MediaMetadata.METADATA_KEY_TITLE, title)
        .putString(MediaMetadata.METADATA_KEY_ARTIST, author)
        .putLong(MediaMetadata.METADATA_KEY_DURATION, if (durationMs > 0) durationMs else -1)
        .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork)
        .build()
    )
    var actions = PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or
      PlaybackState.ACTION_SEEK_TO
    if (hasList) actions = actions or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS
    session.setPlaybackState(
      PlaybackState.Builder()
        .setActions(actions)
        .setState(
          if (playing) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED,
          positionMs,
          if (playing) 1f else 0f
        )
        .build()
    )
  }

  private fun action(icon: Int, label: String, command: String): Notification.Action {
    val intent = PendingIntent.getService(
      this, 0, Intent(this, YtBackgroundService::class.java).setAction(command), PendingIntent.FLAG_IMMUTABLE
    )
    return Notification.Action.Builder(Icon.createWithResource(this, icon), label, intent).build()
  }

  private fun notification(): Notification {
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
    val builder = Notification.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_media_play)
      .setContentTitle(title)
      .setContentText(author)
      .setLargeIcon(artwork)
      .setContentIntent(open)
      .setCategory(Notification.CATEGORY_TRANSPORT)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOnlyAlertOnce(true)
      .setOngoing(true)
    if (hasList) builder.addAction(action(android.R.drawable.ic_media_previous, "이전 곡", "prev()"))
    builder.addAction(
      if (playing) action(android.R.drawable.ic_media_pause, "일시정지", "pause()")
      else action(android.R.drawable.ic_media_play, "재생", "play()")
    )
    if (hasList) builder.addAction(action(android.R.drawable.ic_media_next, "다음 곡", "next()"))
    val style = Notification.MediaStyle().setMediaSession(session.sessionToken)
    if (hasList) style.setShowActionsInCompactView(0, 1, 2) else style.setShowActionsInCompactView(0)
    return builder.setStyle(style).build()
  }

  companion object {
    private const val CHANNEL_ID = "yt-background-test"
    private const val NOTIFICATION_ID = 7301

    /** 모두 메인 스레드에서만 쓴다 */
    var instance: YtBackgroundService? = null
      private set
    var onCommand: ((String) -> Unit)? = null
  }
}
