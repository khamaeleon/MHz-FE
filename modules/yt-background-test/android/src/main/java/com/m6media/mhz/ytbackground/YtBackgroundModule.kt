package com.m6media.mhz.ytbackground

import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.lang.ref.WeakReference

/**
 * 유튜브 플레이어가 떠 있는 동안 포그라운드 서비스를 켠다. 앱을 내려도 영상이 멈추지 않게 하는 것은
 * YtKeepVisibleView(WebView 를 감싸는 틀)가 맡는다.
 * 1초마다 페이지의 지금 곡을 읽어 알림·잠금화면 플레이어에 넘기고, 그쪽 버튼을 페이지로 전달한다
 * (페이지 쪽 함수는 src/player/youtubeBackground.ts 의 window.__mhzCtl).
 */
class YtBackgroundModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val handler = Handler(Looper.getMainLooper())
  private var running = false
  private var webView = WeakReference<WebView>(null)

  private fun findPlayer(view: View?): WebView? {
    if (view is WebView) return view.takeIf { it.url?.startsWith("https://www.youtube.com/embed/") == true }
    if (view is ViewGroup) for (i in 0 until view.childCount) findPlayer(view.getChildAt(i))?.let { return it }
    return null
  }

  // 다른 화면이 위에 열리면 WebView 가 창에서 잠시 떨어지므로, 새로 찾지 못하면 쓰던 것을 계속 쓴다
  private fun player(): WebView? = webView.get()?.takeIf { it.isAttachedToWindow }
    ?: findPlayer(appContext.currentActivity?.window?.decorView)?.also { webView = WeakReference(it) }
    ?: webView.get()

  private val poll = object : Runnable {
    override fun run() {
      if (!running) return
      player()?.evaluateJavascript("window.__mhzCtl ? window.__mhzCtl.state() : null") { result ->
        if (running && result != null && result != "null") {
          runCatching { YtBackgroundService.instance?.update(JSONObject(result)) }
        }
      }
      handler.postDelayed(this, 1000)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("YtBackgroundTest")

    // 앱을 내려도 WebView 가 영상을 멈추지 않게 감싸는 틀
    View(YtKeepVisibleView::class) {}

    // 앱을 내리거나 화면을 끄는 순간. 이 직후에 영상이 멈추면 페이지가 스스로 이어서 재생한다
    OnActivityEntersBackground {
      handler.post { if (running) player()?.evaluateJavascript("window.__mhzCtl && window.__mhzCtl.left()", null) }
    }

    Function("start") {
      handler.post {
        running = true
        YtBackgroundService.onCommand = { js -> player()?.evaluateJavascript("window.__mhzCtl && window.__mhzCtl.$js", null) }
        handler.removeCallbacks(poll)
        handler.post(poll)
      }
      context.startForegroundService(Intent(context, YtBackgroundService::class.java))
      Unit
    }

    Function("stop") {
      handler.post {
        running = false
        handler.removeCallbacks(poll)
        YtBackgroundService.onCommand = null
        webView.clear()
      }
      context.stopService(Intent(context, YtBackgroundService::class.java))
      Unit
    }
  }
}
