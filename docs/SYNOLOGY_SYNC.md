# G04Fit über die eigene Synology synchronisieren

Mit dieser Anleitung gleichen zwei oder mehr Geräte (z. B. zwei Handys mit der Web-App) Profil,
Gewichtsverlauf, Avatar und Trainingshistorie über deine Synology ab, zu Hause und unterwegs.

**Sicherheit in Kürze**

- Auf der Synology liegen nur Daten, die schon auf dem Gerät mit AES-256-GCM verschlüsselt wurden.
  Ohne dein **Sync-Passwort** kann niemand etwas damit anfangen, auch nicht die Synology.
- Das Sync-Passwort wird nirgends gespeichert und nie an den Server gesendet. Daraus entsteht
  (PBKDF2-SHA256, 600 000 Runden) nur der Schlüssel, der den zufälligen Sync-Schlüssel verpackt.
- Der **Server-Zugang** (Benutzername und Server-Passwort) ist etwas anderes: Er schützt nur den
  Zugang zum WebDAV-Server. Das Sync-Passwort ist **nicht** das Server-Passwort.
- Von außen erreichbar ist nur der Sync-Dienst über HTTPS, nicht die DSM-Oberfläche.

## Der Server: ein eigener Container für G04Fit

G04Fit hat einen **eigenen Sync-Server**, unabhängig von G04Passwort. Beide laufen als getrennte
Container auf derselben Synology, mit eigenen Benutzern, eigenem Volume und eigener Adresse. Eine
Änderung bei G04Passwort berührt G04Fit nicht und umgekehrt.

| | G04Passwort | G04Fit |
|---|---|---|
| Projekt / Container | `g04sync` | `g04fit` / `g04fit-sync` |
| Port im Container (nur lokal) | 6065 | **6066** |
| Volume | `g04sync-data` | `g04fit-sync-data` |
| Außenport (Beispiel) | 7443 | **7444** |

### Schritt 1 – Projekt erzeugen
In G04Fit: **Einstellungen → Cloud-Sync → „Ich bin der Besitzer der Synology“**. Benutzername (z. B.
`g04fit`) und ein langes **Server-Passwort** eintragen (nicht das Sync-Passwort), optional Personen
hinzufügen, dann **Projekt für die Synology anzeigen → Kopieren**.

### Schritt 2 – Container Manager
**Container Manager → Projekt → Erstellen:** Projektname `g04fit`, Pfad z. B. `/docker/g04fit`,
Quelle **„docker-compose.yml erstellen“**, kopierten Text einfügen, **Weiter → Fertig**. Der
Container lauscht nur auf der Synology (`127.0.0.1:6066`).

### Schritt 3 – HTTPS über den Reverse Proxy
**Systemsteuerung → Anmeldeportal → Erweitert → Reverse Proxy → Erstellen:** Quelle `HTTPS`, dein
Hostname (derselbe wie bei G04Passwort ist möglich) und ein **eigener Port** (z. B. `7444`), Ziel
`HTTP`, `localhost`, Port `6066`. Das vorhandene Let's-Encrypt-Zertifikat der Regel zuweisen
(Systemsteuerung → Sicherheit → Zertifikat → Einstellungen).

Test im Browser: `https://<name>:7444/` öffnen. Es erscheint eine Anmeldeabfrage (Benutzername und
Server-Passwort). Dann läuft der Server, und die Verbindung ist verschlüsselt.

### Schritt 4 – FritzBox
Portfreigabe für den neuen Port (z. B. TCP 7444 auf Port 7444 der Synology, IPv4 und IPv6).

Das Synology-Paket „WebDAV Server“ funktioniert **nicht**, weil es die CORS-Vorabanfrage des Browsers
nicht beantwortet. Läuft G04Fit unter einem anderen Ursprung als `https://paulfv.github.io` (z. B.
eigene Domain), muss er im Compose-Projekt bei `SYNC_ORIGIN` ergänzt werden.

## Erstes Gerät verbinden

1. In G04Fit: **Einstellungen → Datenschutz & Sicherung** und mindestens
   *Profil, Foto & Einstellungen speichern* oder *Trainingshistorie & Rekorde* einschalten.
2. **Einstellungen → Cloud-Sync**.
3. Server-Adresse (z. B. `https://<name>.myfritz.net:7444`), Benutzername und Server-Passwort
   eintragen, ein **Sync-Passwort** (mindestens 8 Zeichen) festlegen und wiederholen.
