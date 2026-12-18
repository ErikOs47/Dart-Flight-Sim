# CLAUDE.md – Dart-App (Wurfanalyse „Dart-Labor“ + Checkout)

Übergabe-Dokument für KI-Agenten (Claude Code u. a.) und Entwickler. Für Nutzer ist `README.md` die Doku; dieses Dokument beschreibt, wie der Code aufgebaut ist, was wackelig ist und was als Nächstes ansteht.

## Zweck

Web-App, mit der ein Spieler **vor dem Kauf** Steel-Tip-Darts und Setups (Spitze, Schaft, Flight, Barrel) vergleicht: Flugbahn, Flugruhe, Steckwinkel, Treffhöhe, Trefferbild. Ausgangspunkt ist **sein eigener Wurf** (per Video gemessen) und **sein eigener Dart** (gemessenes Gewicht und Schwerpunkt). Der Nutzer besitzt nur seine eigenen Pfeile; alle anderen Darts kommen aus der Datenbank und werden simuliert.

Seit Dez. 2026 ist daraus eine **Dart-App mit Bereichen** geworden (Tabs, `nav.js`): Checkout-Rechner, Darts vergleichen, Wurf messen, Setup-Tipps. Nutzerwunsch: einfache Sprache, übersichtlich, Expertendetails einklappbar, mobil zuerst.

Ergebnisse sind für den **relativen Vergleich** gedacht, nicht als genaue Vorhersage. Das muss in UI-Texten und Antworten ehrlich bleiben.

## Zusammenarbeit mit dem Nutzer

- Antworten auf **Deutsch**, ohne Einleitungsfloskeln, direkt zum Punkt.
- **Quellen** nennen und erklären, wie ein Ergebnis zustande kommt. Wenn der Nutzer falsch liegt: sagen und mit Fakten belegen.
- Modellgrenzen offen ansprechen (siehe „Bekannte Schwachstellen“), Zahlen aus dem Modell als Modellzahlen kennzeichnen.
- Pull Requests nur auf Wunsch; der Nutzer lässt sie meist direkt mergen („Mach den PR und merge“). Keine Modellnamen in Commits, PRs oder Code.

## Starten, testen, veröffentlichen

```bash
python3 -m http.server 8000      # dann http://localhost:8000 (fetch braucht HTTP, file:// lädt nur 2 Beispiel-Darts)
node test/run.js                 # Rechentests ohne Browser (Physik, Messung, Rückrechnung, Streuung)
```

- Kein Build, keine Abhängigkeiten, kein `package.json`.
- Veröffentlicht über **GitHub Pages** aus `main` (Ordner `/`, `.nojekyll` vorhanden).
- **Cache-Busting:** Nach jeder Änderung an Code oder Daten `DATA_V` in `app.js` **und** alle `?v=` in `index.html` auf denselben neuen Wert erhöhen (aktuell `17`). Sonst zeigt v. a. Safari die alte Version.
- Browser-Tests: Chromium und Playwright sind in Cloud-Sessions vorinstalliert (`require('playwright')`, ggf. `NODE_PATH=$(npm root -g)`). Bisher liegen keine E2E-Tests im Repo (siehe To-dos); geprüft wurde mit Wegwerf-Skripten: Seite laden, Regler per `el.value=…; el.dispatchEvent(new Event('input'))` setzen, Texte/Screenshots prüfen, `pageerror`/Konsole auf Fehler prüfen, Desktop (1200 px) **und** Handy (390 px).

## Architektur

Reines HTML/CSS/JS. Skripte werden in dieser Reihenfolge geladen (`index.html`), jedes ist eine IIFE mit `'use strict'`:

