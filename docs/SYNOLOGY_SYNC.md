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

## Voraussetzung: der Server von G04Passwort

G04Fit nutzt **denselben Server wie G04Passwort**: kein neuer Container. Läuft dort schon der
Sync-Dienst (Container `g04sync`, Image `ghcr.io/hacdias/webdav:v6`, Reverse Proxy mit HTTPS),
brauchst du an der Synology **nichts** zu ändern:

- G04Fit läuft unter demselben Ursprung wie G04Passwort (`https://paulfv.github.io`), den das
  Projekt per CORS schon freigibt.
- G04Fit legt seine Daten im Ordner `G04Fit/` ab, neben `G04Passwort/` im Ordner desselben
  Benutzers.

Ist der Server noch nicht eingerichtet, folge der Anleitung `docs/SYNOLOGY_SYNC.md` von
G04Passwort (DDNS, Container, Reverse Proxy, Portfreigabe). Das Synology-Paket „WebDAV Server“
funktioniert **nicht**, weil es die CORS-Vorabanfrage des Browsers nicht beantwortet.

Läuft G04Fit unter einem anderen Ursprung (z. B. eine eigene Domain), muss dieser im Compose-Projekt
bei `SYNC_ORIGIN` (und `allowed_origins`) ergänzt werden.

## Erstes Gerät verbinden

1. In G04Fit: **Einstellungen → Datenschutz & Sicherung** und mindestens
   *Profil, Foto & Einstellungen speichern* oder *Trainingshistorie & Rekorde* einschalten.
2. **Einstellungen → Cloud-Sync**.
3. Server-Adresse (z. B. `https://<name>.myfritz.net:7443`), Benutzername und Server-Passwort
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
Daten der anderen nicht lesen.

Die Benutzer legst du wie bei G04Passwort im Compose-Projekt an (G04Passwort → Cloud Sync → *Nur für
den Besitzer der Synology* → *Weitere Personen*). Die Person trägt dann in G04Fit ihren eigenen
Benutzernamen und ihr Server-Passwort ein. G04Fit erzeugt keine Server-Benutzer.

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
| „Server nicht erreichbar …“ | Adresse falsch, Container läuft nicht, Reverse Proxy oder Zertifikat fehlt, Portfreigabe fehlt. Test im Browser: `https://<adresse>/__webdav__/health` zeigt `OK`. |
| „Benutzername oder Passwort für den Server ist falsch.“ | Zugangsdaten stimmen nicht mit dem Compose-Projekt überein. |
| „Das Sync-Passwort ist falsch.“ | Auf einem zweiten Gerät das Sync-Passwort des **ersten** Geräts eingeben. Das Server-Passwort ist ein anderes und hilft hier nicht. |
| Ladeanzeige dreht lange | Die Passwort-Prüfung dauert auf dem Handy bis zu 30 Sekunden. |
| „… gehören zu einem anderen Sync-Passwort“ | Auf dem Server liegt eine Sync-Datei mit anderem Schlüssel. Ordner `G04Fit` im Volume löschen oder die Synchronisation neu einrichten. |
| „Auf dem Server fehlt die Sync-Datei.“ | Der Ordner wurde auf dem Server gelöscht. Trennen und neu verbinden. |

**Container lässt sich in DSM nicht stoppen?** Das Stoppen eines Projekts kann hängen bleiben. Dann
das Paket **Container Manager** einmal stoppen und neu starten, danach beim Projekt die Aktion
**Bereinigen** ausführen.

**Port 443 belegt?** Die FritzBox belegt Port 443 oft mit ihrem Fernzugriff. Nimm einen anderen
Außenport (z. B. 7443) und gib ihn in der Server-Adresse an: `https://<name>.myfritz.net:7443`.

## Datenformat (für Interessierte)

`G04Fit/data.json` enthält pro Eintrag nur Schlüssel, Änderungszeit, Lösch-Kennzeichen und den mit
dem Sync-Schlüssel verschlüsselten Inhalt (`AES-256-GCM`, je Eintrag eigener Zufalls-IV, der
Eintragsname als zusätzlich authentifizierte Daten). Der zufällige Sync-Schlüssel ist mit einem aus
dem Sync-Passwort abgeleiteten Schlüssel verpackt (`salt`, `iter`, `wrapped`). Dateien liegen
verschlüsselt unter `G04Fit/files/<name>.bin`.

Einträge: `session:<id>`, `weight:<datum>`, `doc:profile`, `doc:settings`, `doc:journey`,
`file:avatar`.
