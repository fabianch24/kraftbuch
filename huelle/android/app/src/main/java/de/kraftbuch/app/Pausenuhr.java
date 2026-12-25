package de.kraftbuch.app;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Laufende Satzpause als stille Mitteilung: Uhr zählt herunter, darunter der nächste Satz, auch auf dem Sperrbildschirm.
 * Uhr und Ende übernimmt Android selbst. Die App muss dafür nicht wach bleiben, deshalb braucht es keinen Vordergrunddienst.
 * Ab Android 16 bittet sie um den Platz als „Live-Update“ (Chip in der Statusleiste). Den Ton am Ende macht weiter die geplante Mitteilung (bruecke.js).
 */
@CapacitorPlugin(name = "Pausenuhr")
public class Pausenuhr extends Plugin {

    static final String KANAL = "pausenuhr";
    static final int ID = 2; // 1 = „Pause vorbei“ in bruecke.js
    private static final String WEGGEWISCHT = "de.kraftbuch.app.PAUSENUHR_WEG";

    private long gezeigt; // Beginn der Pause, zu der die Uhr gehört
    private long ende;
    private long abgelehnt; // diese Pause wurde weggewischt: nicht wieder hinstellen, auch nicht bei „+15“

    private final BroadcastReceiver wischen = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            long pause = intent.getLongExtra("pause", 0);
            if (pause == gezeigt && System.currentTimeMillis() < ende) abgelehnt = pause; // danach hat Android sie selbst weggeräumt
        }
    };

    @Override
    public void load() {
        NotificationChannel kanal = new NotificationChannel(KANAL, "Pausenuhr", NotificationManager.IMPORTANCE_DEFAULT); // stiller Kanal, aber nicht „lautlos“: Lautloses blenden viele Handys auf dem Sperrbildschirm aus
        kanal.setDescription("Läuft während der Satzpause mit, ohne Ton");
        kanal.setSound(null, null);
        kanal.enableVibration(false);
        kanal.setShowBadge(false);
        kanal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationManagerCompat.from(getContext()).createNotificationChannel(kanal);
        ContextCompat.registerReceiver(getContext(), wischen, new IntentFilter(WEGGEWISCHT), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(wischen);
    }

    @PluginMethod
    public void zeigen(PluginCall call) {
        JSObject d = call.getData(); // optLong statt call.getLong: das liefert bei kleinen oder krummen Zahlen nichts
        zeigen(d.optLong("pause"), d.optLong("ende"), d.optString("titel"), d.optString("text"));
        call.resolve();
    }

    @PluginMethod
    public void weg(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(ID);
        call.resolve();
    }

    @SuppressLint("MissingPermission") // geprüft mit areNotificationsEnabled
    private void zeigen(long pause, long bis, String titel, String text) {
        NotificationManagerCompat mitteilungen = NotificationManagerCompat.from(getContext());
        long rest = bis - System.currentTimeMillis();
        if (rest <= 0 || pause == abgelehnt || !mitteilungen.areNotificationsEnabled()) {
            mitteilungen.cancel(ID);
            return;
        }
        gezeigt = pause;
        ende = bis;
        Context app = getContext();
        int fest = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent oeffnen = new Intent(app, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        Intent wisch = new Intent(WEGGEWISCHT).setPackage(app.getPackageName()).putExtra("pause", pause);
        mitteilungen.notify(
            ID,
            new NotificationCompat.Builder(app, KANAL)
                .setSmallIcon(R.drawable.ic_stat_kraftbuch)
                .setColor(0xFF2F6BEA)
                .setContentTitle(titel)
                .setContentText(text)
                .setWhen(bis)
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setChronometerCountDown(true)
                .setTimeoutAfter(rest) // bei 0 verschwindet sie, auch wenn die App nicht mehr läuft
                .setOngoing(true)
                .setRequestPromotedOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(PendingIntent.getActivity(app, 0, oeffnen, fest))
                .setDeleteIntent(PendingIntent.getBroadcast(app, 0, wisch, fest))
                .build()
        );
    }
}
