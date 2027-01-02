import XCTest

/// Legt das Kraftbuch im Simulator über Safari auf den Home-Bildschirm, öffnet es dort und tippt in jeder Szene ins Eingabefeld.
/// Welche Szene dran ist, steht in stand.json; die Seite (szene.js) meldet über den Server, wo das Feld liegt. Gestartet von simulator.sh.
final class Finger: XCTestCase {
    private let handy = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    private let aus = URL(fileURLWithPath: ProcessInfo.processInfo.environment["AUS"] ?? "/tmp")
    private struct Bereit: Decodable { let nr: Int; let allein: Bool; let breite: Double; let hoehe: Double; let schirm: [Double]; let x: Double?; let y: Double? }

    @MainActor
    func testTastatur() throws {
        continueAfterFailure = true
        let szenen = (ProcessInfo.processInfo.environment["SZENEN"] ?? "komm:neu").split(separator: ",").map { $0.split(separator: ":").map(String.init) }
        // Bricht die Verbindung zum Simulator ab, startet xcodebuild den Test neu: dann ist die App schon da, und es geht mit der nächsten Szene weiter
        let merker = aus.appendingPathComponent("fertig-bis"), schon = Int((try? String(contentsOf: merker, encoding: .utf8)) ?? "") ?? -1
        if schon < 0 {
            stand(1, szenen[0])
            XCUIDevice.shared.system.open(URL(string: "http://localhost:8090/")!)
            warte(12)
            bild("00-safari"); aufbau("00-safari", safari)
            let daheim = aufHomeBildschirm()
            print("Home-Bildschirm:", daheim)
            if daheim { try? "0".write(to: merker, atomically: true, encoding: .utf8) }
        } else { try? FileManager.default.removeItem(at: aus.appendingPathComponent("bereit.json")); XCUIDevice.shared.press(.home); warte(2); handy.icons["Kraftbuch"].firstMatch.tap(); warte(6) }
        for (i, s) in szenen.enumerated() {
            if i < schon { continue }
            let nr = i + 1, name = String(format: "%02d-", nr) + s.joined(separator: "-")
            stand(nr, s)
            if schon >= 0 || nr > 1 { try? String(i).write(to: merker, atomically: true, encoding: .utf8) }
            guard let b = bereit(nr) else { print("FEHLER keine Meldung", name); bild(name + "-haengt"); continue }
            warte(1)
            bild(name + "-zu")
            if s.count > 2 && s[2] == "rand" { // Wischen vom linken Rand: verkleinert das Training, danach noch einmal (darf nichts beenden)
                datei("video-" + name)
                warte(5)
                for i in 1...2 {
                    handy.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5)).press(forDuration: 0.05, thenDragTo: handy.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
                    warte(2); bild(name + "-wisch\(i)")
                }
                datei("video-aus"); warte(3)
                continue
            }
            guard let x = b.x, let y = b.y else { print("FEHLER kein Feld", name); continue }
            datei("video-" + name)
            warte(7)
            tippe(b, x, y)
            warte(3.5)
            bild(name + "-auf")
            if s[0] == "satz" { // ab 3.271: mit offener Tastatur hin und her wischen, Kopf und Leiste müssen stehen bleiben (im Video messen)
                let o = handy.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.24)), u = handy.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.44))
                for hoch in [true, false, true, true, false] { (hoch ? u : o).press(forDuration: 0.02, thenDragTo: hoch ? o : u); warte(0.4) }
                bild(name + "-gewischt")
                warte(2.5) // ein Tipp in den Schwung hinein hält nur das Rollen an
                for i in 1...2 { tippe(b, b.breite * 0.26, 0.535 * b.schirm[1]); warte(2); bild(name + "-weiter\(i)") } // Wdh, dann kg im nächsten Satz
                tippe(b, b.breite * 0.72, 0.535 * b.schirm[1]); warte(2.5); bild(name + "-satz-fertig")
            }
            if s[0] == "komm" || s[0] == "ki" { tippe(b, b.breite * 0.5, 230); warte(2.5); bild(name + "-wieder-zu") }
            datei("video-aus")
            warte(3)
        }
        datei("ende")
    }

    @MainActor
    private func tippe(_ b: Bereit, _ x: Double, _ y: Double) {
        if b.allein { handy.coordinate(withNormalizedOffset: CGVector(dx: x / b.schirm[0], dy: y / b.schirm[1])).tap(); return }
        let w = safari.webViews.firstMatch.frame
        safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: w.minX + x, dy: w.minY + y + (w.minY < 1 ? 62 : 0))).tap() // Safari zeichnet hinter die Statusleiste (iPhone 17: 62 Punkte)
    }

    /// Teilen-Menü von Safari: je nach iOS liegt „Teilen“ in der Leiste oder hinter „…“
    @MainActor
    private func aufHomeBildschirm() -> Bool {
        if !druecke(safari, ["Share"], 3) {
            let mehr = ["MoreMenuButton", "More"]
            _ = druecke(safari, mehr, 5); warte(2)
            if druecke(safari, ["xmark.circle.fill", "Close"], 3) { warte(1); _ = druecke(safari, mehr, 5); warte(2) } // Safari zeigt beim ersten Mal nur einen Tipp
            bild("01-mehr"); aufbau("01-mehr", safari)
            _ = druecke(safari, ["Share", "Share…"], 5)
        }
        warte(3); bild("02-teilen"); aufbau("02-teilen", safari)
        var da = druecke(safari, ["Add to Home Screen"], 4)
        if !da { _ = druecke(safari, ["View More", "More"], 3); warte(2); da = druecke(safari, ["Add to Home Screen"], 3) }
        for _ in 0..<4 where !da { safari.swipeUp(); warte(1); da = druecke(safari, ["Add to Home Screen"], 2) }
        warte(3); bild("03-hinzufuegen"); aufbau("03-hinzufuegen", safari)
        guard da else { return false }
        for _ in 0..<8 { // auf dem langsamen Rechner geht der erste Tipp oft ins Leere
            guard druecke(safari, ["Add"], 6) else { break }
            warte(4)
        }
        warte(4); bild("04-danach")
        let symbol = handy.icons["Kraftbuch"].firstMatch
        XCUIDevice.shared.press(.home); warte(2)
        for _ in 0..<3 where !(symbol.exists && symbol.isHittable) { handy.swipeLeft(); warte(1) }
        bild("05-home"); aufbau("05-home", handy)
        guard symbol.exists else { return false }
        symbol.tap(); warte(8); bild("06-offen")
        return true
    }

    @MainActor
    private func druecke(_ app: XCUIApplication, _ namen: [String], _ sekunden: Double) -> Bool {
        let p = NSPredicate(format: "label IN %@ OR identifier IN %@", namen, namen)
        let e = app.descendants(matching: .any).matching(p)
        guard e.firstMatch.waitForExistence(timeout: sekunden) else { return false }
        for i in 0..<min(e.count, 6) where e.element(boundBy: i).isHittable { e.element(boundBy: i).tap(); return true }
        return false
    }
    private func stand(_ nr: Int, _ s: [String]) {
        let d = try? JSONSerialization.data(withJSONObject: ["nr": nr, "szene": s[0], "bau": s.count > 1 ? s[1] : "neu", "modus": s.count > 2 ? s[2] : ""])
        try? d?.write(to: aus.appendingPathComponent("stand.json"), options: .atomic)
    }
    private func bereit(_ nr: Int) -> Bereit? {
        for _ in 0..<90 {
            if let d = try? Data(contentsOf: aus.appendingPathComponent("bereit.json")), let b = try? JSONDecoder().decode(Bereit.self, from: d), b.nr == nr { return b }
            warte(0.5)
        }
        return nil
    }
    private func datei(_ name: String) { try? Data().write(to: aus.appendingPathComponent(name)) }
    private func warte(_ s: Double) { Thread.sleep(forTimeInterval: s) }
    @MainActor private func bild(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: aus.appendingPathComponent(name + ".png")) }
    @MainActor private func aufbau(_ name: String, _ app: XCUIApplication) { try? app.debugDescription.write(to: aus.appendingPathComponent(name + ".txt"), atomically: true, encoding: .utf8) }
}
