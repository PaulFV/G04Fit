# G04Fit — Datenschutzerklärung

**Entwurf für den Prototyp · Version 2.1.0**

> Dieser Text ist ein Arbeitsentwurf. Vor einer Veröffentlichung muss er mit den tatsächlich
> eingesetzten Diensten abgeglichen und rechtlich geprüft werden — insbesondere bei Änderungen
> am Push-Dienst, beim Hosting oder sobald Benutzerkonten hinzukommen.

---

## 1. Verantwortlicher

* **Name/Firma:** Paul Fodor
* **Anschrift:** Buchbergstraße 29/1, 71735 Eberdingen, Deutschland
* **E-Mail:** [fodorpaul@web.de](mailto:fodorpaul@web.de)

G04Fit verarbeitet die meisten Daten lokal auf dem Gerät. Für optionale Push-Erinnerungen wird
ein technischer Push-Dienst eingesetzt (siehe Abschnitt 8).

Die Kontaktmöglichkeit und die konkrete Hosting-/Push-Konfiguration werden vor der
Veröffentlichung ergänzt und rechtlich geprüft.

## 2. Welche Daten verarbeitet werden

* **Profilangaben:** Name oder Spitzname, Alter, Größe, Körpergewicht, Erfahrungsstufe, Ziele
* **Trainings-Avatar:** ein optionales Profilfoto
* **Trainingsdaten:** Datum, Übungen, Sätze, Gewichte, Wiederholungen, Anstrengungsbewertung, Notizen
* **Abgeleitete Werte:** Volumen, geschätztes Einwiederholungsmaximum, Level, XP, Trainingsserien
* **App-Einstellungen:** Trainingstage, Erinnerungszeit, Schwierigkeitsmodus, Anzeigeoptionen

Es werden **keine Gesundheitsdaten im Sinne einer medizinischen Diagnose** erhoben.

## 3. Rechtsgrundlage

Die Verarbeitung erfolgt ausschließlich auf Grundlage der Einwilligung nach
**Art. 6 Abs. 1 lit. a DSGVO**. Die Einwilligungen sind nach Zweck getrennt und einzeln
erteilbar:

| Einwilligung | Zweck |
|:--|:--|
| Profil, Foto & Einstellungen speichern | Persönliche Angaben über die Sitzung hinaus erhalten |
| Trainingshistorie & Rekorde | Fortschritt, Bestleistungen, Verlaufskurven |
| Auswertung durch den G04Fit Coach | Vorschläge zu Gewicht, Wiederholungen, Progression |
| Erinnerungen & Benachrichtigungen | Hinweise an Trainingstagen und nach Pausen |

Ohne die jeweilige Einwilligung wird der betreffende Datenbereich **nicht dauerhaft
gespeichert**. Er existiert dann nur im Arbeitsspeicher und ist nach dem Schließen der App weg.

## 4. Speicherort und Speicherdauer

Profil, Trainingsdaten und Einstellungen liegen im lokalen Speicher des Browsers (`localStorage`)
auf dem jeweiligen Gerät. Eine Ausnahme sind die technischen Daten für aktivierte Push-
Erinnerungen (siehe Abschnitt 8). Die Daten bleiben erhalten, bis sie gelöscht werden, die
Einwilligung widerrufen wird oder die Browserdaten entfernt werden.

## 5. Verarbeitung durch den G04Fit Coach

Der Coach ist ein **regelbasiertes Verfahren**, das auf dem Gerät rechnet. Es werden keine
Daten an einen KI-Dienst gesendet. Die Regeln — Wiederholungsbereiche, Gewichtsschritte,
Pausenlängen, Abstände zwischen Einheiten — sind in der App dokumentiert.

Sollte in einer späteren Version ein externer KI-Dienst hinzukommen, ist dafür eine
**gesonderte Einwilligung** erforderlich.

## 6. Trainings-Avatar (Foto)

Das Foto wird ausschließlich im lokalen Speicher des Browsers abgelegt und nur zur Anzeige in
der App verwendet. Es findet **keine Gesichtserkennung, keine biometrische Auswertung und keine
Übertragung** statt.

Das Foto kann jederzeit im Profil ausgetauscht, entfernt oder die Anzeige ganz abgeschaltet
werden. Beim Löschen der Daten wird es mit entfernt.

## 7. Feedback und Ideen

