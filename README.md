# Filamentlager

Ein kleiner, lokaler Prototyp zur Verwaltung von 3D-Druck-Filamentrollen.

## Starten

Öffne `index.html` per Doppelklick in einem aktuellen Browser. Es ist keine Installation nötig.

## PWA-Vorbereitung

Die App enthält Manifest, App-Symbole und einen Service Worker als Grundlage für eine installierbare Web-App. Dafür muss sie über HTTPS oder lokal über `localhost` bereitgestellt werden; ein direktes Öffnen der HTML-Datei (`file://`) reicht nicht. Eine gemeinsame Datenbasis für PC und iPhone ist noch nicht eingerichtet: Der aktuelle Browser-Speicher bleibt je Gerät und Browser getrennt. Vor einem Wechsel in die gehostete Version die Daten im Zielbrowser importieren.
## Funktionen

- Die Einkaufsliste unter **Materiallager → Einkaufsliste** schlägt Filament und Resin am oder unter dem Mindestbestand vor. Beim Ergänzen lassen sich neue Materialien nach Hersteller, Produktlinie, Farbe und Packungsgröße auswählen, vorhandene Lagerposten durchsuchen oder freie Einträge anlegen. Packungsanzahl und Bestellstatus lassen sich ändern. „Gekauftes Gebinde eintragen“ öffnet die Erfassung einer weiteren Rolle oder Flasche.
- Die Einkaufskarten zeigen passende, verfügbare 1-kg-Herstellerangebote von ELEGOO, SUNLU und Eryone direkt an. Preis, Produktlink und Prüfdatum stammen aus einem öffentlichen Katalog. Versand kann zusätzlich anfallen. Bei ELEGOO wird PLA mit RFID bei Bedarf ausdrücklich als Alternative angezeigt.
- GitHub Actions aktualisiert den öffentlichen Preiskatalog täglich. Der Workflow überträgt keine Lagerdaten. Die App lädt den Katalog beim Öffnen und verwendet offline den mitgelieferten Stand. Wenn eine Quelle ausfällt, bleibt ihr letzter Stand mit Prüfdatum erhalten. Nach 72 Stunden wird er als zuletzt bekannt gekennzeichnet.
- **Preise vergleichen** öffnet Suchlinks zu Amazon, eBay und verfügbaren Herstellerseiten. Angebote lassen sich mit Versand und Gesamtmenge speichern. Die App zeigt den günstigsten eingetragenen Grundpreis pro Einheit in der Einkaufskarte an. Automatische Amazon- und eBay-Preise benötigen gesonderte freigegebene Schnittstellenzugänge und sind derzeit nicht enthalten. Andere Hersteller, nicht eindeutig zuordenbare Farben und andere Gebindegrößen erhalten keinen automatisch zugeordneten Preis.
- Unter **Statistik → Auswertung je Drucker** erscheinen Betriebszeit, erfasste Druckzeit, Fehldruckquote, Stromverbrauch und Kosten. Mehrfarbdrucke zählen einmal. Fehlende Angaben werden gekennzeichnet.
- Für das Materiallager gibt es eine kompakte Liste und eine Kartenansicht. Druckerprofile und Wartung sowie geplante, erfasste und projektbezogene Drucke haben eigene Unterbereiche mit Suche. Im Verlauf werden mehrere Materialien eines Drucks zusammen angezeigt.
- Die Statistik bietet die Ansichten **Übersicht**, **Material** und **Drucker**. Ein Zeitraumfilter gilt für alle Ansichten. Verbrauch in Gramm und Millilitern wird getrennt dargestellt. Einzelne Lagerposten und Drucker lassen sich aufklappen. Die gesamte Betriebszeit bleibt unabhängig vom gewählten Zeitraum sichtbar.

