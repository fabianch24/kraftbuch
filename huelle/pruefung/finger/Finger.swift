import XCTest

/// Der Finger für den Durchlauf im Simulator: Home, Sperren, Entsperren, Erlaubnis antippen, Bildschirmfotos.
/// Was dran ist, sagt die App über Dateien in „Dokumente“ (../pruefung.js, Teil „uhr“). Die Antwort steht in der Ok-Datei. Gestartet von ../simulator.sh.
final class Finger: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "de.kraftbuch.app")
    private let handy = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private let doku = URL(fileURLWithPath: ProcessInfo.processInfo.environment["DOKU"] ?? "/tmp")
    private let aus = URL(fileURLWithPath: ProcessInfo.processInfo.environment["AUS"] ?? "/tmp")

    @MainActor
    func testPausenuhr() throws {
        continueAfterFailure = true
        app.launch()
        var bisher = ""
        var zuletzt = Date()
        while Date().timeIntervalSince(zuletzt) < 300 {
            let schritt = (try? String(contentsOf: doku.appendingPathComponent("pruefung-schritt.txt"), encoding: .utf8)) ?? ""
            let ok = doku.appendingPathComponent("pruefung-ok-" + schritt)
            guard !schritt.isEmpty, schritt != bisher, !FileManager.default.fileExists(atPath: ok.path) else { warte(0.5); continue }
            print("Schritt", schritt)
            let antwort = mache(schritt)
            print("Antwort", antwort)
            try antwort.write(to: ok, atomically: true, encoding: .utf8)
            bisher = schritt
            zuletzt = Date()
            if schritt.hasPrefix("ende-") { return }
        }
        bild("haengt")
        XCTFail("Fünf Minuten ohne neuen Schritt, zuletzt: " + bisher)
    }

    @MainActor
    private func mache(_ schritt: String) -> String {
        switch schritt {
        case "9-erlauben":
            let ja = handy.buttons.matching(NSPredicate(format: "label IN {'Allow', 'Erlauben'}")).firstMatch
            guard ja.waitForExistence(timeout: 20) else { bild(schritt); return "keine Frage" }
            ja.tap()
        case "10-insel":
            XCUIDevice.shared.press(.home)
            warte(8)
            bild(schritt)
            let da = uhrDa()
            handy.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.035)).press(forDuration: 1.2)
            warte(2)
            bild("11-insel-gross")
            XCUIDevice.shared.press(.home)
            zurueck()
            return da
        case "8-ohne-pause": // Gegenprobe: überlebt die App eine Minute im Hintergrund, wenn keine Pause läuft?
            XCUIDevice.shared.press(.home)
            warte(60)
            let lebt = app.state != .notRunning
            zurueck()
            return lebt ? "lebt" : "beendet"
        case "12-sperrbildschirm": // sperren, kurz ansehen, vor dem Pausenende wieder öffnen
            sperren()
            bild(schritt)
            merkeAufbau(schritt)
            let da = uhrDa()
            zurueck()
            return da
        case "13-gesperrt": // die ganze Pause gesperrt lassen (60 Sekunden)
            sperren()
            let da = uhrDa()
            warte(75)
            wecken()
            bild("13-nach-der-pause")
            merkeAufbau("13-nach-der-pause")
            let danach = uhrDa()
            zurueck()
            return da + ", danach " + danach
        case "14-andere-app": // andere App vorne, bis iOS das Kraftbuch angehalten hat und die Pause um ist (60 Sekunden)
            XCUIApplication(bundleIdentifier: "com.apple.Preferences").launch()
            warte(40)
            bild("14-andere-app")
            warte(45)
            bild("15-andere-app-danach")
            warte(90)
            bild("16-andere-app-spaeter")
            zurueck()
        default:
            warte(1)
            bild(schritt)
        }
        return "ok"
    }

    /// Steht die laufende Uhr auf dem Bildschirm?
    @MainActor
    private func uhrDa() -> String {
        let texte = handy.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Pause läuft' OR label CONTAINS 'Resting'"))
        return texte.firstMatch.exists ? "da" : "weg"
    }

    @MainActor
    private func sperren() {
        taste()
        warte(2)
        // Ohne Code meldet iOS der App das Sperren nicht, siehe App/Pausenuhr.swift
        CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName("de.kraftbuch.pruefung.gesperrt" as CFString), nil, nil, true)
        warte(3)
        wecken()
    }

    @MainActor
    private func wecken() {
        taste()
        warte(3)
        let ja = handy.buttons.matching(NSPredicate(format: "label IN {'Allow', 'Erlauben'}")).firstMatch
        if ja.exists { bild("frage-live-aktivitaet"); ja.tap(); warte(1) }
    }

    @MainActor
    private func taste() {
        let sperrtaste = NSSelectorFromString("pressLockButton")
        guard XCUIDevice.shared.responds(to: sperrtaste) else { return XCTFail("pressLockButton gibt es nicht mehr") }
        XCUIDevice.shared.perform(sperrtaste)
    }

    @MainActor
    private func zurueck() {
        warte(1)
        app.activate()
        warte(3)
    }

    @MainActor
    private func bild(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: aus.appendingPathComponent(name + ".png"))
    }

    @MainActor
    private func merkeAufbau(_ name: String) {
        try? handy.debugDescription.write(to: aus.appendingPathComponent(name + ".txt"), atomically: true, encoding: .utf8)
    }

    private func warte(_ s: TimeInterval) { Thread.sleep(forTimeInterval: s) }
}
