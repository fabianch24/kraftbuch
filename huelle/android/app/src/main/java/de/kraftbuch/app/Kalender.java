package de.kraftbuch.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.CalendarContract;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Öffnet die Kalender-App mit einem ausgefüllten Termin, gespeichert wird erst dort. Braucht keine Erlaubnis.
 * Der Weg über eine Kalenderdatei passt auf Android nicht: Im Teilen-Menü tauchen Kalender-Apps dafür nicht verlässlich auf.
 */
@CapacitorPlugin(name = "Kalender")
public class Kalender extends Plugin {

    @PluginMethod
    public void eintragen(PluginCall call) {
        JSObject d = call.getData();
        Intent termin = new Intent(Intent.ACTION_INSERT)
            .setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, d.optLong("beginn"))
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, d.optLong("ende"))
            .putExtra(CalendarContract.Events.RRULE, d.optString("regel"))
            .putExtra(CalendarContract.Events.TITLE, d.optString("titel"))
            .putExtra(CalendarContract.Events.DESCRIPTION, d.optString("text"));
        try {
            getActivity().startActivity(termin);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("Keine Kalender-App");
        }
    }
}
