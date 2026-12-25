package de.kraftbuch.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

import android.content.pm.PackageInfo;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerWebSettings;
import com.google.firebase.FirebaseApp;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import org.robolectric.shadows.ShadowWebView;

/** Startet die App mit allen Zusatzmodulen, ohne Handy und Emulator. Ohne google-services.json fehlt nur die Anmeldung, der Rest muss laufen. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36, shadows = StartTest.OhneServiceWorker.class)
public class StartTest {

    @Test
    public void startetMitUndOhneFirebaseDatei() {
        webviewVorgeben();

        // Macht auf dem Handy der FirebaseInitProvider; Robolectric startet ihn nicht. Ohne Datei passiert nichts.
        FirebaseApp.initializeApp(RuntimeEnvironment.getApplication());

        MainActivity app = Robolectric.buildActivity(MainActivity.class).create().get();
        for (String modul : new String[] { "App", "Clipboard", "Filesystem", "Haptics", "HealthConnect", "Kalender", "KeepAwake", "LocalNotifications", "Pausenuhr", "Share", "SplashScreen" }) {
            assertNotNull(modul + " fehlt", app.getBridge().getPlugin(modul));
        }
        boolean firebase = app.getResources().getIdentifier("google_app_id", "string", app.getPackageName()) != 0;
        System.out.println("Firebase-Datei: " + firebase);
        assertEquals("Anmeldung nur mit Firebase-Datei", firebase, app.getBridge().getPlugin("FirebaseAuthentication") != null);
    }

    static void webviewVorgeben() {
        PackageInfo webview = new PackageInfo();
        webview.packageName = "com.google.android.webview";
        webview.versionName = "140.0.0.0";
        ShadowWebView.setCurrentWebViewPackage(webview);
    }

    /** Robolectric kennt keine Service Worker; Capacitor fragt beim Start danach. */
    @Implements(ServiceWorkerController.class)
    public static class OhneServiceWorker {

        @Implementation
        protected static ServiceWorkerController getInstance() {
            return new ServiceWorkerController() {
                @Override
                public ServiceWorkerWebSettings getServiceWorkerWebSettings() {
                    return null;
                }

                @Override
                public void setServiceWorkerClient(ServiceWorkerClient client) {}
            };
        }
    }
}