| Datei | Rolle | Globals | DOM |
|---|---|---|---|
| `physics.js` | Physikmodell | `window.DartPhys` (bzw. `module.exports`) | nein, läuft in Node |
| `measure.js` | Auswertung der Video-Marken, Bildverfolgung | `window.DartMeasure` | nein, läuft in Node |
| `app.js` | Dart-Auswahl, Regler, Berechnung, alle Zeichnungen, Zustand | `window.DartLab` | ja |
| `video.js` | Oberfläche der Video-Messung | – (nutzt `DartMeasure`, `DartLab`) | ja |
| `photo.js` | Steckwinkel per Foto messen, Geschwindigkeit schätzen | – (nutzt `DartLab`) | ja |
| `advisor.js` | Setup-Berater (Wirkungstabelle, Zielsuche) | – (nutzt `DartLab`) | ja |
| `checkout.js` | Checkout-Wege, Standard-Tabelle, Treffermodell | `window.DartCheckout` (bzw. `module.exports`) | nein, läuft in Node |
| `checkout-ui.js` | Oberfläche Checkout | – | ja |
| `drill.js` | Checkout-Karteikarten: `variants()` (übliche Wege) und Karteikasten (Leitner) | `window.DartDrill` (bzw. `module.exports`) | nein, läuft in Node |
| `drill-ui.js` | Oberfläche der Karteikarten (Umschalter im Checkout-Bereich) | – | ja |
| `nav.js` | Bereiche umschalten (`.page[data-page]`, `#hash`), löst `resize` und `dartapp:page` aus | – | ja |
| `style.css` | Layout, Hell/Dunkel (CSS-Variablen `--ca`, `--cb` …) | | |
| `data/brands.json`, `data/brands/<marke>.json` | Dart-Datenbank (357 Darts, 10 Marken) | | |
| `test/run.js` | Rechentests (Node, `assert`) | | |

### Seitenaufbau (Bereiche in `index.html`)

Vier `.page`-Container, immer nur einer sichtbar: `checkout`, `vergleich` (Darts wählen + Ergebnis/Regler), `messen` (Video, Foto), `tipps` (Berater, Kennwerte). Canvas in versteckten Bereichen haben Breite 0: `nav.js` feuert beim Umschalten `resize`, damit neu gezeichnet wird. Der Berater rechnet nur, wenn sein Bereich sichtbar ist (`shown()` in `advisor.js`). Ältere Abschnittsbeschreibung:

1. **Darts wählen:** Plätze A/B; die Dart-Suche (Marken, Suchfeld, Liste) ist eingeklappt und öffnet sich beim Antippen von A oder B. Darunter „★ Mein Dart“ (gemessene Werte eintragen).
2. **Eigenen Wurf per Video messen** (`video.js`).
3. **Steckwinkel per Foto messen** (`photo.js`): je Pfeil Spitze, Barrel-Front, Flight-Ende; optionale Senkrechte gegen Schräglage und Maßstab (Ring auf dem Board) für die Einstecktiefe. Schätzt Wurfgeschwindigkeit (aus Winkel) und kalibriert den Eindringwiderstand (aus Tiefe).
4. **Vergleichen und einstellen:** Grafiken (Endlage mit Treffhöhen-Skala, Flugbahn, Trefferbild, Anstellwinkel im Flug), Kennwerte, Regler für Wurf (beide Darts) und Dart-Setup (A/B), Wurfstreuung Standard/„Mein Wurf“.
5. **Setup-Berater** (`advisor.js`).
6. **Alle Kennwerte und Bewertung** (Tabelle).

### Datenfluss

- `setups[0|1]` (in `app.js`): Setup je Platz in **mm / g / % Barrel-Länge**: `wt, bar, dia, cg, tip, shaft, shape ('n2'|'n6'), size, grip`, dazu `dartId, name, mod, mine`.
- `build(setup)` → Physik-Parameter `p` (Wurfwerte aus den Reglern, Winkel in rad).
- `recompute()` bündelt Neuberechnungen per `requestAnimationFrame` → `calcAll()` → `labels()` → `redraw()` → `saveState()` → `notify()` (Abonnenten über `DartLab.onChange`).
- **Gleicher Wurf:** `calcAll()` sucht den Abwurfwinkel für den Ziel-Dart (`ref`, Umschalter „Wurf zielt mit“) per `solveAng`; **beide** Darts fliegen mit diesem Winkel. Die Treffhöhe des anderen Darts ist die Abweichung vom Bull.
- `out[i]`: Ergebnisse je Platz (`steck` = im Board, `steck0` = beim Auftreffen, `held`, `dy, amax, r90, depth, T, per, wtot, sc, res, g, p` …).

### `window.DartLab` (Schnittstelle von `app.js`)

