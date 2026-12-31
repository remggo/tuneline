package com.example

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.MultiFormatReader
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.common.HybridBinarizer
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import kotlinx.coroutines.delay

/**
 * Local-Host Android wrapper for the TuneLine WebApp.
 * Runs an embedded HTTP server + local WebRTC signaling relay for the `web/` folder so friends
 * on the same Wi-Fi/Hotspot can scan the QR code and join immediately without GitHub Pages.
 */
class MainActivity : ComponentActivity() {

    private var localServer: LocalStaticWebServer? = null
    private var webViewRef: WebView? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingCameraPermissionRequest: PermissionRequest? = null
    @Volatile
    private var keepScreenOnEnabled: Boolean = true

    private val openDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        val callback = pendingFileCallback
        pendingFileCallback = null
        if (callback != null) {
            callback.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        }
    }

    private val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val req = pendingCameraPermissionRequest
        pendingCameraPermissionRequest = null
        if (req != null) {
            if (granted) {
                try {
                    req.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                } catch (_: Exception) {
                    try { req.deny() } catch (_: Exception) {}
                }
            } else {
                try { req.deny() } catch (_: Exception) {}
            }
        }
    }

    private fun decodeQrFromDataUrl(dataUrl: String): String {
        val commaIdx = dataUrl.indexOf(',')
        val base64Part = if (commaIdx >= 0) dataUrl.substring(commaIdx + 1) else dataUrl
        if (base64Part.isBlank()) return ""
        return try {
            val bytes = Base64.decode(base64Part, Base64.DEFAULT)
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return ""
            try {
                val width = bitmap.width
                val height = bitmap.height
                val pixels = IntArray(width * height)
                bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
                val source = RGBLuminanceSource(width, height, pixels)
                val binaryBitmap = BinaryBitmap(HybridBinarizer(source))
                val hints = mapOf(
                    DecodeHintType.POSSIBLE_FORMATS to listOf(BarcodeFormat.QR_CODE),
                    DecodeHintType.TRY_HARDER to true
                )
                MultiFormatReader().decode(binaryBitmap, hints).text.orEmpty()
            } finally {
                bitmap.recycle()
            }
        } catch (_: Exception) {
            ""
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val prefs = getSharedPreferences("tuneline_prefs", MODE_PRIVATE)
        val savedMode = prefs.getString("connection_mode", "webrtc") ?: "webrtc"

        val server = LocalStaticWebServer(this).also {
            it.setConnectionMode(savedMode)
            it.start()
            localServer = it
        }
        val entryUrl = server.getLocalhostUrl()

        setContent {
            var isFullscreen by rememberSaveable { mutableStateOf(false) }
            var isSplashActive by rememberSaveable { mutableStateOf(true) }
            val containerColor by animateColorAsState(
                targetValue = if (isSplashActive) Color(0xFFF8245B) else Color(0xFFF6F7FB),
                animationSpec = tween(durationMillis = 380),
                label = "splash_bg"
            )

            LaunchedEffect(Unit) {
                delay(2400L)
                isSplashActive = false
            }

            BackHandler(enabled = true) {
                val wv = webViewRef
                if (wv != null) {
                    wv.evaluateJavascript(
                        """
                        (function() {
                          var ids = ['tlLoadingOverlay', 'tlQrScannerBackdrop', 'tlNetworkSheetBackdrop', 'tlSetupEditOverlay', 'tlHostWizardOverlay', 'tlModeSelectionOverlay', 'tlQrModalBackdrop', 'tlHostDrawerBackdrop', 'scoreboardModal'];
                          for (var i = 0; i < ids.length; i++) {
                            var el = document.getElementById(ids[i]);
                            if (el && !el.classList.contains('hidden')) {
                              var closeBtn = el.querySelector('.icon-close');
                              if (closeBtn) { closeBtn.click(); return 'closed'; }
                            }
                          }
                          return 'none';
                        })();
                        """.trimIndent()
                    ) { result ->
                        if (result != "\"closed\"") {
                            moveTaskToBack(true)
                        }
                    }
                } else {
                    moveTaskToBack(true)
                }
            }

            LaunchedEffect(isFullscreen) {
                val controller = WindowCompat.getInsetsController(window, window.decorView)
                controller.systemBarsBehavior =
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                if (isFullscreen) {
                    controller.hide(WindowInsetsCompat.Type.systemBars())
                } else {
                    controller.show(WindowInsetsCompat.Type.systemBars())
                }
            }

            DisposableEffect(Unit) {
                onDispose {
                    WindowCompat.getInsetsController(window, window.decorView)
                        .show(WindowInsetsCompat.Type.systemBars())
                }
            }

            MaterialTheme {
                Scaffold(
                    containerColor = containerColor,
                    contentWindowInsets = if (isFullscreen) WindowInsets(0, 0, 0, 0) else WindowInsets.safeDrawing
                ) { innerPadding ->
                    AndroidView(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(innerPadding)
                            .testTag("tuneline_webapp_view"),
                        factory = { context ->
                            WebView(context).apply {
                                layoutParams = ViewGroup.LayoutParams(
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                    ViewGroup.LayoutParams.MATCH_PARENT
                                )
                                settings.javaScriptEnabled = true
                                settings.domStorageEnabled = true
                                settings.mediaPlaybackRequiresUserGesture = false
                                settings.allowFileAccess = false
                                settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW

                                webChromeClient = object : WebChromeClient() {
                                    override fun onPermissionRequest(request: PermissionRequest?) {
                                        if (request == null) return
                                        val wantsVideo = request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                                        if (!wantsVideo) {
                                            request.deny()
                                            return
                                        }
                                        val hasCamera = ContextCompat.checkSelfPermission(
                                            this@MainActivity,
                                            Manifest.permission.CAMERA
                                        ) == PackageManager.PERMISSION_GRANTED
                                        if (hasCamera) {
                                            runOnUiThread {
                                                try {
                                                    request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                                                } catch (_: Exception) {
                                                    try { request.deny() } catch (_: Exception) {}
                                                }
                                            }
                                        } else {
                                            runOnUiThread {
                                                try { pendingCameraPermissionRequest?.deny() } catch (_: Exception) {}
                                                pendingCameraPermissionRequest = request
                                                cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                                            }
                                        }
                                    }

                                    override fun onShowFileChooser(
                                        webView: WebView?,
                                        filePathCallback: ValueCallback<Array<Uri>>?,
                                        fileChooserParams: FileChooserParams?
                                    ): Boolean {
                                        pendingFileCallback?.onReceiveValue(null)
                                        pendingFileCallback = filePathCallback
                                        return try {
                                            openDocumentLauncher.launch(arrayOf("text/*", "text/csv", "application/octet-stream"))
                                            true
                                        } catch (_: Exception) {
                                            pendingFileCallback = null
                                            false
                                        }
                                    }
                                }

                                webViewClient = object : WebViewClient() {
                                    override fun onRenderProcessGone(
                                        view: WebView?,
                                        detail: RenderProcessGoneDetail?
                                    ): Boolean {
                                        view?.let {
                                            (it.parent as? ViewGroup)?.removeView(it)
                                            it.destroy()
                                        }
                                        webViewRef = null
                                        recreate()
                                        return true
                                    }
                                }

                                addJavascriptInterface(
                                    object {
                                        @JavascriptInterface
                                        fun toggleFullscreen() {
                                            post { isFullscreen = !isFullscreen }
                                        }

                                        @JavascriptInterface
                                        fun isKeepScreenOn(): Boolean {
                                            return keepScreenOnEnabled
                                        }

                                        @JavascriptInterface
                                        fun setKeepScreenOn(enabled: Boolean): Boolean {
                                            keepScreenOnEnabled = enabled
                                            runOnUiThread {
                                                if (enabled) {
                                                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                                                } else {
                                                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                                                }
                                            }
                                            return keepScreenOnEnabled
                                        }

                                        @JavascriptInterface
                                        fun onSplashDismissed() {
                                            post { isSplashActive = false }
                                        }

                                        @JavascriptInterface
                                        fun getLocalLanBaseUrl(): String {
                                            return localServer?.getLanBaseUrl().orEmpty()
                                        }

                                        @JavascriptInterface
                                        fun getLocalServerPort(): Int {
                                            return localServer?.port ?: 8080
                                        }

                                        @JavascriptInterface
                                        fun getConnectionMode(): String {
                                            return localServer?.preferredConnectionMode ?: "webrtc"
                                        }

                                        @JavascriptInterface
                                        fun setConnectionMode(mode: String): String {
                                            val normalized = LocalStaticWebServer.normalizeConnectionMode(mode)
                                            localServer?.setConnectionMode(normalized)
                                            prefs.edit().putString("connection_mode", normalized).apply()
                                            return normalized
                                        }

                                        @JavascriptInterface
                                        fun createLocalRoom(roomCode: String): String {
                                            return try {
                                                localServer?.createRoom(roomCode).orEmpty()
                                            } catch (_: Exception) {
                                                ""
                                            }
                                        }

                                        @JavascriptInterface
                                        fun closeLocalRoom(roomCode: String) {
                                            localServer?.closeRoom(roomCode)
                                        }

                                        @JavascriptInterface
                                        fun sendLocalSignal(roomCode: String, toPeer: String, rawJson: String): Boolean {
                                            return localServer?.sendSignal(roomCode, toPeer, rawJson) ?: false
                                        }

                                        @JavascriptInterface
                                        fun pollLocalSignals(roomCode: String, peer: String): String {
                                            return localServer?.pollSignalsJson(roomCode, peer)
                                                ?: """{"ok":false,"notFound":true,"messages":[]}"""
                                        }

                                        @JavascriptInterface
                                        fun decodeQrBase64(dataUrl: String): String {
                                            return decodeQrFromDataUrl(dataUrl)
                                        }
                                    },
                                    "TuneLineHost"
                                )
                                webViewRef = this
                                loadUrl(entryUrl)
                            }
                        },
                        update = { webView ->
                            webView.evaluateJavascript(
                                "window.onTuneLineHostFullscreenChanged && window.onTuneLineHostFullscreenChanged(${if (isFullscreen) "true" else "false"});",
                                null
                            )
                        }
                    )
                }
            }
        }
    }

    override fun onDestroy() {
        try { pendingCameraPermissionRequest?.deny() } catch (_: Exception) {}
        pendingCameraPermissionRequest = null
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        webViewRef?.let { wv ->
            wv.stopLoading()
            (wv.parent as? ViewGroup)?.removeView(wv)
            wv.destroy()
        }
        webViewRef = null
        localServer?.stop()
        localServer = null
        super.onDestroy()
    }
}
