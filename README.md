# Filamentlager

## Projektberichte und Kosten

- Unter **Druckaufträge → Projekte** lässt sich ein optionales Budget hinterlegen.
  **Zusatzkosten** erfasst etwa Schrauben, Elektronik oder Zukaufteile mit Anzahl,
  Einzelpreis und dem Status geplant oder erfasst. Ändert sich der Status, kann
  derselbe Eintrag bearbeitet werden. Die Prognose enthält erfasste und geplante
  Druckkosten sowie die Zusatzkosten.
- **Bericht / PDF** öffnet die Druckansicht des Projekts mit Historie, Kosten,
  Materialverbrauch und vorhandenen Druckfotos. Im Druckdialog kann die Ansicht
  als PDF gespeichert werden. Das funktioniert auch für archivierte Projekte.
- **Wiederholen** erstellt aus einem erfassten Druck einen neuen Plan. Rolle,
  Drucker und Dauer werden übernommen und können geprüft werden. Der Bestand
  ändert sich erst beim Erfassen des neuen Drucks.
- Im Druckformular lassen sich Spülmaterial, Stützstrukturen und sonstige
  Verluste als Teil des bereits erfassten Verbrauchs angeben. Die Statistik
  zeigt die Anteile getrennt nach g und ml. Es erfolgt kein zweiter Abzug.
- Für den **Kalibrierungsvergleich** unter Drucker → Materialprofile zuerst
  bei einem erfassten Druck unter **Notizen / Fotos** das verwendete Profil
  auswählen. Anschließend lassen sich zwei oder drei Drucke samt gespeicherten
  Profilwerten, Notizen und Fotos vergleichen.

## Optionaler automatischer Abgleich zwischen Geräten

Die App kann ihren Datenstand verschlüsselt in einem **separaten privaten GitHub-Repository** speichern. GitHub Free erlaubt private Repositories. Für diesen Abgleich werden die normalen GitHub-API-Zugänge genutzt. Es werden keine kostenpflichtigen GitHub-Funktionen benötigt. Die API hat Nutzungsgrenzen.

Der Abgleich erfolgt beim Öffnen, nach gespeicherten Änderungen und regelmäßig, solange die App sichtbar und online ist. Ein geschlossener oder vom iPhone angehaltener Browser führt keinen Abgleich aus. Der PC kann ausgeschaltet sein. Bei widersprüchlichen Änderungen zeigt die App die betroffenen Bereiche zur Auswahl an. Materialbestand und Druckbuchungen werden gemeinsam behandelt.

### Einmalige Einrichtung

