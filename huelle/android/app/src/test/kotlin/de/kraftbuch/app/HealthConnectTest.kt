package de.kraftbuch.app

import android.content.Intent
import android.content.pm.PackageManager
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.testing.FakeHealthConnectClient
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Mass
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config

/** Lesen und Schreiben gegen Googles nachgebautes Health Connect. Googles echte Erlaubnis-Seite zeigt nur ein Handy. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class HealthConnectTest {
    private val client = FakeHealthConnectClient()
    private val ablage = HealthAblage(client)
    private val beginn = Instant.now().minusSeconds(7200).toEpochMilli()
    private val berlin = ZoneId.of("Europe/Berlin")

    private fun einheit(version: Long = 1, titel: String = "Push", id: String = "a1", ende: Long = beginn + 3_600_000, beweglichkeit: Boolean = false) =
        Einheit(id, version, beginn, ende, titel, beweglichkeit)

    private fun eintraege() = runBlocking { client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, TimeRangeFilter.after(Instant.EPOCH))).records }

    @Test
    fun trainingStehtGenauEinmalDort() = runBlocking {
        assertEquals(listOf("a1"), ablage.trainings(listOf(einheit()), berlin))
        ablage.trainings(listOf(einheit()), berlin)
        val e = eintraege().single()
        assertEquals("Push", e.title)
        assertEquals(beginn, e.startTime.toEpochMilli())
        assertEquals(beginn + 3_600_000, e.endTime.toEpochMilli())
        assertEquals(ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING, e.exerciseType)
        assertEquals(berlin.rules.getOffset(e.startTime), e.startZoneOffset)
        assertEquals("kraftbuch-a1", e.metadata.clientRecordId)
        assertEquals("keine Notizen", null, e.notes)

        ablage.trainings(listOf(einheit(version = 2, titel = "Oberkörper")), berlin)
        assertEquals("Oberkörper", eintraege().single().title)
    }

    @Test
    fun unmoeglichesTrainingHaeltDieAnderenNichtAuf() = runBlocking {
        val fertig = ablage.trainings(listOf(einheit(id = "kaputt", ende = beginn - 1), einheit(id = "gut", beweglichkeit = true)), berlin)
        assertEquals(listOf("gut"), fertig)
        assertEquals(ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING, eintraege().single().exerciseType)
    }

    @Test
    fun gewichteUeberMehrereSeiten() = runBlocking {
        val jetzt = Instant.now().minusSeconds(10)
        val zone = ZoneOffset.UTC
        client.insertRecords((0 until 1500).map { WeightRecord(jetzt.minusSeconds(it * 60L), zone, Mass.kilograms(80.0 + it / 1000.0), Metadata.manualEntry()) })
        client.insertRecords(listOf(WeightRecord(jetzt.minusSeconds(40L * 86_400), zone, Mass.kilograms(99.0), Metadata.manualEntry())))
        val liste = ablage.gewichte(jetzt.minusSeconds(30L * 86_400))
        assertEquals(1500, liste.size)
        assertEquals(80.0, liste.maxBy { it.zeit }.kg, 0.0001)
        assertTrue("Älteres bleibt draußen", liste.none { it.kg > 90 })
    }

    @Test
    fun nurZweiRechteUndDatenschutzseiteVerlinkt() {
        val app = RuntimeEnvironment.getApplication()
        val rechte = app.packageManager.getPackageInfo(app.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions!!.filter { it.startsWith("android.permission.health.") }
        assertEquals(setOf(GEWICHT_LESEN, TRAINING_SCHREIBEN), rechte.toSet())
        val alt = Intent("androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE").setPackage(app.packageName)
        val neu = Intent("android.intent.action.VIEW_PERMISSION_USAGE").addCategory("android.intent.category.HEALTH_PERMISSIONS").setPackage(app.packageName)
        assertEquals("de.kraftbuch.app.DatenschutzActivity", app.packageManager.resolveActivity(alt, 0)!!.activityInfo.name)
        val alias = app.packageManager.resolveActivity(neu, 0)!!.activityInfo
        assertEquals("de.kraftbuch.app.DatenschutzActivity", alias.targetActivity)
        assertEquals("android.permission.START_VIEW_PERMISSION_USAGE", alias.permission)
    }

    @Test
    @Config(sdk = [36], qualifiers = "de")
    fun datenschutzseiteAufDeutsch() = assertEquals("datenschutz.html", seite())

    @Test
    @Config(sdk = [36], qualifiers = "fr")
    fun datenschutzseiteSonstAufEnglisch() = assertEquals("datenschutz-en.html", seite())

    private fun seite(): String {
        val activity = Robolectric.buildActivity(DatenschutzActivity::class.java).create().get()
        val web = activity.findViewById<android.view.ViewGroup>(android.R.id.content).getChildAt(0) as android.webkit.WebView
        val adresse = Shadows.shadowOf(web).lastLoadedUrl
        assertTrue(adresse.startsWith(DatenschutzActivity.ORDNER))
        val name = adresse.removePrefix(DatenschutzActivity.ORDNER)
        activity.assets.open("public/$name").use { assertTrue("Seite fehlt in der App", it.read() >= 0) }
        return name
    }
}