`activeDart()`, `onChange(f)`, `applyThrow(t, meas)`, `clearMeas()`, `setThrowProfile(t, sd, n)`, `setup(i)`, `label(i)`, `darts()`, `fromDart(d, keep)`, `sigName()`, `aimAngle(s)`, `metrics(s, ang, full, dt)`, `setSetup(i, s)`, `speedForSteck(s, winkel)`, `setThrowValue(id, wert)`, `boardF()`, `boardFIsDefault()`, `setBoardF(F|null)`, `impactEnergy(s)`. Neue Module sollen über diese Schnittstelle arbeiten, nicht über interne Variablen von `app.js`.

### Zustand im Browser (`localStorage`, alle Zugriffe in `try/catch`)

| Schlüssel | Inhalt |
|---|---|
| `dartlabor.state.v1` | Setups A/B, aktiver Platz, Ziel-Dart, Wurf-Regler, Messpunkte, Streuungs-Modus und -Werte |
| `dartlabor.custom.v1` | eigene gespeicherte Darts (Marke „Eigene“) |
| `dartlabor.mine.v1` | „Mein Dart“ (Gesamtmasse, Schwerpunkt ab Spitze, Längen, Flight) |
| `dartlabor.throws.v1` | gemerkte Video-Würfe |
| `dartapp.tab.v1` | zuletzt geöffneter Bereich |
| `dartapp.checkout.v1` | Checkout: Rest, Darts in der Hand, Lieblingsdoppel, Treffsicherheit |
| `dartapp.drill.v1` | Karteikarten: Zahlenbereich, Fach je Zahl (`box`), Anzahl Antworten (`seen`), Fehlversuche (`miss`), Tagesprotokoll (`log`: `JJJJ-MM-TT` → `[Karten, gewusst]`, 120 Tage), letzte Karte |
| `dartapp.comode.v1` | Checkout-Bereich: `calc` (Rechner) oder `drill` (Karteikarten) |
| `dartlabor.photo.v1` | zuletzt per Foto gemessene Steckwinkel und Einstecktiefen (kein Bild) |

Bei inkompatiblen Formatänderungen den Schlüssel hochzählen (`.v2`), nicht still alte Daten falsch lesen. Geladene Werte immer validieren (`isFinite`, erlaubte `shape`).

### Datenbankformat

`data/brands.json`: `{brands:[{id, brand, file, count, models}]}`. Je Marke `{brand, darts:[{id, model, name, short, bw, len, dia, shape, bal, cg, url, note?}]}`. `cg` ist **geschätzt** aus der Händlerangabe `bal` (vorn 40 %, Mitte 50 %, hinten 58 %). Neue Marke: Datei anlegen, in `brands.json` eintragen, `count`/`models` pflegen, README-Zahlen anpassen.

## Physikmodell (`physics.js`) in Kürze

- 3D-Starrkörper, explizite Integration (Δt 0,5 ms; Streuwürfe und Suche 1 ms). Koordinaten: **x zum Board, y nach oben, z seitlich**; Start im Schwerpunkt bei `(0, h, 0)`.
- **Abbruch, wenn die Spitze** die Board-Ebene `x = p.xb` erreicht; Treffpunkt und Treffhöhe beziehen sich auf die Spitze.
- Massen: Spitze 1,5 g je 25 mm, Schaft 0,02 g/mm, Flight 0,75 g (No.2) / 0,55 g (No.6), Barrel als Punktmasse bei `cg`.
- Flight: Polygon-Umriss, Auftriebsanstieg nach Helmbold, Rumpf-Interferenz, Druckpunkt per Streifentheorie, Plattenwiderstand. Rumpf: Querkraft, Stirnwiderstand, laminare Hautreibung. Nick-/Rolldämpfung, Nachlauf-Abschwächung des Flights.
- Griff: zusätzliche Nickrate `GK · (Schwerpunkt − Griff) · v/7` mit `GK = 0,25 rad/s pro mm` (**Annahme**).
- Drall fest 5 U/s, Luftdichte 1,204 kg/m³. Eindringwiderstand `F_RES = 35 N` (Tiefe aus Nutzerfoto + Geschwindigkeit aus Nutzervideos mit Zollstock-Maßstab; zwischenzeitlich fälschlich 23 N und 60 N), pro Wurf über `p.fres` überschreibbar; `app.js` setzt `p.fres = boardF || F_RES` (`boardF` = Foto-Kalibrierung, gespeichert im Zustand).
- `impact(p, r, g, Q)`: Einschlag in der Seitenebene. Spitze seitlich festgehalten, dringt mit `F_RES` ein; Dart dreht um die Spitze (Startdrehrate aus Drehimpuls um die Spitze, nutzt `r.vx, r.vy, r.wz` aus `sim3`), Board-Haltemoment `Q_HOLD · e²` (Annahme 1000 N/m²), Schwerkraft. Liefert `steck` (im Board), `held`, `e`. Ergebnis im Modell: fest steckende Darts kippen nur 0–2° nach.
- `p.kfl`: Kalibrierfaktor auf die wirksame Flight-Fläche in `sim3` (Regler „Flight-Wirkung“, id `kf`, in `THROW`). Aus 6 Nutzervideos ≈ 0,8 (1 kaum schlechter), Standard 1 (siehe README „Kalibrierung mit Zeitlupenvideos“).
- `build(s, ov)`: `ov` überschreibt einzelne Wurfwerte (z. B. `{v}` für die Geschwindigkeitsschätzung).
- `scatter(p, k, sig)`: 24 Würfe mit fester Zufallsfolge (für alle Darts gleich); `sig` = eigene Streuung in SI, sonst Standard `SIG · K_SCATTER`.
- `fromMeasured(m)`: rechnet aus gemessener Gesamtmasse und Gesamtschwerpunkt Barrel-Gewicht und Barrel-Schwerpunkt so zurück, dass das Modell die Messwerte exakt trifft.
- Einheiten: `physics.js` intern SI und rad; Setups in mm/g/%; UI in °, °/s, mm.

