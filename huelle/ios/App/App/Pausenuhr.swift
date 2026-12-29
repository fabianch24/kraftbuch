import ActivityKit
import Capacitor
import UIKit

/// Laufende Satzpause als Live-Aktivität: Uhr und nächster Satz auf dem Sperrbildschirm und in der Dynamic Island (ab iOS 16.2, davor nichts).
/// Gleiche Aufrufe wie android/…/Pausenuhr.java. Den Ton am Ende macht weiter die geplante Mitteilung (bruecke.js).
@objc(Pausenuhr)
public class Pausenuhr: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "Pausenuhr"
    public let jsName = "Pausenuhr"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "zeigen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "weg", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stand", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        guard #available(iOS 16.2, *) else { return }
        Task { @MainActor in _ = LaufendeUhr.eine }
    }

    @objc func zeigen(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { return call.resolve() }
        let pause = call.getDouble("pause") ?? 0, ende = call.getDouble("ende") ?? 0
        let stand = PausenuhrAngaben.ContentState(
            beginn: Date(timeIntervalSince1970: pause / 1000), ende: Date(timeIntervalSince1970: ende / 1000),
            titel: call.getString("titel") ?? "", text: call.getString("text") ?? "", vorbei: call.getString("vorbei") ?? "")
        Task { @MainActor in
            await LaufendeUhr.eine.zeigen(pause: pause, stand: stand)
            call.resolve()
        }
    }

    @objc func weg(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { return call.resolve() }
        Task { @MainActor in
            await LaufendeUhr.eine.weg()
            call.resolve()
        }
    }

    /// Was gerade zu sehen ist, für den Durchlauf im Simulator (pruefung/pruefung.js)
    @objc func stand(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { return call.resolve(["erlaubt": false, "liste": []]) }
        let liste: [JSObject] = Activity<PausenuhrAngaben>.activities.map {
            ["pause": $0.attributes.pause, "ende": $0.content.state.ende.timeIntervalSince1970 * 1000, "text": $0.content.state.text, "zustand": "\($0.activityState)"]
        }
        call.resolve(["erlaubt": ActivityAuthorizationInfo().areActivitiesEnabled, "liste": liste])
    }
}

/// iOS hält die App nach etwa 30 Sekunden im Hintergrund an, dann kann sie nichts mehr wegräumen. Ohne eigenen Push-Server bleiben zwei Wege:
/// - Handy gesperrt: Aktivität gleich beenden mit „am Pausenende entfernen“. Der Sperrbildschirm zählt weiter, iOS räumt sie pünktlich weg.
/// - Andere App vorne: Aktivität laufen lassen, denn eine beendete verschwindet sofort aus der Dynamic Island. Bei 0 steht dort „Pause vorbei“
///   (staleDate), weg ist sie, sobald man das Kraftbuch öffnet.
@available(iOS 16.2, *)
@MainActor
final class LaufendeUhr {
    static let eine = LaufendeUhr()
    private typealias Aktivitaet = Activity<PausenuhrAngaben>

    private var aktivitaet: Activity<PausenuhrAngaben>?
    private var stand: PausenuhrAngaben.ContentState?
    private var pause: Double = 0
    private var abgelehnt: Double = 0 // diese Pause wurde weggewischt: nicht wieder hinstellen, auch nicht bei „+15“
    private var zeit = UIBackgroundTaskIdentifier.invalid
    private var schluss: Task<Void, Never>?

