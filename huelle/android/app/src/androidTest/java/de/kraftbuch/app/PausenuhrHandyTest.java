package de.kraftbuch.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.NotificationManager;
import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.InputStream;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Räumt Android die laufende Pausenuhr bei 0 selbst weg, auch bei ausgeschaltetem Bildschirm? Ohne WebView, wie PauseMitteilungTest. */
@RunWith(AndroidJUnit4.class)
public class PausenuhrHandyTest {

    private final Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private final NotificationManager mitteilungen = app.getSystemService(NotificationManager.class);
    private final Pausenuhr uhr = new Pausenuhr() {
        @Override
        public Context getContext() {
            return app;
        }
    };

    @Test
    public void laeuftUndVerschwindetVonSelbst() throws Exception {
        befehl("pm grant " + app.getPackageName() + " android.permission.POST_NOTIFICATIONS");
        uhr.load();
        long beginn = System.currentTimeMillis();
        zeigen(beginn, beginn + 60_000);
        long ende = beginn + 75_000;
        zeigen(beginn, ende); // +15 Sekunden
        warten(() -> da() != null && da().getNotification().when == ende, 30);
        assertNotNull("Uhr fehlt", da());
        assertEquals("verlängert", ende, da().getNotification().when);

        befehl("input keyevent KEYCODE_SLEEP");
        SystemClock.sleep(3_000);
        befehl("input keyevent KEYCODE_WAKEUP"); // Sperrbildschirm
        SystemClock.sleep(8_000);
        befehl("screencap -p /data/local/tmp/pausenuhr.png");
        befehl("input keyevent KEYCODE_SLEEP");
        assertTrue("noch da, solange die Pause läuft", System.currentTimeMillis() > ende || da() != null);

        warten(() -> da() == null, 150);
        long spaet = System.currentTimeMillis() - ende;
        assertNull("Uhr bleibt nach dem Pausenende stehen", da());
        Log.i("PauseTest", "Uhr war " + spaet + " ms nach dem Pausenende weg");
        assertTrue("Uhr war zu früh weg", spaet >= -500);
    }

    @After
    public void aufraeumen() throws Exception {
        mitteilungen.cancel(Pausenuhr.ID);
        uhr.handleOnDestroy();
        befehl("input keyevent KEYCODE_WAKEUP");
    }

    private void zeigen(long pause, long ende) {
        JSObject daten = new JSObject().put("pause", pause).put("ende", ende).put("titel", "Pause läuft").put("text", "Als Nächstes: Bankdrücken · 60 kg × 8");
        uhr.zeigen(new PluginCall(null, "Pausenuhr", "-1", "zeigen", daten) {
            @Override
            public void resolve() {}
        });
    }

    private StatusBarNotification da() {
        for (StatusBarNotification n : mitteilungen.getActiveNotifications()) if (n.getId() == Pausenuhr.ID) return n;
        return null;
    }

    private interface Bedingung {
        boolean erfuellt();
    }

    private static void warten(Bedingung b, int sekunden) {
        long bis = SystemClock.elapsedRealtime() + sekunden * 1000L;
        while (!b.erfuellt() && SystemClock.elapsedRealtime() < bis) SystemClock.sleep(250);
    }

    private static void befehl(String zeile) throws Exception {
        ParcelFileDescriptor aus = InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand(zeile);
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(aus)) {
            while (in.read() >= 0) { /* bis der Befehl fertig ist */ }
        }
    }
}