Plausibilitätscheck gegen James & Potts 2018 (Sports Engineering 21, 347–358, doi:10.1007/s12283-018-0279-9): Pendel-Wellenlänge Modell 2,17 m vs. gemessen 2,16 m, Dämpfung 0,13 vs. 0,11 (22 g, 6 m/s, No.2; deren genauer Dart ist unbekannt).

## Video-Messung (`measure.js`, `video.js`)

- Marken: Spitze + Flight-Ende je Bild. Schwerpunkt je Bild aus der Schwerpunktlage des **aktiven** Darts.
- `fitThrow`: x(t) linear, y(t) mit bekannter Fallbeschleunigung, über die ersten 120 ms → v, Abwurfwinkel. Dartwinkel: Parabel (ab 6 Bildern) über die ersten 50 ms → Dartwinkel, Nickrate; Anstellwinkel = Dartwinkel − Abwurfwinkel. Maßstab aus Dartlänge oder Referenzstrecke; Höhe/Abstand aus Höhenpunkt (Bull).
- `trackStep`: Doppel-Differenzbild, gewichtete Hauptachse in einem Rechteck längs der vorhergesagten Achse; Spitze = Flight-Ende + bekannte Länge; Abbruch bei unplausibler Länge/Drehung.
- Der Nickraten-Regler enthält **ohne** Griff-Anteil: übernommen wird `gemessen − gripRate(aktiver Dart)`.
- Getestet nur mit **synthetischem** Video (aus der Simulation gerendert, 240 fps).

## Coding-Konventionen

- **Keine Abhängigkeiten, kein Build, kein Framework.** Externe Ressourcen nur Google Fonts.
- `physics.js` und `measure.js` bleiben **DOM-frei** und in Node testbar. Neue Rechenlogik dorthin, mit Test in `test/run.js`.
- Zwei Code-Stile existieren: `physics.js`/`app.js` sehr dicht (kurze Namen, wenig Leerzeichen), `measure.js`/`video.js`/`advisor.js` lesbar mit 2 Leerzeichen. Beim Ändern den Stil der jeweiligen Datei beibehalten; neue Dateien im lesbaren Stil.
- Kommentare und UI-Texte auf **Deutsch**. Zahlen über `fmt(x, Nachkommastellen)` (de-DE) bzw. `sgn()` für Vorzeichen (± / + / −). Einheiten mit Leerzeichen („6,2 m/s“, „12 mm“), Grad ohne („7,2°“).
- Annahmen im Code kommentieren und im README unter „Annahmen (unsicher)“ eintragen.
- Canvas: `fit(canvas, höhe)` für devicePixelRatio; Farben aus `pal()` (Hell/Dunkel, Werte aus dem Designsystem); A = `--ca` (Stahl, durchgezogen), B = `--cb` (Messing, gestrichelt); aktiver Dart kräftig, der andere als Ghost.
- Layout muss bei 390 px Breite ohne horizontales Scrollen funktionieren (breite Tabellen in `.scx` scrollbar).
- Neue Wurf-Regler: in `THROW` eintragen (Speichern/Laden) und in `build()` verwenden. Neue Setup-Felder: `fromDart`, `syncUI`, `labels`, `map`, Validierung in `loadState`.
- Rechenintensives in `advisor.js` in Häppchen mit `await tick()` aufteilen, damit die Seite bedienbar bleibt.
- Nach Änderungen: `node test/run.js`, Browser-Check Desktop + Handy, `DATA_V`/`?v=` erhöhen, README aktualisieren.