4. **Verbinden**. Die Passwort-Prüfung kann auf dem Handy bis zu 30 Sekunden dauern. Bitte nicht
   abbrechen. Beim ersten Mal willigst du in den Cloud-Sync ein.

> **Sync-Passwort notieren.** Geht es verloren, sind die Daten auf dem Server nicht mehr lesbar.
> Es lässt sich nicht zurücksetzen.

## Zweites Gerät verbinden

1. Auf dem ersten Gerät: **Cloud-Sync → Zweites Gerät einrichten → Einrichtung kopieren**. Das
   kopiert einen Link (Server und Benutzername) und eine Zeile `Server-Passwort: …`. Das
   Server-Passwort steht bewusst **nicht im Link**, damit es nicht im Browserverlauf landet. Das
   Sync-Passwort gehört nicht dazu.
2. Auf dem zweiten Gerät G04Fit öffnen, **Cloud-Sync**, die **ganze Nachricht** ins Feld
   „Einladung oder Link einfügen“ setzen. Adresse, Benutzername und Server-Passwort sind danach
   ausgefüllt. Die Nachricht danach löschen.
3. Das **Sync-Passwort des ersten Geräts** eingeben (das Feld „Wiederholen“ bleibt leer) und
   **Verbinden**.

Beim ersten Abgleich gilt: Was der Server schon kennt, hat Vorrang. Ein frisch installiertes Gerät
überschreibt also nicht das Profil des ersten.

## Mehrere Personen

Jede Person bekommt auf dem Server **einen eigenen Benutzer mit eigenem Ordner** und ein **eigenes
Sync-Passwort**. Die Daten vermischen sich nicht, und auch du als Besitzer der Synology kannst die
Daten der anderen nicht lesen (sie sind mit deren Sync-Passwort verschlüsselt).

### Personen einladen (nur der Besitzer der Synology)

1. **Einstellungen → Cloud-Sync** ganz unten: Schalter **„Ich bin der Besitzer der Synology“**
   einschalten.
2. **Server-Adresse für die Einladungen**, **dein Benutzername** und **dein Server-Passwort**
   eintragen (bei verbundenem Gerät sind sie schon ausgefüllt).
3. **Person hinzufügen:** Name eingeben. Benutzername und ein langes Server-Passwort erzeugt die App
   (änderbar). Höchstens 8 weitere Personen.
4. **Projekt für die Synology anzeigen → Kopieren.** Im Container Manager beim Projekt `g04fit`
   die `docker-compose.yml` durch den Text ersetzen (Projekt → Aktion → Bearbeiten) und neu
   erstellen.
5. Bei jeder Person **Einladung kopieren** und ihr schicken (z. B. per WhatsApp). Die Nachricht
   enthält einen Link mit Server und Benutzername und, als eigene Zeile, `Server-Passwort: …`. Das
   Passwort steht nicht im Link, damit es nicht im Browserverlauf landet. Danach die Nachricht
   löschen.

> **Wichtig: Das Projekt ersetzt das bisherige G04Fit-Projekt.** Trage deshalb **alle** G04Fit-
> Personen ein. Wer im neuen Projekt fehlt, verliert den Zugang zum G04Fit-Server. G04Passwort ist
> davon nicht betroffen, denn es hat einen eigenen Server. Der Hauptbenutzer bleibt im Wurzelordner
> des Volumes, jede weitere Person bekommt `/data/users/<name>`; der Hauptbenutzer hat auf `/users/`
> keinen Zugriff.

**Die eingeladene Person** öffnet den Link (oder fügt die ganze Nachricht unter *Cloud-Sync →
Einladung einfügen* ein). Adresse, Benutzername und Server-Passwort sind danach ausgefüllt. Sie legt
ihr **eigenes Sync-Passwort** fest und tippt **Verbinden**. Die App verbindet sich nie von allein.

**Wo liegt die Personenliste?** Verschlüsselt (AES-256-GCM) im lokalen Speicher dieses Geräts. Der
Schlüssel ist ein nicht auslesbarer Schlüssel des Browsers (IndexedDB). Sie übersteht also einen
Neustart. Gehen die Browserdaten verloren, zeigt die App eine Meldung, und du kannst die Liste
verwerfen und neu eintragen. Die Passwörter stehen weiter im Projekt auf der Synology.

Einen Server-Benutzer entfernst du, indem du ihn aus der Liste streichst und das Projekt neu
erzeugst. Sein Ordner bleibt im Volume liegen, bis du ihn löschst.

## Was synchronisiert wird

