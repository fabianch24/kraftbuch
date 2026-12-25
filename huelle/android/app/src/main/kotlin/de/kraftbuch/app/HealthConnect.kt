package de.kraftbuch.app

import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.RemoteException
import androidx.activity.result.ActivityResultLauncher
import androidx.core.net.toUri
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.IOException
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject

val GEWICHT_LESEN = HealthPermission.getReadPermission(WeightRecord::class)
val TRAINING_SCHREIBEN = HealthPermission.getWritePermission(ExerciseSessionRecord::class)

class Messung(val zeit: Long, val kg: Double)

class Einheit(val id: String, val version: Long, val start: Long, val ende: Long, val titel: String, val beweglichkeit: Boolean)

/** Nur zwei Dinge: Körpergewicht lesen, fertige Trainings schreiben. Mehr Rechte braucht die App nicht, also fragt sie auch nicht danach. */
class HealthAblage(private val client: HealthConnectClient) {

    suspend fun rechte(): Set<String> = client.permissionController.getGrantedPermissions()

    suspend fun gewichte(seit: Instant): List<Messung> {
        val liste = mutableListOf<Messung>()
        var seite: String? = null
        do {
            val antwort = client.readRecords(ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.after(seit), pageToken = seite))
            antwort.records.mapTo(liste) { Messung(it.time.toEpochMilli(), it.weight.inKilograms) }
            seite = antwort.pageToken
        } while (!seite.isNullOrEmpty())
        return liste
    }

    /**
     * Die Kennung des Trainings ist auch die Kennung in Health Connect: Noch einmal geschrieben ergibt das keinen zweiten Eintrag, eine höhere
     * Version ersetzt den alten. Einzeln, damit ein abgelehntes Training die anderen nicht aufhält. Liefert, was angekommen ist.
     */
    suspend fun trainings(liste: List<Einheit>, zone: ZoneId = ZoneId.systemDefault()): List<String> = liste.filter { schreiben(it, zone) }.map { it.id }

    private suspend fun schreiben(e: Einheit, zone: ZoneId): Boolean {
        val start = Instant.ofEpochMilli(e.start)
        val ende = Instant.ofEpochMilli(e.ende)
        return try {
            client.insertRecords(
                listOf(
                    ExerciseSessionRecord(
                        startTime = start,
                        startZoneOffset = zone.rules.getOffset(start),
                        endTime = ende,
                        endZoneOffset = zone.rules.getOffset(ende),
                        exerciseType = if (e.beweglichkeit) ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING else ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING,
                        title = e.titel.ifBlank { null },
                        metadata = Metadata.activelyRecorded(clientRecordId = "kraftbuch-" + e.id, clientRecordVersion = e.version, device = Device(type = Device.TYPE_PHONE)),
                    ),
                ),
            )
            true
        } catch (_: IllegalArgumentException) {
            false // unmögliche Zeiten, etwa Ende vor Beginn
        } catch (_: IllegalStateException) {
            false
        } catch (_: IOException) {
            false
        } catch (_: RemoteException) {
            false
        }
    }
}

/** Verbindung zu Health Connect. Wann gelesen und geschrieben wird, entscheidet src/48-health-connect.js, nur nach dem Ja der Person. */
@CapacitorPlugin(name = "HealthConnect")
class HealthConnect : Plugin() {
    private val lauf = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val nacheinander = Mutex()
    private var frage: PluginCall? = null
    private lateinit var fragen: ActivityResultLauncher<Set<String>>

    override fun load() {
        fragen = bridge.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
            val ruf = frage
            frage = null
            if (ruf != null) erledigen(ruf) { stand() }
        }
    }

    override fun handleOnDestroy() {
        lauf.cancel()
    }

    @PluginMethod
    fun stand(call: PluginCall) = erledigen(call) { stand() }

    /** Zeigt Googles eigene Frage, immer nur für das eine Recht. Nach zweimal Nein zeigt Android sie nicht mehr, dann hilft nur [oeffnen]. */
    @PluginMethod
    fun erlauben(call: PluginCall) {
        if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) return erledigen(call) { stand() }
        frage?.reject("abgelöst")
        frage = call
        fragen.launch(setOf(if (call.getString("was") == "gewicht") GEWICHT_LESEN else TRAINING_SCHREIBEN))
    }

    @PluginMethod
    fun gewichte(call: PluginCall) = erledigen(call) {
        val liste = JSArray()
        ablage().gewichte(Instant.ofEpochMilli(call.data.optLong("seit"))).forEach { liste.put(JSObject().put("zeit", it.zeit).put("kg", it.kg)) }
        JSObject().put("liste", liste)
    }

    @PluginMethod
    fun trainings(call: PluginCall) = erledigen(call) {
        val fertig = JSArray()
        ablage().trainings(call.getArray("liste").toList<JSONObject>().map { einheit(it) }).forEach { fertig.put(it) }
        JSObject().put("fertig", fertig)
    }

    /** Health Connect öffnen (Rechte und Einträge verwalten). Fehlt es oder ist es zu alt, in den Play Store. */
    @PluginMethod
    fun oeffnen(call: PluginCall) {
        val ziel = if (HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE) {
            Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
        } else {
            Intent(Intent.ACTION_VIEW, "market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding".toUri()).setPackage("com.android.vending")
        }
        try {
            activity.startActivity(ziel)
            call.resolve()
        } catch (e: ActivityNotFoundException) {
            call.reject("nicht gefunden", e)
        }
    }

    private fun einheit(o: JSONObject) = Einheit(o.getString("id"), o.optLong("version"), o.optLong("start"), o.optLong("ende"), o.optString("titel"), o.optBoolean("beweglichkeit"))

    private fun ablage() = HealthAblage(HealthConnectClient.getOrCreate(context))

    private suspend fun stand(): JSObject {
        val status = HealthConnectClient.getSdkStatus(context)
        val rechte = if (status == HealthConnectClient.SDK_AVAILABLE) ablage().rechte() else emptySet()
        return JSObject()
            .put("da", when (status) {
                HealthConnectClient.SDK_AVAILABLE -> "ja"
                HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "holen"
                else -> "nein"
            })
            .put("gewicht", GEWICHT_LESEN in rechte)
            .put("training", TRAINING_SCHREIBEN in rechte)
    }

    // Eins nach dem anderen; Fehler gehen an die Web-App, die es beim nächsten Öffnen wieder versucht.
    private fun erledigen(call: PluginCall, arbeit: suspend () -> JSObject) {
        lauf.launch {
            try {
                call.resolve(nacheinander.withLock { arbeit() })
            } catch (e: SecurityException) {
                call.reject("keine Erlaubnis", "KEINE_ERLAUBNIS", e)
            } catch (e: IllegalStateException) {
                call.reject("nicht erreichbar", e)
            } catch (e: IOException) {
                call.reject("nicht erreichbar", e)
            } catch (e: RemoteException) {
                call.reject("nicht erreichbar", e)
            }
        }
    }
}
