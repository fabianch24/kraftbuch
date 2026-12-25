package de.kraftbuch.app

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient

/** Health Connect verlinkt auf die Datenschutzseite der App (Pflicht). Gezeigt wird dieselbe Seite wie in der App und auf der Webseite, auch ohne Netz. */
class DatenschutzActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val englisch = resources.configuration.locales[0].language != "de"
        val seite = WebView(this)
        seite.fitsSystemWindows = true
        seite.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = auswaerts(request.url)

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                finish() // Seite abgestürzt: schließen statt die App mitzureißen
                return true
            }
        }
        setContentView(seite)
        seite.loadUrl(ORDNER + if (englisch) "datenschutz-en.html" else "datenschutz.html")
    }

    /** Andere Rechtsseiten öffnen sich hier, „Zum Kraftbuch“ in der App, Mail und Web außerhalb. */
    private fun auswaerts(ziel: Uri): Boolean {
        if (ziel.toString().startsWith(ORDNER) && ziel.lastPathSegment.orEmpty().endsWith(".html")) return false
        val absicht = if (ziel.scheme == "file") Intent(this, MainActivity::class.java) else Intent(Intent.ACTION_VIEW, ziel)
        try {
            startActivity(absicht)
        } catch (_: ActivityNotFoundException) {
            // keine Mail-App eingerichtet
        }
        return true
    }

    companion object {
        const val ORDNER = "file:///android_asset/public/"
    }
}
