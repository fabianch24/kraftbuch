package de.kraftbuch.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.os.PowerManager;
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
import java.io.IOException;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Kommt das Pausenende als Mitteilung mit Ton, während der Bildschirm aus ist?
 * Benutzt dieselben Angaben wie bruecke.js, aber ohne WebView (die läuft im Emulator ohne KVM nicht).
 */
@RunWith(AndroidJUnit4.class)
public class PauseMitteilungTest {

    private static final int ID = 7001;
    private final Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();

    @Test
    public void kommtBeiGesperrtemBildschirm() throws Exception {
        befehl("pm grant " + app.getPackageName() + " android.permission.POST_NOTIFICATIONS");
        befehl("appops set " + app.getPackageName() + " SCHEDULE_EXACT_ALARM allow");

        new NotificationChannelManager(app).createChannel(
            new JSObject("{\"id\":\"pause\",\"name\":\"Pause vorbei\",\"importance\":4,\"visibility\":1,\"sound\":\"pause.wav\",\"vibration\":true}")
        );
        NotificationManager mitteilungen = app.getSystemService(NotificationManager.class);
        NotificationChannel kanal = mitteilungen.getNotificationChannel("pause");
        assertEquals("android.resource://" + app.getPackageName() + "/raw/pause", kanal.getSound().toString());
        try (InputStream ton = app.getContentResolver().openInputStream(kanal.getSound())) {
            assertTrue("Pausenton fehlt in der App", ton.read() >= 0);
        }

        PowerManager strom = app.getSystemService(PowerManager.class);
        befehl("svc power stayon false");
        befehl("input keyevent KEYCODE_SLEEP");
        warten(() -> !strom.isInteractive(), 60);
        assertFalse("Bildschirm ist noch an", strom.isInteractive());

        long ende = System.currentTimeMillis() + 30_000;
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        JSObject wunsch = new JSObject(
            "{\"id\":" + ID + ",\"title\":\"Pause vorbei\",\"body\":\"Weiter geht es\",\"sound\":\"pause.wav\",\"channelId\":\"pause\",\"foreground\":false," +
            "\"isExactNotification\":true,\"schedule\":{\"at\":\"" + iso.format(new Date(ende)) + "\",\"allowWhileIdle\":true}}"
        );
        LocalNotification mitteilung = LocalNotification.Companion.buildNotificationFromJSObject(wunsch);
        NotificationStorage ablage = new NotificationStorage(app);
        assertNotNull(new LocalNotificationManager(ablage, null, app, CapConfig.loadDefault(app)).schedule(null, Collections.singletonList(mitteilung)));
        ablage.appendNotifications(Collections.singletonList(mitteilung));
        assertEquals("Mitteilung kam zu früh", null, finden(mitteilungen));

        warten(() -> finden(mitteilungen) != null, 150);
        StatusBarNotification da = finden(mitteilungen);
        assertNotNull("Keine Mitteilung am Pausenende", da);
        long spaet = da.getPostTime() - ende;
        Log.i("PauseTest", "Mitteilung kam " + spaet + " ms nach dem Pausenende, Bildschirm an: " + strom.isInteractive());
        assertTrue("Mitteilung kam vor dem Pausenende", spaet >= 0);
        assertEquals("pause", da.getNotification().getChannelId());
        assertEquals("Pause vorbei", da.getNotification().extras.getString(Notification.EXTRA_TITLE));
    }

    @After
    public void aufraeumen() throws Exception {
        app.getSystemService(NotificationManager.class).cancel(ID);
        befehl("input keyevent KEYCODE_WAKEUP");
    }

    private static StatusBarNotification finden(NotificationManager mitteilungen) {
        for (StatusBarNotification n : mitteilungen.getActiveNotifications()) if (n.getId() == ID) return n;
        return null;
    }

    private interface Bedingung {
        boolean erfuellt();
    }

    private static void warten(Bedingung b, int sekunden) {
        long bis = SystemClock.elapsedRealtime() + sekunden * 1000L;
        while (!b.erfuellt() && SystemClock.elapsedRealtime() < bis) SystemClock.sleep(500);
    }

    private static void befehl(String zeile) throws IOException {
        ParcelFileDescriptor aus = InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand(zeile);
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(aus)) {
            while (in.read() >= 0) { /* bis der Befehl fertig ist */ }
        }
    }
}
