import ActivityKit
import Foundation

/// Was die Pausenuhr auf dem Sperrbildschirm zeigt. Gehört zu beiden Zielen: Die App füllt es (App/Pausenuhr.swift), die Anzeige zeichnet es.
struct PausenuhrAngaben: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var beginn: Date
        var ende: Date
        var titel: String // „Pause läuft“
        var text: String // „Als Nächstes: Bankdrücken · 60 kg × 8“, leer nach dem letzten Satz
        var vorbei: String // „Pause vorbei“
    }

    var pause: Double // Beginn der Pause in Millisekunden, bleibt bei „+15“ gleich
}