    private init() {
        // App in der Pause neu gestartet: an die laufende Anzeige anknüpfen
        if let da = Aktivitaet.activities.first(where: { Self.laeuft($0) }) {
            aktivitaet = da
            pause = da.attributes.pause
            stand = da.content.state
        }
        let post = NotificationCenter.default
        _ = post.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in
            MainActor.assumeIsolated { LaufendeUhr.eine.imHintergrund() }
        }
        _ = post.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in await LaufendeUhr.eine.wiederVorne() }
        }
        _ = post.addObserver(forName: UIApplication.protectedDataWillBecomeUnavailableNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in await LaufendeUhr.eine.gesperrt() }
        }
        #if targetEnvironment(simulator)
        // Der Simulator hat keinen Code, iOS meldet das Sperren dort also nicht. Der Durchlauf sagt es selbst (pruefung/finger/Finger.swift).
        CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), nil, { _, _, _, _, _ in
            Task { @MainActor in await LaufendeUhr.eine.gesperrt() }
        }, "de.kraftbuch.pruefung.gesperrt" as CFString, nil, .deliverImmediately)
        #endif
    }

    func zeigen(pause neu: Double, stand neuerStand: PausenuhrAngaben.ContentState) async {
        weggewischt()
        guard neuerStand.ende > Date(), neu != abgelehnt, ActivityAuthorizationInfo().areActivitiesEnabled else { return await weg() }
        pause = neu
        stand = neuerStand
        await auffrischen()
    }

    func weg() async {
        stand = nil
        await beenden()
    }

    private static func laeuft(_ a: Activity<PausenuhrAngaben>) -> Bool { a.activityState == .active || a.activityState == .stale }

    private func weggewischt() {
        if let a = aktivitaet, a.activityState == .dismissed, a.attributes.pause == pause, let bis = stand?.ende, bis > Date() { abgelehnt = pause }
    }

    private func auffrischen() async {
        guard let soll = stand, soll.ende > Date(), pause != abgelehnt else { return }
        let inhalt = ActivityContent(state: soll, staleDate: soll.ende)
        if let a = aktivitaet, a.attributes.pause == pause, Self.laeuft(a) { return await a.update(inhalt) }
        // Neu anlegen erlaubt iOS nur, solange die App vorne ist. Sonst die beendete auf dem Sperrbildschirm stehen lassen.
        guard UIApplication.shared.applicationState != .background else { return }
        await beenden()
        guard stand == soll else { return } // inzwischen übersprungen oder verlängert
        do { aktivitaet = try Activity.request(attributes: PausenuhrAngaben(pause: pause), content: inhalt, pushType: nil) } catch { CAPLog.print("Pausenuhr:", error.localizedDescription) }
    }

    private func beenden() async {
        let alte = aktivitaet
        aktivitaet = nil
        await alte?.end(nil, dismissalPolicy: .immediate)
        for a in Aktivitaet.activities where a.id != alte?.id { await a.end(nil, dismissalPolicy: .immediate) }
    }

    /// Nur im Simulator: hält fest, wann Hintergrundzeit genommen und zurückgegeben wird (simulator.sh liest es aus dem Protokoll)
    private func notiz(_ text: String) {
        #if targetEnvironment(simulator)
        NSLog("Pausenuhr-Notiz: %@, übrig %.0f", text, min(999, UIApplication.shared.backgroundTimeRemaining))
        #endif
    }

    private func imHintergrund() {
        notiz("im Hintergrund")
        guard let bis = stand?.ende, bis > Date(), aktivitaet != nil else { return }
        freigeben()
        zeit = UIApplication.shared.beginBackgroundTask(withName: "Pausenuhr") {
            MainActor.assumeIsolated {
                LaufendeUhr.eine.notiz("Zeit abgelaufen")
                LaufendeUhr.eine.freigeben()
            }
        }
        notiz("Aufgabe \(zeit.rawValue) begonnen")
        // Endet die Pause bald, räumt die App selbst auf. Sonst die Zeit von allein zurückgeben, bevor iOS sie nach etwa 30 Sekunden einfordert:
        // Wer zu spät dran ist, wird beendet. 20 Sekunden reichen auch, um das Sperren mitzubekommen (iOS meldet es nach etwa zehn).
        schluss = Task {
            try? await Task.sleep(nanoseconds: UInt64(min(20, max(0, bis.timeIntervalSinceNow)) * 1_000_000_000))
            guard !Task.isCancelled else { return }
            if let ende = stand?.ende, ende <= Date() { await weg() }
            freigeben()
        }
        if !UIApplication.shared.isProtectedDataAvailable { Task { await gesperrt() } }
    }

    private func freigeben() {
        schluss?.cancel()
        schluss = nil
        guard zeit != .invalid else { return }
        UIApplication.shared.endBackgroundTask(zeit)
        notiz("Aufgabe \(zeit.rawValue) zurückgegeben")
        zeit = .invalid
    }

    private func gesperrt() async {
        notiz("gesperrt")
        guard let soll = stand, soll.ende > Date(), let a = aktivitaet, a.activityState == .active else { return }
        // Eine Sekunde Luft: iOS weckt die App dabei manchmal kurz, die Mitteilung zum Pausenende soll dann schon da sein
        await a.end(ActivityContent(state: soll, staleDate: nil), dismissalPolicy: .after(soll.ende.addingTimeInterval(1)))
    }

    private func wiederVorne() async {
        freigeben()
        guard let bis = stand?.ende else { return }
        if bis <= Date() { return await weg() }
        weggewischt()
        if let a = aktivitaet, Self.laeuft(a) { return }
        await auffrischen()
    }
}