| Bereich | Voraussetzung | Wie zusammengeführt |
|---|---|---|
| Einheiten (Historie) | Einwilligung *Historie* | pro Einheit; Löschen reist als Lösch-Kennzeichen |
| Körpergewicht | Einwilligung *Profil* | pro Tag |
| Profil, Einstellungen | Einwilligung *Profil* | als Ganzes, die neuere Änderung gewinnt (Sprache bleibt pro Gerät) |
| Journey (XP, Einheiten, beste Serie) | Einwilligung *Profil* | pro Wert gilt der höhere |
| Avatar-Foto | Einwilligung *Profil* | eigene verschlüsselte Datei `G04Fit/files/avatar.bin` |
| Rekorde | Einwilligung *Historie* | werden aus den übernommenen Einheiten nachgetragen |

**Nicht** synchronisiert werden die laufende Einheit, Erinnerungen und die Push-Anmeldung.

**Wann gleicht G04Fit ab?** Beim Start, wenige Sekunden nach einer Änderung, alle 5 Minuten und beim
Zurückkehren in die App. Schreiben zwei Geräte gleichzeitig, erkennt der Server das über `If-Match`;
der Abgleich läuft dann automatisch erneut.

**Grenzen:** Hat jedes Gerät in derselben Zeit eigene Einheiten abgeschlossen, bleibt beim XP-Stand
der höhere Wert (nicht die Summe). Die Uhren der Geräte sollten ungefähr stimmen, denn die neuere
Änderung gewinnt.

## Wichtig auf dem iPhone

Safari-Tab und Home-Bildschirm-App haben **getrennten Speicher**. Richte die Synchronisation dort
ein, wo du trainierst. Löschst du die Home-Bildschirm-App, ist ihr lokaler Stand weg. Die Kopie auf
dem Server bleibt: Neu installieren, **Cloud-Sync** öffnen, dieselben Server-Daten und das Sync-
Passwort eingeben, dann kommen die Daten zurück.

## Fehlersuche

| Meldung | Ursache |
|---|---|
| „Server nicht erreichbar …“ | Adresse falsch, Container läuft nicht, Reverse Proxy oder Zertifikat fehlt, Portfreigabe fehlt. Test im Browser: `https://<adresse>/` öffnen, es muss eine Anmeldeabfrage erscheinen. |
| „Benutzername oder Passwort für den Server ist falsch.“ | Zugangsdaten stimmen nicht mit dem Compose-Projekt überein. |
| „Das Sync-Passwort ist falsch.“ | Auf einem zweiten Gerät das Sync-Passwort des **ersten** Geräts eingeben. Das Server-Passwort ist ein anderes und hilft hier nicht. |
| Ladeanzeige dreht lange | Die Passwort-Prüfung dauert auf dem Handy bis zu 30 Sekunden. |
| „… gehören zu einem anderen Sync-Passwort“ | Auf dem Server liegt eine Sync-Datei mit anderem Schlüssel. Ordner `G04Fit` im Volume löschen oder die Synchronisation neu einrichten. |
| „Auf dem Server fehlt die Sync-Datei.“ | Der Ordner wurde auf dem Server gelöscht. Trennen und neu verbinden. |

**Container lässt sich in DSM nicht stoppen?** Das Stoppen eines Projekts kann hängen bleiben. Dann
das Paket **Container Manager** einmal stoppen und neu starten, danach beim Projekt die Aktion
**Bereinigen** ausführen.

**Port 443 belegt?** Die FritzBox belegt Port 443 oft mit ihrem Fernzugriff. Nimm einen anderen
Außenport (z. B. 7444) und gib ihn in der Server-Adresse an: `https://<name>.myfritz.net:7444`.

## Datenformat (für Interessierte)

`G04Fit/data.json` enthält pro Eintrag nur Schlüssel, Änderungszeit, Lösch-Kennzeichen und den mit
dem Sync-Schlüssel verschlüsselten Inhalt (`AES-256-GCM`, je Eintrag eigener Zufalls-IV, der
Eintragsname als zusätzlich authentifizierte Daten). Der zufällige Sync-Schlüssel ist mit einem aus
dem Sync-Passwort abgeleiteten Schlüssel verpackt (`salt`, `iter`, `wrapped`). Dateien liegen
verschlüsselt unter `G04Fit/files/<name>.bin`.

Einträge: `session:<id>`, `weight:<datum>`, `doc:profile`, `doc:settings`, `doc:journey`,
`file:avatar`.
