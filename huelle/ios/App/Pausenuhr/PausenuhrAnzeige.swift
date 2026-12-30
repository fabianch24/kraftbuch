import ActivityKit
import SwiftUI
import WidgetKit

@main
struct PausenuhrBuendel: WidgetBundle {
    var body: some Widget { PausenuhrAnzeige() }
}

private let blau = Color(red: 0.42, green: 0.62, blue: 1)
private let nacht = Color(red: 0.035, green: 0.05, blue: 0.1)

/// Sperrbildschirm und Dynamic Island. Uhr und Balken zählt iOS selbst weiter, die App muss dafür nicht laufen.
/// isStale heißt hier: Die Pause ist um, aber die App konnte die Anzeige noch nicht wegräumen. Dann steht „Pause vorbei“ da statt einer toten Uhr.
struct PausenuhrAnzeige: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PausenuhrAngaben.self) { k in
            VStack(spacing: 10) {
                HStack(alignment: .center, spacing: 12) {
                    VStack(alignment: .leading, spacing: 4) {
                        Titel(stand: k.state, um: k.isStale)
                        Naechster(text: k.state.text)
                    }
                    Spacer(minLength: 0)
                    Uhr(stand: k.state, um: k.isStale, groesse: 42).frame(width: 118, alignment: .trailing)
                }
                if !k.isStale { Balken(stand: k.state) }
            }
            .padding(16)
            .foregroundColor(.white)
            .activityBackgroundTint(nacht)
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { k in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "dumbbell.fill").font(.title3).foregroundColor(blau).padding(.leading, 4).padding(.top, 6) // neben der Kamera ist kein Platz für Worte
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Uhr(stand: k.state, um: k.isStale, groesse: 30).frame(width: 90, alignment: .trailing).padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 8) {
                        if k.isStale || k.state.text.isEmpty { Titel(stand: k.state, um: k.isStale, symbol: false) }
                        Naechster(text: k.state.text)
                        if !k.isStale { Balken(stand: k.state) }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 4)
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill").foregroundColor(blau).accessibilityLabel(k.isStale ? k.state.vorbei : k.state.titel)
            } compactTrailing: {
                Uhr(stand: k.state, um: k.isStale, groesse: 15).frame(width: 44, alignment: .trailing)
            } minimal: {
                Uhr(stand: k.state, um: k.isStale, groesse: 12).frame(width: 34)
            }
            .keylineTint(blau)
        }
    }
}

private struct Titel: View {
    let stand: PausenuhrAngaben.ContentState
    let um: Bool
    var symbol = true
    var body: some View {
        HStack(spacing: 6) {
            if symbol { Image(systemName: "dumbbell.fill").accessibilityHidden(true) }
            Text(um ? stand.vorbei : stand.titel)
        }
            .font(.subheadline.weight(.semibold))
            .foregroundColor(blau)
            .lineLimit(1)
    }
}

/// „Als Nächstes:“ zurückhaltend, der Satz selbst kräftig
private struct Naechster: View {
    let text: String
    var body: some View {
        if !text.isEmpty {
            zeile.font(.body).lineLimit(2).minimumScaleFactor(0.8).fixedSize(horizontal: false, vertical: true)
        }
    }
    private var zeile: Text {
        guard let trenner = text.range(of: ": ") else { return Text(text).fontWeight(.semibold) }
        return Text(String(text[..<trenner.upperBound])).foregroundColor(.white.opacity(0.7)) + Text(String(text[trenner.upperBound...])).fontWeight(.semibold)
    }
}

private struct Uhr: View {
    let stand: PausenuhrAngaben.ContentState
    let um: Bool
    let groesse: CGFloat
    var body: some View {
        if um {
            Image(systemName: "checkmark.circle.fill").font(.system(size: groesse)).foregroundColor(blau).accessibilityLabel(stand.vorbei)
        } else {
            Text(timerInterval: stand.beginn...max(stand.beginn, stand.ende), countsDown: true, showsHours: false)
                .font(.system(size: groesse, weight: .bold, design: .rounded))
                .monospacedDigit()
                .multilineTextAlignment(.trailing)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
        }
    }
}

private struct Balken: View {
    let stand: PausenuhrAngaben.ContentState
    var body: some View {
        ProgressView(timerInterval: stand.beginn...max(stand.beginn, stand.ende), countsDown: true, label: { EmptyView() }, currentValueLabel: { EmptyView() })
            .tint(blau)
    }
}