## Designsystem „Sisal & Kreide“ (`style.css`, Dez. 2026)

Nutzerwunsch: eigenständiges, hochwertiges Design statt KI-Template; keine generischen Dashboards, keine überall gleichen Cards, keine Verläufe, Glaseffekte oder violetten Farben, keine willkürlichen Rundungen und Schatten; mobil zuerst; Trainingsfortschritt nach dem Vorbild der Apple-Health-App.

- **Farben (Tokens in `:root`, Dunkelmodus gespiegelt):** `--paper` Sisal-Beige (Grund), `--sheet` erhabene Flächen, `--sunk` vertiefte Flächen (Segment-Spur), `--ink` Board-Schwarz (Text und Hauptschaltflächen), `--muted`, `--line`/`--hair` (Haarlinien). Rot `--red` nur für Triple, Bull, Standard-Weg-Etikett, „nicht gewusst“; Grün `--green` nur für Doppel und „gewusst/sicher“; Bernstein `--amber` für „zum Üben“ und Hinweise. Dart A `--ca` Stahl, Dart B `--cb` Messing. Keine weiteren Akzentfarben einführen.
- **Typografie:** Zahlen in `--f-num` (Barlow Condensed 600/700, Tabellenziffern), Überschriften `--f-head` (Barlow Semi Condensed 600), Text `--f-body` (Barlow). Seitentitel `.pt` 34/44 px, Abschnittsetikett `.sl` 12 px Versalien mit Sperrung (wie Health-Kategorien), Text 15 px.
- **Radien:** nur `--r1` 6 px (Bedienelemente, Plaketten) und `--r2` 14 px (echte Objekte: Anzeigetafel, Ergebnisblatt, Karteikarte, Health-Kacheln, Reglergruppen). Rund nur Regler-Knopf und Punkte.
- **Tiefe:** keine Deko-Schatten. Gliederung über Weißraum (`--s1`…`--s7`), Haarlinien, schwarze Oberlinie über Listen/Tabellen. Einzige Schatten: Karteikarte (physisches Objekt), Bull-Ring in der Plakette.
- **Wiedererkennbare Elemente:** Anzeigetafel `.board` (Rest-Eingabe, dunkel), Feld-Plaketten `.f` (T rot, D grün, S Umriss, Bull rot mit Ring, 25 grüner Umriss), nummerierte Wegeliste `.routes`, Karteikarte `.drcard` (roter Kopfstrich, blaue Linien), Tab-Leiste mit rotem Strich über dem aktiven Bereich (Handy oben, Desktop unten).
- **Muster je Bereich:** Checkout = Anzeigetafel + Ergebnisblatt + Liste; Karteikarten = Lernkarte + Health-Fortschritt (Kacheln mit Kategoriefarbe und Symbol, große Zahl mit kleiner Einheit, 7-Tage-Balken gestapelt gewusst/nicht gewusst mit Durchschnittslinie, Highlight-Satz, Wackelkandidaten); Vergleichen = Auswahl-Kacheln mit Farbkante, Kurzfassung als Satzliste, Regler als gruppierte Einstellungsliste; Messen = Einstiegszeilen mit Symbol und Pfeil; Tipps = Tabelle mit Haarlinien.
- **Neue Elemente:** zuerst vorhandene Tokens und Muster nutzen; keine neue Card-Variante, wenn eine Liste mit Haarlinien reicht. Bildschirmfotos am Handy (390 px) hell und dunkel prüfen.

## Bekannte Schwachstellen

Nach Einfluss auf die Aussagekraft sortiert:

1. **Schwerpunkt der Datenbank-Darts geschätzt** (aus „vorn/Mitte/hinten“). Schwerpunkt und Massenverteilung bestimmen Pendeln und Steckwinkel stark. Für den eigenen Dart gelöst durch „Mein Dart“, für Fremd-Darts nicht.
2. **Einschlag-Modell vereinfacht** (Schritt 3, umgesetzt): 2D, Board-Haltemoment `Q_HOLD` grob geschätzt, kein Abprallen, keine Verformung des Boards. Ergebnis „kippt kaum nach“ hängt daran, dass das Board fest hält; mit einem Foto allein lässt sich `Q_HOLD` nicht von der Wurfgeschwindigkeit trennen (dafür Video + Foto desselben Wurfs).
3. **Griff-Nickimpuls `GK` ist erfunden** (nur Größenordnung an J&P angepasst). Gerade die Nickrate verursacht die größten Unterschiede zwischen Setups. Mit nur einem eigenen Dart lässt sich Hand- und Dart-Anteil nicht trennen.
4. **Flight-Aerodynamik**: Gegen 6 Nutzervideos passt das Modell im Rahmen der Messgenauigkeit (bester Faktor 0,8, mit 1 Abweichung 1,5° statt 1,4°); der vorhergesagte Steckwinkel liegt aber eher 5–10° unter dem Foto. Pendeltest gegen James & Potts passte mit 1. Der Flight hat im Modell den größten Effekt – als „großer Effekt“ lesen, nicht als exakte Zahl.
5. **Streuung:** Standardwerte sind Annahmen; „Mein Wurf“ behandelt die Parameter als unabhängig (echte Korrelationen fehlen → Trefferbild eher zu breit); seitliche Streuung immer Annahme. R90 hängt fast nur am Wurf, kaum am Setup.
6. **Video-Messung nicht mit echten Videos erprobt** (Bewegungsunschärfe, Kompression, Perspektive, Weitwinkel). Nur Seitenansicht: kein Gieren. Bei 30 fps sind Nickrate und Anstellwinkel nicht messbar.
7. **Gleicher Wurf** heißt gleiche Geschwindigkeit; dass man schwerere Darts in der Praxis etwas langsamer wirft, fehlt.
8. Kleinteil-Massen (Spitze, Schaft, Flight) geschätzt; Drall fest; nur zwei Flight-Formen; nur Steel-Tip.

## Checkout (`checkout.js`)

- `routes(s, k, skill)`: alle Wege (≤ k Darts, letzter Dart Doppel/Bull), Standard-Weg (falls mit k Darts möglich) zuerst, Rest nach Modellchance; `planB`, `setupShot`, `standard`, `bogeys`.
- Modellchance: Dynamische Programmierung `V[k][s]` über alle 62 Zielfelder mit einfachem Streumodell (`SKILL`, `outcomes`) – **Annahme**, nur zum Sortieren. Standard-Weg aus Tabelle (Quelle im Code/README).

## Checkout-Karteikarten (`drill.js`, `drill-ui.js`)

- Im Checkout-Bereich Umschalter Rechner | Karteikarten (`#coMode`, `#coCalc` / `#coDrill`). Die Grid-Regeln für breite Bildschirme gelten für `#coCalc`, nicht mehr für `#p-checkout`.
- `variants(s, skill, want)`: Weg 1 = Standard-Weg aus `checkout.js`; weitere Wege (max. 3 gesamt) nach Regeln, **nicht aus einer Tabelle** (Quellen-Hosts uni-muenster.de und dartbase.com sind in Cloud-Sessions gesperrt): höchstens so viele Darts wie der Standard-Weg, Aufbau T20–T17 (3 Darts: auch T16/T15; 2 Darts: jedes Treble/Single), gängiges Doppel am Ende (`DBL`), kein Doppel/Bull als Aufbau, zuerst andere Doppel, Reihenfolge nach Modellchance. Regeln stehen im Kopf von `drill.js` und im README.
- Karteikasten: Fächer 0 (neu) bis 5; `answer()` schiebt ein Fach weiter oder zurück auf 1, `pick()` zieht gewichtet (`WEIGHT`), nie dieselbe Karte direkt nacheinander; `stats()` zählt neu / zum Üben (Fach 1–2) / sicher (3–5). `Math.random` ist für Tests austauschbar.
- Die Prozentwerte nutzen die im Rechner gewählte Treffsicherheit (`dartapp.checkout.v1`).
- Auf dem Handy ist die Bewertungsleiste (`.drbtns`) per `position:sticky` über der Tab-Leiste angeheftet, weil Karten mit 3 Varianten höher als der Bildschirm sind.

