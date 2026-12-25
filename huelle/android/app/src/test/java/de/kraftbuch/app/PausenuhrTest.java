package de.kraftbuch.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowLooper;

/** Laufende Pausenuhr: Angaben der Mitteilung, verlängern, beenden, wegwischen. Wie sie auf dem Sperrbildschirm aussieht, zeigt nur ein echtes Handy. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36, shadows = StartTest.OhneServiceWorker.class)
public class PausenuhrTest {

    private static final long BEGINN = 5;
    private NotificationManager mitteilungen;
    private Pausenuhr uhr;

    @Before
    public void starten() {
        StartTest.webviewVorgeben();
        MainActivity app = Robolectric.buildActivity(MainActivity.class).create().get();
        mitteilungen = (NotificationManager) RuntimeEnvironment.getApplication().getSystemService(Context.NOTIFICATION_SERVICE);
        uhr = (Pausenuhr) app.getBridge().getPlugin("Pausenuhr").getInstance();
    }

    @Test
    public void laeuftVonSelbstBisZumEnde() {
        long ende = System.currentTimeMillis() + 90_000;
        zeigen(BEGINN, ende);
        Notification n = da();
        assertEquals(ende, n.when);
        assertTrue("Uhr zählt herunter", n.extras.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER) && n.extras.getBoolean(Notification.EXTRA_CHRONOMETER_COUNT_DOWN));
        assertTrue("verschwindet am Ende: " + n.getTimeoutAfter(), n.getTimeoutAfter() > 80_000 && n.getTimeoutAfter() <= 90_000);
        assertEquals("Pause läuft", n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("Als Nächstes: Bankdrücken · 60 kg × 8", n.extras.getString(Notification.EXTRA_TEXT));
        assertEquals("auf dem Sperrbildschirm lesbar", Notification.VISIBILITY_PUBLIC, n.visibility);
        // Vorgaben für Live-Updates einzeln (developer.android.com, „Create live update notifications“). hasPromotableCharacteristics() von Android 16.0
        // verlangt noch eine eingefärbte Mitteilung, seit 16 QPR1 ist genau das verboten.
        assertTrue("Live-Update erbeten", NotificationCompat.isRequestPromotedOngoing(n));
        assertTrue("laufend", (n.flags & Notification.FLAG_ONGOING_EVENT) != 0);
        assertTrue("ohne eigene Ansicht, Stil, Gruppe und Einfärbung", n.contentView == null && n.extras.getString(Notification.EXTRA_TEMPLATE) == null && n.getGroup() == null && !n.extras.getBoolean(Notification.EXTRA_COLORIZED));
        assertNull("still", mitteilungen.getNotificationChannel(n.getChannelId()).getSound());
    }

    @Test
    public void verlaengernUndUeberspringen() {
        long ende = System.currentTimeMillis() + 90_000;
        zeigen(BEGINN, ende);
        zeigen(BEGINN, ende + 15_000);
        assertEquals("nur eine Uhr", 1, mitteilungen.getActiveNotifications().length);
        assertEquals(ende + 15_000, da().when);
        assertTrue(da().getTimeoutAfter() > 95_000);
        uhr.weg(ruf("weg", new JSObject()));
        assertNull("weg nach „Weiter“", da());
        zeigen(BEGINN, System.currentTimeMillis() - 1);
        assertNull("abgelaufene Pause zeigt nichts", da());
    }

    @Test
    public void weggewischtBleibtWegBisZurNaechstenPause() throws Exception {
        long ende = System.currentTimeMillis() + 90_000;
        zeigen(BEGINN, ende);
        da().deleteIntent.send();
        ShadowLooper.idleMainLooper();
        mitteilungen.cancelAll();
        zeigen(BEGINN, ende + 15_000);
        assertNull("dieselbe Pause kommt nicht wieder", da());
        zeigen(BEGINN + 1, ende + 200_000);
        assertEquals("die nächste schon", ende + 200_000, da().when);
    }

    @Test
    public void ohneErlaubnisNichts() {
        Shadows.shadowOf(mitteilungen).setNotificationsEnabled(false);
        zeigen(BEGINN, System.currentTimeMillis() + 90_000);
        assertNull(da());
    }

    private Notification da() {
        return Shadows.shadowOf(mitteilungen).getNotification(Pausenuhr.ID);
    }

    // Durch dieselbe Tür wie bruecke.js. Zahlen kommen dort als Double oder Long an.
    private void zeigen(long pause, long ende) {
        uhr.zeigen(ruf("zeigen", new JSObject().put("pause", pause).put("ende", ende).put("titel", "Pause läuft").put("text", "Als Nächstes: Bankdrücken · 60 kg × 8")));
    }

    private PluginCall ruf(String name, JSObject daten) {
        return new PluginCall(null, "Pausenuhr", "-1", name, daten) {
            @Override
            public void resolve() {}

            @Override
            public void reject(String grund) {
                throw new AssertionError(grund);
            }
        };
    }
}