- Rollen anlegen, bearbeiten und entfernen
- Resin-Flaschen oder Kanister separat von Filament erfassen, einschließlich Hersteller, Resinart, Farbe, Kaufpreis, Voll- und Restmenge in g oder ml, Dichte, Kaufdatum und Lagerort
- Resin-Druckverbrauch manuell in g oder ml verbuchen; wenn eine Dichte eingetragen ist, rechnet die App die Menge in die Lagereinheit um und berechnet die anteiligen Kosten
- Lagerorte für Filamentrollen und Resin-Gebinde speichern und in der Übersicht anzeigen
- Mindestbestände getrennt für Filament in g sowie Resin in g und ml einstellen
- Im Dashboard nach 30 Tagen ohne Sicherung oder vor dem ersten Sicherungsexport an eine neue Datensicherung erinnern
- Kaufdatum, Anbruchdatum und Filamentdichte pro Rolle speichern; das Kaufdatum wird in Filamentkarten nicht angezeigt
- Hauptnavigation mit Dashboard, Filamentlager, Drucker, Druckaufträgen, Statistik und Einstellungen/Schnittstellen; das Trocknungsprotokoll liegt als Unterreiter im Filamentlager
- Trocknungsvorgänge mit Rolle, Datum, Verfahren, Gerät/Modell, Temperatur, Dauer und Notizen speichern und bearbeiten; offizielle Richtwerte werden nach Hersteller und Material angezeigt, mit Quelle im Protokoll gespeichert und später neben den tatsächlichen Werten angezeigt
- Pro Filamentkarte die Silica-Gel-Prüffrist anhand des letzten Trocknungsdatums anzeigen; das Trocknungsdatum je Rolle zurücksetzen und das Intervall global einstellen
- Vorhandene Drucker mit Hersteller, Modell, Technologie, Düsengröße, Bauraum und Notizen verwalten; ELEGOO Centauri Carbon 2 ist als bekannter Drucker vorausgefüllt
- Bei der Druckerauswahl gängige Hersteller für den Heimgebrauch vorschlagen (unter anderem ELEGOO, Anycubic, Bambu Lab, Creality, Prusa, Flashforge, Sovol, QIDI und Snapmaker); andere Hersteller können weiterhin manuell eingegeben werden. Für gefundene Marken lassen sich Modelle sowie verfügbare Technologie-, Bauraum-, Düsen- und Temperaturdaten aus dem öffentlichen 3Techs-Katalog laden und bearbeiten.
- Druckaufträge mit Name, Datum, Filamentrolle oder Resin-Gebinde und Materialverbrauch erfassen; der Verbrauch wird mit Kosten vom passenden Bestand abgezogen
- Erfolgreiche und fehlgeschlagene Drucke kennzeichnen; Fehldrucke werden ebenfalls vom Bestand abgezogen und in einer eigenen Statistik mit Material- und Maschinenkosten ausgewiesen
- Maschinenkosten je Drucker mit einem eigenen Stundensatz hinterlegen; pro Auftrag Drucker und Dauer auswählen, damit Maschinenkosten automatisch zu den Materialkosten addiert und im Verlauf sowie in der Statistik angezeigt werden
- ELEGOO-Slicer-G-Code nach einem beendeten Druck einlesen; erkannte Filamentmengen je Filamentplatz einer Rolle zuordnen und gemeinsam als Druckauftrag verbuchen
- Druckkosten je Auftrag aus Kaufpreis ÷ Nenngewicht × verbrauchte Menge berechnen und im Verlauf speichern; optional kommen Maschinenkosten aus Druckdauer × Drucker-Stundensatz dazu
- Statistik mit Gesamtverbrauch, Druckkosten und Aufschlüsselung nach Filamentart anzeigen
- Aufschlüsselung nach Filamentart direkt in den Übersichtskarten: links Rollenanzahl, in der Mitte summierter Restbestand in Gramm
- Verbrauch laut Druckverlauf als Gesamtmenge und aufgeschlüsselt nach Filamentart in der Übersicht
- Druckverlauf ansehen und einzelne Verbrauchsbuchungen rückgängig machen
- Einzelne oder ausgewählte Verlaufseinträge löschen oder den gesamten Verlauf leeren
- Hersteller, Filamentart, Farbe, Gewicht der leeren Spule, aktuelles Gesamtgewicht und Preis erfassen
- Shore-A-Härte für TPU erfassen, bearbeiten und in Rollen-, Auftrags- und Trocknungsansichten anzeigen
- Produktlinien je Hersteller auswählen, zum Beispiel ELEGOO PLA Pro oder SUNLU PLA+ 2.0; weitere Hersteller werden nach dem ersten Eintrag für spätere Rollen gespeichert
- Spulenbauart auswählen; bestätigte ELEGOO-Herstellerwerte werden eingesetzt, eigene Werte für andere Hersteller/Bauarten werden für spätere Rollen gemerkt
- Rollen ab einschließlich 150 g Restbestand farblich markieren
- Rollen in Spalten nach Filamentart gliedern
- Filamentarten kompakt einklappen; Rollenanzahl und Gesamtgewicht je Gruppe bleiben sichtbar, einzelne oder alle Gruppen lassen sich aufklappen
- Bei bekannten offiziellen SUNLU- und eSUN-Farbnamen den jeweiligen HEX-Farbwert aus der hinterlegten Herstellerpalette für die Vorschau einsetzen
- Farbvorschau in der Rollenliste und im Formular vergrößert anzeigen
- Das eingegebene verbleibende Filamentgewicht direkt anzeigen; das Leergewicht der Spule wird nicht davon abgezogen
- Die Farbvorschau beim Tippen eines erkannten Farbnamen automatisch anpassen (zusätzliche freie Farbnamen können rechts manuell gewählt werden)
- Rollen suchen und nach fast leeren Rollen filtern (150 g oder weniger)
- Daten lokal im Browser speichern
- Sicherungen als JSON exportieren und wieder importieren