## Offene To-dos

Mit dem Nutzer abgesprochene Reihenfolge (Schritt 1–3 sind erledigt):

- [x] Schritt 1: „Mein Dart“ (gemessene Werte) und „Mein Wurf“ (eigene Streuung)
- [x] Schritt 2: Setup-Berater (Wirkungstabelle, Zielsuche)
- [x] Schritt 3: Einschlag-Modell (Steckwinkel im Board, Abkippen) und Steckwinkel per Foto. Erstes Nutzerfoto (3 Pfeile, Winkel 24–29°, Mittel 25,7° ± 2,7° nach Schräglagen-Ausgleich 1,2°) Einstecktiefe aus dem Foto (Maßstab Triple-Ring, Spitzen 26 mm sichtbar) 11–17 mm, Mittel ≈ 14 mm. Die Geschwindigkeitsschätzung aus dem Foto (5,3 m/s) war zu niedrig, weil sie Pendeln ignoriert; die Videos zeigen 6,35 m/s. Dart des Nutzers: 23 g Barrel, ≈ 25 g gesamt; Schwerpunkt und Gesamtlänge noch nicht gemessen.
- [~] **Schritt 4: Kalibrierung** – offline mit 6 Nutzervideos erledigt (Maßstab Zollstock 1 m auf dem Tisch; 6,35 m/s; Flight-Faktor ≈ 0,8; Eindringwiderstand 35 N; Ergebnisse im README). Lehre: Dartlänge im Differenzbild ist als Maßstab unbrauchbar (Spitze fehlt). Offen: automatische Kalibrierung in der App (Dartwinkel-Verlauf → Faktor per Ausgleichsrechnung, Restfehler anzeigen); Schwerpunkt und Längen des Nutzer-Darts messen lassen; Nutzer steht an der Oche bei 2,37 m, lässt ≈ 1,4–1,5 m vor dem Board los (Regler „Abstand“ entsprechend); Zollstock lag einige cm hinter der Flugbahn → Geschwindigkeit eher 6,0–6,3 m/s.
- [ ] Video-Messung in der App: Bildrate bei Zeitlupen-Exporten aus der Schwerkraft schätzen (Dateien laufen mit 30 Bildern/s, Aufnahme 240); Achsenwinkel automatisch je Bild.
- [ ] Video-Messung mit echten Handyvideos testen und Tracker nachschärfen.
- [ ] Kennwert **Fehlertoleranz** (mm Abweichung pro typischem Wurffehler, z. B. pro 0,1 m/s und pro 100 °/s) als Alternative zu R90.
- [ ] Ergebnisse als Bandbreite statt Einzelwert (Unsicherheit von `GK`, Schwerpunkt).
- [ ] Bauteil-Datenbank für Schäfte, Flights, Spitzen (Länge, Masse); weitere Flight-Formen (Kite, Pear, Vortex …).
- [ ] Dartsmind: keine öffentliche API/kein dokumentierter Export gefunden (Stand Nov. 2026). Falls der Nutzer eine Exportdatei liefert → Import der Trefferpositionen als echtes Trefferbild (inkl. seitlicher Streuung).
- [ ] Playwright-Smoke-Test ins Repo (`test/e2e.js`), inkl. synthetischem Wurfvideo.
- [x] Checkout-Karteikarten (Dez. 2026): zufällige Reste, 1–3 übliche Wege, Karteikasten.
- [ ] Karteikarten: Alternativ-Wege aus einer echten Checkout-Tabelle statt aus Regeln (Nutzer liefert Tabelle oder gibt die Quell-Hosts frei); Eintippen der Antwort statt Aufdecken; Wege für Reste 2–40 ausbauen.
- [ ] Weitere Module (Vorschlag): Scorer 501 mit Checkout-Hinweis, Trainingsspiele, Doppel-Statistik.
- [ ] Optional: Ablenkung durch bereits steckende Darts (Gruppieren), Soft-Tip.