1. Zuerst auf beiden Geräten eine Sicherung exportieren. Verwende anschließend auf beiden Geräten dieselbe **HTTPS-Adresse** deiner gehosteten App. Daten aus einer lokal per Doppelklick geöffneten Datei bei Bedarf über die Sicherungsfunktion in die gehostete App importieren.
2. Auf GitHub ein neues Repository erstellen, zum Beispiel `filamentlager-daten`. **Private** auswählen und zur Initialisierung eine README hinzufügen. Das bestehende öffentliche App-Repository bleibt getrennt.
3. Unter [GitHub-Zugriffsschlüssel](https://github.com/settings/personal-access-tokens/new) einen **Fine-grained Personal Access Token** erstellen. Nur das private Daten-Repository auswählen. Unter Repository permissions **Contents: Read and write** setzen. Metadaten-Lesezugriff ist automatisch enthalten. Keine weiteren Rechte vergeben. Ein Ablaufdatum wählen und den Schlüssel bei Ablauf erneuern.
4. In der App unter **Einstellungen / Schnittstellen → Sicherung → Automatischer Abgleich** Repository, Zugriffsschlüssel und eine lange, selbst gewählte Passphrase eintragen. Verbindung prüfen und den ersten Stand hochladen. Der Schlüssel bleibt auf dem Gerät. Teile ihn nicht im Chat.
5. Auf dem zweiten Gerät dasselbe Repository und dieselbe Passphrase sowie einen gültigen, auf dieses Repository beschränkten Zugriffsschlüssel eintragen. Den gewünschten Anfangsstand wählen. Bei vorhandenen lokalen Daten vorher sichern und die Auswahl sorgfältig prüfen.

Die Passphrase wird zur Verschlüsselung verwendet. Bewahre sie sicher auf, da sie für neue Geräte benötigt wird. Die App speichert auf dem Gerät einen geschützten Schlüssel für den automatischen Abgleich. Wer Zugriff auf das Browserprofil oder auf Schadsoftware im selben Browserkontext hat, kann auf gespeicherte Daten zugreifen. Verwende daher ein geschütztes Gerät und ein geschütztes GitHub-Konto.

GitHub erhält die verschlüsselte Datei sowie Metadaten wie Zeitpunkt und Repository. Frühere verschlüsselte Stände können in der GitHub-Versionshistorie verbleiben. Der Zugriffsschlüssel und die Passphrase gehören nicht in die öffentliche App oder in exportierte Sicherungen. Die App speichert den letzten Stand vor einer lokalen Übernahme als herunterladbare Wiederherstellung. Regelmäßige separate Sicherungen bleiben sinnvoll.

### Erinnerung bei geschlossener App

Unter **Einstellungen / Schnittstellen → Sicherung → Automatischer Abgleich → Erinnerung zum Ablaufdatum einstellen** lässt sich nach dem Speichern des Ablaufdatums eine Kalenderdatei erstellen. Öffne die Datei und füge den Termin deinem Kalender hinzu. Er ist für 14 Tage vor Ablauf um 9 Uhr Ortszeit vorgesehen. Ist dieser Zeitpunkt bereits vorbei, wird ein baldiger Termin erstellt, sofern das Ablaufdatum noch nicht verstrichen ist. Kalenderbenachrichtigungen müssen auf dem Gerät aktiviert sein.

Die App selbst läuft im geschlossenen Browser nicht zuverlässig im Hintergrund. Nach einer Schlüsselerneuerung den alten Kalendertermin löschen und für das neue Ablaufdatum eine neue Datei erstellen. Für eine Erinnerung auf mehreren Geräten kann ein auf diesen Geräten synchronisierter Kalender verwendet werden. Die Datei enthält kein Zugriffstoken und keine Passphrase.

### Schlüsselwechsel, Datenprüfung und Planung

- **Einstellungen / Schnittstellen → Sicherung → Automatischer Abgleich → GitHub-Schlüssel wechseln** prüft den neuen Schlüssel am bisherigen privaten Repository. Die App prüft die Entschlüsselung und das Schreibrecht durch erneutes Speichern derselben verschlüsselten Datei. Bei einem Fehler bleibt die bisherige Verbindung gespeichert. Der Vorgang wird auf jedem Gerät einzeln durchgeführt. Den alten Schlüssel erst löschen, wenn alle Geräte umgestellt sind.
- **Einstellungen / Schnittstellen → Sicherung → Datenprüfung** prüft lokale Mengen, IDs und Verknüpfungen. Die Prüfung verändert keine Daten. Fehlende Verknüpfungen können auch von absichtlich entfernten Einträgen stammen.
- **Drucker → Materialprofile** speichert erprobte Einstellungen je Drucker und Material. Für Filament und Resin stehen unterschiedliche Felder zur Verfügung. Die Profile sind persönliche Referenzen und werden mit der Sicherung und dem Abgleich übertragen. Sie ändern keine Slicer- oder Druckereinstellungen.
- **Materiallager → Einkaufsliste → Verbrauchsprognose** schätzt anhand der letzten 30, 60 oder 90 Tage, wann der frei planbare Bestand den Mindestbestand erreicht. Erfasste Fehldrucke zählen mit. Reservierungen reduzieren die freie Menge. Ohne passende Verbrauchsdaten gibt es keine Schätzung. Die Prognose bestellt nichts und ändert keinen Lagerbestand.

Ein kleiner, lokaler Prototyp zur Verwaltung von 3D-Druck-Filamentrollen.

## Starten

Öffne `index.html` per Doppelklick in einem aktuellen Browser. Es ist keine Installation nötig.

## PWA-Vorbereitung

Die App enthält Manifest, App-Symbole und einen Service Worker als Grundlage für eine installierbare Web-App. Dafür muss sie über HTTPS oder lokal über `localhost` bereitgestellt werden; ein direktes Öffnen der HTML-Datei (`file://`) reicht nicht. Eine gemeinsame Datenbasis für PC und iPhone ist noch nicht eingerichtet: Der aktuelle Browser-Speicher bleibt je Gerät und Browser getrennt. Vor einem Wechsel in die gehostete Version die Daten im Zielbrowser importieren.
## Funktionen

### G-Code aus geplanten Drucken übernehmen

Wird beim Planen eine G-Code-Datei ausgewählt, speichert die App den Dateinamen und die erkannten, zugeordneten Filamentmengen je Platz. Bei **Als Druckauftrag erfassen** werden diese Angaben automatisch übernommen. Rollen und Mengen lassen sich vor dem Abzug ändern. Über **Andere Datei wählen** können die Daten bei Bedarf ersetzt werden. Die vollständige G-Code-Datei wird nicht gespeichert oder synchronisiert.

### Ersatzteillager

- Über **Ersatzteile** lassen sich Düsen, Druckplatten, Resin-Folien, Elektronik und Verbrauchsmaterial separat erfassen.
- Jede Position hat eine Einheit, Bestand, Mindestbestand, optionalen Stückpreis, Hinweise zur Kompatibilität und Notizen.
- Zugänge und Verbrauch lassen sich buchen. Die App verhindert negative Bestände und markiert Positionen am oder unter dem Mindestbestand.
- Die Druckermodelle dienen ausschließlich als manuell gepflegte Kompatibilitätshinweise. Die App verbindet sich dafür nicht mit Druckern.
- Ersatzteile gehören zur Datensicherung und zum optionalen verschlüsselten Abgleich. Bei widersprüchlichen Änderungen an derselben Position ist eine Auswahl nötig.

### Sicherungsverlauf, Inventur und Etiketten

- **Einstellungen → Sicherung → Sicherungsverlauf** erstellt automatisch lokale Wiederherstellungspunkte bei Änderungen. Bis zu 30 letzte Stände und 7 Tagesstände bleiben erhalten. Ein Stand kann exportiert oder nach Bestätigung wiederhergestellt werden. Vor einer Wiederherstellung wird der aktuelle Stand gesichert. Der Verlauf liegt im jeweiligen Browser und wird nicht auf andere Geräte synchronisiert.
- **Druckaufträge → Druck planen** kann Material reservieren. Die Anzeige nennt Bestand, reservierte und frei planbare Menge. Reservierungen ändern den tatsächlichen Lagerbestand nicht. Erst ein erfasster Druck bucht Verbrauch ab.
- **Filamentlager → Inventur starten** erfasst Sichtprüfung, Nettomenge oder Gesamtgewicht abzüglich Leergewicht. Eine Bestandskorrektur ist optional. Bei Filament kann gleichzeitig die Silica-Gel-Prüfung erfasst werden. Ein auffälliges Ergebnis bleibt als fällig markiert. Das Inventurprotokoll wird mit abgeglichen.
- Bei erfassten Drucken öffnet **Notizen / Fotos** die Notizen, den Verbesserungsbedarf und den nächsten Versuch. Pro Druck sind bis zu zwei verkleinerte JPEG-Vorschaubilder möglich. Für alle Drucke zusammen gilt ein Größenlimit, damit der bestehende verschlüsselte Abgleich weiter funktionieren kann.
- **Filamentlager → QR-Etiketten** erstellt druckbare Etiketten für einzelne Gebinde. Der Code enthält nur die App-Adresse und die Gebinde-ID. Beim Scannen öffnet sich die zugehörige Ansicht, sofern der Datenstand auf dem Gerät vorhanden ist.
- Der QR-Code-Generator von Kazuhiko Arase wird unter der MIT-Lizenz verwendet. Die Lizenz steht in `qrcode-LICENSE.txt`.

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
## Druckbibliothek

Unter „Druckaufträge → Bibliothek“ lassen sich lokale Modelle, Druckdateien und Weblinks verwalten.
Auf dem PC verbindet „Ordner verbinden“ einen Ordner mit einer `Zuordnung.csv` lesend.
Die CSV enthält die Spalte `Bibliothek` mit relativen Dateipfaden. Alternativ importiert
„CSV importieren“ den Katalog ohne lokalen Dateizugriff. Wiederholte Importe ergänzen
vorhandene Einträge und bewahren bearbeitete Namen, Notizen und Vorschaubilder.
Die Originaldateien bleiben auf dem PC. Der Ordnerzugriff wird nur im jeweiligen Browser
gespeichert und kann eine erneute Freigabe erfordern.

Weblinks lassen sich auf dem iPhone direkt einfügen. „Druck planen“ erstellt einen Entwurf
ohne Bestandsabbuchung. Material und Drucker können später ergänzt werden. Beim Erfassen
bleibt die Bibliothekszuordnung erhalten. Kleine optionale Vorschaubilder und Metadaten
nutzen den bestehenden verschlüsselten Abgleich. Der lokale Dateizugriff und die
Dateipfade werden nicht synchronisiert.

Eine iOS-Kurzbefehls-Aktion kann die Seite mit `#add-print-url=` und dem URL-kodierten
geteilten Link öffnen. Die App zeigt dann das Formular zum Bestätigen an. Das Teilen-Menü
erfordert einen separat eingerichteten Kurzbefehl. Die App lädt keine Modelle von
externen Plattformen automatisch herunter.

## Mehrere Rollen je Material

Volle, verschlossene Rollen derselben Materialkarte erscheinen zusammen mit Anzahl
und Gesamtgewicht. Unter „Einzeln anzeigen“ bleiben ihre Kaufdaten und Eigenschaften
erreichbar. „Rolle öffnen“ setzt für die nächste verschlossene Rolle das heutige
Anbruchdatum. Die Materialmenge bleibt unverändert. Unklare Altbestände erscheinen
einzeln zur Prüfung.

Beim Hinzufügen können mehrere identische, volle und verschlossene Rollen auf einmal
angelegt werden. Jede Rolle behält ihre eigene Kennung und ihre eigenen Daten.
Bei Druckaufträgen werden angebrochene Rollen desselben Materials zuerst angeboten.

## Projekt-Stückliste

Unter „Druckaufträge → Projekte → Stückliste“ lassen sich Schrauben, Elektronik und
andere Teile frei erfassen. Optional kann ein vorhandenes Ersatzteil verknüpft werden.
Die Verfügbarkeit wird je Projekt geprüft. Die Stückliste bucht keine Lagerbestände ab.
Geplante und erfasste Teilekosten können in die Projektkosten und das Budget einfließen.
Dieselben Kosten bitte nur einmal erfassen, entweder in der Stückliste oder unter
„Zusatzkosten“. Die Stückliste erscheint auch im Projektbericht.

## Wartungskalender

„Kalender exportieren“ im Dashboard, Trocknungsprotokoll oder Wartungsplan erstellt
eine .ics-Datei für den gewählten Zeitraum. Silica-Prüfungen richten sich nach den
gespeicherten Prüfdaten. Wartungstermine verwenden die eingetragenen Tagesintervalle.
Erreichte Stundenintervalle erscheinen für heute. Zukünftige Stundenintervalle
lassen sich ohne weitere Druckzeiten nicht datieren.

Die Datei kann in einen Kalender importiert werden. Termine sind für 9 Uhr Ortszeit
vorgesehen. Bei bereits fälligen Terminen wird eine Uhrzeit kurz nach dem Export
verwendet, falls 9 Uhr bereits vorbei ist. Die Kalenderdatei wird nicht automatisch
aktualisiert. Wiederholte Importe können doppelte Termine erzeugen.

## Persönliche Werkzeuge und Ansichten

Im Dashboard lässt sich über „Ansicht anpassen“ das Farbschema wählen. Zur Auswahl
stehen Dunkel, Hell und Hoher Kontrast. Die kompakte Ansicht, die Reihenfolge und
Sichtbarkeit der Dashboard-Kästen werden ebenfalls dort eingestellt. Diese
Darstellung wird je Browser gespeichert. Unterregister zeigen kleine Symbole.

Geplante und erfasste Drucke haben eine bearbeitbare Checkliste. Unter
„Filamentlager → Gewichtsverlauf“ erscheinen die beim Wiegen erfassten Brutto-,
Leer- und Nettowerte je Rolle. Frühere Wägungen werden nicht nachträglich geschätzt.
Der Materialvergleich unter Statistik verwendet erfasste Druckergebnisse und Kosten.

Unter Druckaufträge lassen sich Projektvorlagen speichern. Eine neue Planung aus
einer Vorlage übernimmt Stückliste, Zusatzkosten und Druckdaten. Der gewählte Tag
gilt für alle kopierten Drucke. Es wird kein Material abgebucht.

„Rückgängig“ zeigt bis zu 20 lokal gespeicherte Änderungen. Zusammengehörige
Bestands- und Druckbuchungen werden gemeinsam zurückgenommen. Sind betroffene
Daten inzwischen verändert, wird die Rücknahme abgelehnt. Die Historie ist
browserbezogen und wird nicht synchronisiert. Sehr große Änderungen können wegen
des begrenzten lokalen Speichers aus der Historie entfallen.

## Simulation, Prognose und Qualität

Unter „Druckaufträge → Drucksimulation“ lassen sich zwei Varianten mit Material,
Drucker und Dauer vergleichen. Die Rechnung verwendet die gespeicherten Kosten
und verändert keinen Bestand. Die Verbrauchsprognose unter Statistik schätzt
den Zeitpunkt des Mindestbestands aus den erfassten Verbrauchsdaten. Geplante
Mengen werden separat angezeigt. Kurze Zeiträume ergeben unsichere Schätzungen.

Erfasste Drucke können mit einer Bewertung von 1 bis 5, Beobachtungen und einer
Notiz versehen werden. Die Auswertung ist über „Druckqualität“ erreichbar.
In der Übersicht lassen sich mehrere Drucke nacheinander bewerten. Die Filter
zeigen offene, bewertete oder alle Drucke. „Speichern & weiter“ führt zum nächsten
Eintrag, während das Fenster geöffnet bleibt.

## Dateiversionen und QR-Schnellzugriff

In der Druckbibliothek verwaltet „Dateiversionen“ Namen, Notizen, Quelllinks und
eine bevorzugte Version. Die Angaben werden beim aktivierten Abgleich synchronisiert.
Die eigentlichen Druckdateien bleiben auf dem jeweiligen Gerät. Bei verbundenem
Bibliotheksordner können eindeutige Dateinamen lokal heruntergeladen werden.

„QR scannen“ im Dashboard oder Materiallager liest bestehende Rollen-Etiketten
über die Kamera, ein Bild oder einen eingefügten Link. Die Kamera benötigt eine
Freigabe und einen sicheren Browserkontext. Die Bilder werden lokal verarbeitet.
Die QR-Erkennung nutzt jsQR 1.4.0 unter Apache-2.0, siehe `jsQR-LICENSE.txt`
und https://github.com/cozmo/jsQR.

## Eigene Dashboard-Widgets

Unter „Dashboard → Widgets anpassen“ lassen sich bis zu acht Widgets hinzufügen,
umbenennen und sortieren. Verfügbare Inhalte umfassen Planungen, Bestand,
Prognose, Verbrauch, Qualität und Projekte. Die Konfiguration wird mit den
Einstellungen synchronisiert.


## Druckauswertung und Nacharbeit

Beim Planen und Erfassen können Stückzahl, Nacharbeitszeit und Stundensatz
eingetragen werden. Die Nacharbeitskosten fließen einmal in die Auftrags- und
Projektkosten ein. Die Stückkosten ergeben sich aus den Gesamtkosten und der
Stückzahl.

Beim Übernehmen eines Plans bleibt eine Momentaufnahme der Schätzung erhalten.
In der Druckauswertung stehen geplante und tatsächliche Dauer, Material und
Kosten gegenüber. Für erfasste Drucke können Fehlerursachen sowie mehrere
Soll- und Istmaße mit Toleranz dokumentiert werden. Die Statistik zeigt die
Fehlerursachen, Maßprüfungen und Planvergleiche für den gesamten Verlauf.

Reicht die ausgewählte Rolle nicht, kann die App passende weitere Rollen
desselben Produkts vorschlagen. Erst nach Auswahl der Aufteilung und Bestätigung
des Druckauftrags wird Bestand abgezogen. Beim Löschen werden die gebuchten
Mengen den jeweiligen Rollen gutgeschrieben.

### Mobile Druckplanung mit STL und 3MF

Im Dialog „Druck planen“ kann optional ein STL- oder 3MF-Modell ausgewählt und
ein Weblink hinterlegt werden. Verbrauch in g oder ml, Druckdauer und Drucker
lassen sich manuell als Schätzung eintragen. Ohne zugeordnete Rolle bleibt der
Plan ein Entwurf. Die Angaben können später ergänzt und beim Erfassen übernommen
werden. Erst das Erfassen bucht Material ab.

Die App speichert und synchronisiert nur den Dateinamen und Dateiangaben sowie
den optionalen Link. Die eigentliche Modelldatei bleibt auf dem Gerät. Verbrauch
und Dauer werden aus STL und 3MF nicht automatisch berechnet.

Die Dateiauswahl für Modelle zeigt auf Mobilgeräten alle Dateien an, damit
unbekannte 3MF-Dateitypen im Dateiauswahldialog auswählbar bleiben. Alternativ
kann der Modell- oder Dateiname direkt eingegeben werden.

### Druckverlauf und Nutzbarkeit

Bei erfassten Drucken lassen sich Druckverlauf und Nutzbarkeit unabhängig
bewerten. Unter „Nutzbarkeit der Bauteile“ können bei mehreren Teilen die
Anzahlen voll und bedingt brauchbarer Teile eingetragen werden. Die übrigen
Stücke gelten als unbrauchbar oder nicht fertig. Die Bewertung ist optional und
kann später über „Nutzbarkeit“ ergänzt werden. Die Statistik zählt nur bewertete
Teile. Änderungen an abgeschlossenen Aufträgen buchen keinen Bestand um.