Die Sicherung enthält Filamentrollen und Resin-Gebinde, Druckverlauf, geplante Drucke, Projekte, Einkaufsliste, eingetragene Preisangebote, Trocknungsprotokolle, Druckerliste, gespeicherte Hersteller und Einstellungen.

Für den G-Code-Import wählst du im Fenster „Druckauftrag“ die gespeicherte `.gcode`-Datei aus ELEGOO Slicer. Der Dateiname wird als Druckname verwendet. Die App liest die vom Slicer gespeicherten Grammwerte pro Filamentplatz aus; bei mehreren Materialien ordnest du jeden Platz der passenden Lagerrolle zu. Die Rollenwahl lässt sich ändern. Über „Farbe / Filament hinzufügen“ kannst du zusätzliche Canvas-Farben mit eigener Rolle und Grammzahl ergänzen. Prüfe die Mengen und bestätige den Abzug erst, wenn der Druck beendet ist. Es sind Slicer-Schätzungen und die App erhält derzeit keinen WLAN-Status vom Drucker. G-Code kann auch von einem USB-Stick ausgewählt werden.

Die Druckersuche nutzt die öffentliche, schreibgeschützte API von [3Techs](https://www.3d-tech.org/en/developers), die ohne API-Schlüssel auskommt. Die App lädt Hersteller und Modelle bei Bedarf direkt aus dem Browser. Daten sind teilweise unvollständig und können von Herstellerangaben abweichen; prüfe wichtige Werte beim Hersteller. Wenn die Suche offline nicht verfügbar ist, lassen sich Drucker weiterhin manuell eintragen.

Beim Löschen oder Rückgängigmachen eines erfassten Drucks wird sein Material den vorhandenen Rollen beziehungsweise Gebinden gutgeschrieben.

Filament wird in Gramm geführt. Resin kannst du je Gebinde in Gramm oder Millilitern erfassen; für eine Umrechnung zwischen beiden Einheiten ist die Resindichte erforderlich. Preise werden proportional zur verbrauchten Menge berechnet. Beim Filament wird das separate Leergewicht nicht vom verbleibenden Gewicht abgezogen. Die Dichte kann aus dem Produktdatenblatt übernommen werden. Im Trocknungsbereich erscheinen verfügbare Hersteller-Richtwerte samt Quelle. Fehlt für eine Marke eine konkrete offizielle Temperatur-/Zeitangabe, wird kein Wert geraten. Richtwerte ersetzen nicht die Prüfung der Spulen- und Gerätegrenzen; heiße Trocknungsgeräte beaufsichtigen lassen. Browserdaten bleiben auf diesem PC und in diesem Browserprofil. Exportiere regelmäßig eine Sicherung, wenn du deine Liste behalten möchtest.

Für ELEGOO wird bei einer 1-kg-Pappspule zunächst 154 g eingesetzt (Herstellerangabe für eine Rapid-PLA+-Spule, ±10 g) und für die ELEGOO-3-kg-Spule 315 g (±10 g). Andere Spulenmodelle können abweichen. Für SUNLU, eSUN und Amazon Basics ist kein bestätigter Leergewicht-Preset hinterlegt; beim ersten Eintrag kannst du den Wert eintragen, und die App merkt ihn für denselben Hersteller und Spulentyp.

Die offiziellen Farbwerte sind lokal in der App hinterlegt, nicht live von den Herstellerseiten geladen. Die SUNLU-Palette stammt aus dem PLA+-2.0-Angebot, die eSUN-Palette aus dem PLA-Pro-Angebot; Farbtöne können sich zwischen Produktserien unterscheiden. Für andere offizielle Farbnamen zeigt die App, wenn möglich, eine Näherungsfarbe oder lässt die Vorschau manuell setzen.
