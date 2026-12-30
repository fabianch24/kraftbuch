package de.kraftbuch.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.NotificationManager;
import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager;
import com.capacitorjs.plugins.localnotifications.NotificationChannelManager;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.getcapacitor.CapConfig;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Mitteilung nach ausgelassenem Trainingstag, mit denselben Angaben wie bruecke.js (ungenau, ohne WebView).
 * Wann geplant und gestrichen wird, prüft tests/huelle_test.js. Die Uhr stellt man von außen vor:
 * `adb root && adb shell date @<Sekunden>`, sobald „vorgemerkt“ im Protokoll steht.
 */
@RunWith(AndroidJUnit4.class)
public class ErinnerungTest {

    private final Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private final NotificationStorage ablage = new NotificationStorage(app);
    private final LocalNotificationManager manager = new LocalNotificationManager(ablage, null, app, CapConfig.loadDefault(app));

    /** Gestrichene (101) kommt nicht, die andere (102) kommt, auch wenn sie ungenau geplant ist. */
    @Test
    public void kommtUndGestricheneBleibtAus() throws Exception {
        vorbereiten();
        planen(101, 30);
        planen(102, 30);
        try {
            manager.cancel(new PluginCall(null, "LocalNotifications", "1", "cancel", new JSObject("{\"notifications\":[{\"id\":101}]}")));
        } catch (NullPointerException ohneWebView) { /* die Antwort an die Web-App fehlt hier, gestrichen ist dann schon */ }
        Log.i("Erinnerung", "vorgemerkt");
        long bis = SystemClock.elapsedRealtime() + 1_200_000;
        while (finden(102) == null && SystemClock.elapsedRealtime() < bis) SystemClock.sleep(2000);
        assertTrue("Erinnerung kam nicht", finden(102) != null);
        SystemClock.sleep(15_000);
        assertEquals("gestrichene Erinnerung kam trotzdem", null, finden(101));
    }

    /** Merkt eine Mitteilung vor und wartet. Währenddessen `adb reboot`, danach muss sie trotzdem kommen. */
    @Test
    public void vormerkenFuerNeustart() throws Exception {
        vorbereiten();
        planen(103, 1800);
        Log.i("Erinnerung", "vorgemerkt");
        SystemClock.sleep(900_000);
    }

    private void vorbereiten() throws Exception {
        befehl("pm grant " + app.getPackageName() + " android.permission.POST_NOTIFICATIONS");
        new NotificationChannelManager(app).createChannel(new JSObject("{\"id\":\"ausfall\",\"name\":\"Ausgelassener Trainingstag\",\"importance\":3}"));
        app.getSystemService(NotificationManager.class).cancelAll();
    }

    private void planen(int id, int sekunden) throws Exception {
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        LocalNotification n = LocalNotification.Companion.buildNotificationFromJSObject(new JSObject(
            "{\"id\":" + id + ",\"title\":\"Gestern war Trainingstag\",\"body\":\"Kein Stress.\",\"channelId\":\"ausfall\",\"isExactNotification\":false," +
            "\"schedule\":{\"at\":\"" + iso.format(new Date(System.currentTimeMillis() + sekunden * 1000L)) + "\",\"allowWhileIdle\":true}}"));
        manager.schedule(null, Collections.singletonList(n));
        ablage.appendNotifications(Collections.singletonList(n));
    }

    private StatusBarNotification finden(int id) {
        for (StatusBarNotification n : app.getSystemService(NotificationManager.class).getActiveNotifications()) if (n.getId() == id) return n;
        return null;
    }

    private void befehl(String text) throws Exception {
        try (InputStream aus = new ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand(text))) {
            while (aus.read() >= 0) { /* bis der Befehl fertig ist */ }
        }
    }
}
