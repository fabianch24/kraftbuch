package de.kraftbuch.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.Intent;
import android.provider.CalendarContract;
import com.getcapacitor.JSObject;
import com.getcapacitor.MessageHandler;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginResult;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

/** Trainingszeiten gehen als ausgefüllter Serientermin an die Kalender-App. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36, shadows = StartTest.OhneServiceWorker.class)
public class KalenderTest {

    private static class Aufruf extends PluginCall {

        boolean gut;
        String fehler;

        Aufruf(JSObject daten) {
            super((MessageHandler) null, "Kalender", "1", "eintragen", daten);
        }

        @Override
        public void resolve() {
            gut = true;
        }

        @Override
        public void reject(String text) {
            fehler = text;
        }
    }

    private static JSObject termin() {
        JSObject d = new JSObject();
        d.put("beginn", 1766680200000L);
        d.put("ende", 1766683800000L);
        d.put("regel", "FREQ=WEEKLY;BYDAY=MO,WE,FR");
        d.put("titel", "Training");
        d.put("text", "Geplant im Kraftbuch");
        return d;
    }

    private static MainActivity app() {
        StartTest.webviewVorgeben();
        return Robolectric.buildActivity(MainActivity.class).create().get();
    }

    @Test
    public void oeffnetDenKalenderMitSerientermin() {
        MainActivity app = app();
        Aufruf ruf = new Aufruf(termin());
        ((Kalender) app.getBridge().getPlugin("Kalender").getInstance()).eintragen(ruf);

        Intent i = shadowOf(app).getNextStartedActivity();
        assertTrue(ruf.gut);
        assertEquals(Intent.ACTION_INSERT, i.getAction());
        assertEquals(CalendarContract.Events.CONTENT_URI, i.getData());
        assertEquals(1766680200000L, i.getLongExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, 0));
        assertEquals(1766683800000L, i.getLongExtra(CalendarContract.EXTRA_EVENT_END_TIME, 0));
        assertEquals("FREQ=WEEKLY;BYDAY=MO,WE,FR", i.getStringExtra(CalendarContract.Events.RRULE));
        assertEquals("Training", i.getStringExtra(CalendarContract.Events.TITLE));
    }

    @Test
    public void ohneKalenderAppKommtEinFehler() {
        MainActivity app = app();
        shadowOf(RuntimeEnvironment.getApplication()).checkActivities(true);
        Aufruf ruf = new Aufruf(termin());
        ((Kalender) app.getBridge().getPlugin("Kalender").getInstance()).eintragen(ruf);

        assertNull(shadowOf(app).getNextStartedActivity());
        assertEquals("Keine Kalender-App", ruf.fehler);
    }
}