In den Einstellungen kann eine Nachricht an den Verantwortlichen gesendet werden. Sie wird nur
gesendet, wenn die Person selbst auf „Senden“ tippt, und über den Formular-Dienst formsubmit.co
als E-Mail an fodorpaul@web.de weitergeleitet. Übertragen werden der Text, die optionale
E-Mail-Adresse, die App-Version und die Sprache, keine Trainings- oder Profildaten. formsubmit.co
verarbeitet dabei technische Verbindungsdaten wie die IP-Adresse. Die Nachricht bleibt im
E-Mail-Postfach des Verantwortlichen, bis sie gelöscht wird. Rechtsgrundlage ist die freiwillige
Eingabe und das Absenden (Art. 6 Abs. 1 lit. a DSGVO).

## 8. Benachrichtigungen

Erinnerungen werden lokal ausgelöst, solange die App geöffnet ist. Für Systembenachrichtigungen
ist zusätzlich die Erlaubnis des Browsers nötig. Wenn Hintergrund-Push aktiviert wird, werden
eine zufällige Geräte-ID, die Web-Push-Anmeldung, Trainingstage, Erinnerungszeit, Zeitzone und
Sprache an den konfigurierten G04Fit-Push-Dienst auf Cloudflare übertragen. Name, Foto, Profil
und Trainingsverlauf werden nicht übertragen. Beim Widerruf wird der Zeitplan gelöscht.

## 9. Cloud-Sync über den eigenen Server

Nur wenn der Cloud-Sync eingeschaltet wird (eigene Einwilligung), überträgt G04Fit die Bereiche,
in die eingewilligt wurde (Profil und Einstellungen, Gewichtsverlauf, Trainings-Avatar,
Trainingshistorie, Level und XP), verschlüsselt an einen WebDAV-Server, den die Nutzerin oder der
Nutzer selbst betreibt, zum Beispiel auf einer eigenen Synology. Die Verschlüsselung (AES-256-GCM)
findet auf dem Gerät statt. Der Schlüssel entsteht aus dem Sync-Passwort, das weder gespeichert
noch an den Server gesendet wird. Der Server und alle, die ihn betreiben oder mitlesen, sehen nur
Chiffretext, Dateigrößen und Änderungszeitpunkte. Es gibt keinen Dienst von G04Fit dazwischen und
keine Weitergabe an Dritte. Server-Adresse, Benutzername, Server-Passwort und Sync-Schlüssel liegen
im lokalen Speicher des Browsers (wie Profil und Historie, unverschlüsselt). Nicht übertragen
werden die laufende Einheit, Erinnerungen und die Push-Anmeldung. Beim Widerruf oder Trennen endet
der Abgleich auf dem Gerät; die Daten auf dem eigenen Server werden dort selbst gelöscht.
Rechtsgrundlage ist die Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Einrichtung:
[SYNOLOGY_SYNC.md](SYNOLOGY_SYNC.md).

## 10. Rechte der betroffenen Person

* **Auskunft (Art. 15):** Alle gespeicherten Daten sind in der App einsehbar.
* **Datenübertragbarkeit (Art. 20):** Export als JSON-Datei unter *Datenschutz*.
* **Löschung (Art. 17):** Einzeln (Trainingsdaten) oder vollständig (alles zurücksetzen).
* **Widerruf (Art. 7 Abs. 3):** Jede Einwilligung ist jederzeit mit Wirkung für die Zukunft
  widerrufbar. Ein Widerruf löscht die betroffenen Daten in G04Fit unmittelbar.
* **Berichtigung, Einschränkung, Widerspruch (Art. 16, 18, 21):** bestehen unabhängig davon.

## 11. Keine medizinische Beratung

G04Fit ist **kein Medizinprodukt**. Kennzahlen wie Kraft, Ausdauer, Explosivität, Konstanz und
Erholung sind ein spielerisches Profil aus den Trainingsdaten und **ausdrücklich keine
medizinischen Werte**. Bei Beschwerden, Vorerkrankungen oder nach Verletzungen ist ärztlicher
Rat einzuholen.

## 12. Offene Punkte vor einer Veröffentlichung

- [x] Verantwortlichen mit Anschrift eintragen
- [x] Kontakt-E-Mail und Datenschutz-Kontakt eintragen
- [ ] Auftragsverarbeiter benennen, sobald ein Hosting hinzukommt
- [ ] Rechtsgrundlage prüfen, falls Benutzerkonten eingeführt werden
- [ ] Push-Dienst und dessen Datenverarbeitung dokumentieren
- [ ] Speicherdauer festlegen, sobald serverseitig gespeichert wird
- [ ] Rechtliche Prüfung durch eine fachkundige Person

---

*Stand: Version 2.1.0 · Entwurf; finale Dienstekonfiguration und rechtliche Prüfung vor Veröffentlichung ergänzen*
