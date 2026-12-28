# Krafttraining auf Autopilot

Private, statische Trainings-App auf GitHub Pages. Krafttraining, Mobilität, Ergometer und Auswertung. Die App speichert weiterhin unter dem bisherigen Browser-Schlüssel `kraft-autopilot-v2`; JSON-Import und -Export bleiben optional.

## Trainingscheck und nächste Einheit

Nach dem letzten abgehakten Satz einer Kraftübung erscheinen zwei kurze Fragen: verbleibende saubere Wiederholungen (RIR) und Bewegungssicherheit. Optional lassen sich die tatsächlichen Wiederholungen jedes Satzes korrigieren. Die App speichert die Angaben wie bisher lokal und – nach Anmeldung – im vorhandenen Supabase-JSON-Datensatz; alte Einträge brauchen keine Migration.

Beim Speichern der Einheit werden die alten Zielwerte und tatsächlichen Wiederholungen in der Historie festgehalten. Bei sicheren, vollständig absolvierten Übungen erhöht die App bei 4+ Wiederholungen in Reserve das Ziel um bis zu zwei Wiederholungen (maximal 15). Bei 2–3 in Reserve bleibt es bis 15 zunächst gleich. Bei 15 kann sie auf die nächste **eingetragene** Gewichtsstufe mit maximal 15 % Zuwachs wechseln und das Ziel auf 10 setzen. Ohne passende Stufe hält sie das Ziel und weist darauf hin. Bei unsicherer/fehlender Einschätzung oder nicht erreichten Satz-Zielen erfolgt keine Erhöhung. Am Limit sind weniger Wiederholungen bzw. eine manuelle Gewichtsreduzierung sinnvoll.

Gewichtsstufen pro Übung unter „Bearbeiten“ optional als Semikolon-Liste hinterlegen, z. B. `10 kg je Hantel; 11 kg je Hantel`. Die Einheit muss der aktuellen Gewichtsbeschriftung entsprechen; keine Gewichte werden geraten. Alle Vorschläge bleiben editierbar. Der Check ist eine Orientierung, kein Ersatz für eine persönliche Technikprüfung.

## Private Cloud-Verbindung (einmalig)

1. Unter https://supabase.com/dashboard ein eigenes Projekt anlegen (möglichst EU-Region, Free-Plan).
2. Im SQL Editor den Inhalt von [supabase-setup.sql](supabase-setup.sql) ausführen. Die Tabelle hat Row Level Security; nur der angemeldete Benutzer kann den eigenen Datensatz lesen oder ändern.
3. Unter Authentication → Users einen Benutzer für die Trainings-App erstellen (E-Mail + starkes Passwort, bestätigte E-Mail). Die öffentliche Selbstregistrierung in den Auth-Einstellungen deaktivieren. Das ist unabhängig vom eigenen Supabase-Dashboard-Konto.
4. Über Connect beziehungsweise API Keys die Project URL und den **Publishable Key** kopieren (alternativ der alte anon-Key). Nie Secret/service_role-Key oder Datenbankpasswort in der App hinterlegen.
5. In der Fitness-App „Cloud & Login“ öffnen, Projekt-URL und Publishable Key verbinden und sich mit dem Trainingskonto anmelden. Wenn die Cloud leer ist, wird der bestehende lokale Stand übernommen. Bei zwei unterschiedlichen Datenständen wird gefragt, welche laufende Planung übernommen werden soll; beide Historien werden zusammengeführt. Bei einer gleichzeitigen Änderung wird nicht blind überschrieben.
6. Auf einem zweiten Gerät dieselbe Projektverbindung und denselben Trainings-Login nutzen. Bleibt die App offline, wird weiterhin lokal gespeichert und bei der nächsten verfügbaren Verbindung synchronisiert.

Die öffentliche GitHub-Pages-Webseite enthält keine Trainingsdaten. Trainingsdaten und Login-Sitzung liegen auch lokal im Browser; Abmelden beendet die Cloud-Verbindung, löscht aber nicht die lokalen Daten. Das ist kein Schutz vor Personen, die dasselbe Browserprofil verwenden. JSON als zusätzliches Backup bleibt sinnvoll.

## Übungsmedien

Die Videos stammen aus [Workout Free Videos](https://github.com/namnq/workout-free-videos) (Version 2.2.0, CC0, laut Anbieter synthetisch und manuell gesichtet, ohne Ton). Die Kniebeuge stammt von Danielflefil über Wikimedia Commons (CC BY-SA 4.0, verkleinerte Vorschau). Floor Press wird mit zwei Bildern der einarmigen Variante von Everkinetic über Wikimedia Commons (CC BY-SA 3.0) gezeigt. Quellen und Lizenzlinks sind in der vergrößerten Ansicht. Die externen Medien werden erst bei Sichtbarkeit geladen, ohne Referrer; sie benötigen eine Internetverbindung. Sie dienen als Orientierung, nicht als persönlich geprüfte Anleitung.

## Entwicklung

`index.html`, `demos.js` und `cloud.js` liegen nebeneinander. Kein Build nötig. `node test-vm.cjs` testet die App- und Cloud-Logik mit einer simulierten API und DOM; zusätzlich muss eine echte Supabase-Verbindung nach der Projekteinrichtung getestet werden.
