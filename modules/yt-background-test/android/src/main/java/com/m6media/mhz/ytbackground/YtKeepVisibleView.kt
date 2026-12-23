package com.m6media.mhz.ytbackground

import android.content.Context
import android.view.View
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * 안에 든 WebView 에 창이 숨겨졌다는 신호를 전하지 않는 틀. WebView 엔진은 이 신호를 받으면
 * 영상을 멈춘다 — 나중에 되살리면 소리가 1초 넘게 끊겨서, 처음부터 전하지 않는다.
 */
class YtKeepVisibleView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override fun dispatchWindowVisibilityChanged(visibility: Int) {
    super.dispatchWindowVisibilityChanged(View.VISIBLE)
  }

  /** 다른 탭으로 옮겨 이 화면이 가려질 때도 마찬가지 */
  override fun dispatchVisibilityChanged(changedView: View, visibility: Int) {
    super.dispatchVisibilityChanged(changedView, View.VISIBLE)
  }
}
