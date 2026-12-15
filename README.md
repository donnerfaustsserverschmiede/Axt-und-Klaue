# Axt & Klaue – Alpha 0.1

Eigenständiges nordisches Strategiespiel von Donnerfaust Interactive. Lokal spielbares Duell, kein Online-Dienst in dieser Version.

## Start
Öffne public/index.html im Browser (oder starte `python -m http.server 8000` im Repository). Die Startdatei im Root leitet dorthin. Keine Abhängigkeiten, kein Account. Browser speichert den letzten Spielstand lokal.

## Cloudflare
`wrangler.toml` konfiguriert statische Assets. `migrations/0001_initial.sql` ist ein Schemaentwurf für spätere Online-Partien. Es wurde keine D1-Datenbank angelegt, verbunden oder migriert. Für Online-Partien sind noch authentifizierte API, serverseitige Zugprüfung und atomare Versionsprüfung nötig. Kein Backend-Endpunkt in dieser Alpha.

## Testregeln
15 × 15, 2 Jarle, 16 Krieger, 4 Schiffe, 2 Äxte, Drache, Verräter und Komplize. Neutrale Sonderfiguren weiß, eroberte blau/rot. Schiffe befördern Landfiguren, Einkesselung schlägt Gegner, Axtträger kann den Jarl besiegen. Vollständige aktuelle Regeln im Spiel. Testentscheidungen: Schiffe drehen kostet einen Zug, Axtaufnahme automatisch, fallengelassene Äxte neutral, Drachenangriff separat, Verrat nur an Land, beide Spezialfiguren werden bei Verrat ersetzt. Keine KI oder Online-Funktion. Balance nicht validiert.

## Tests
`node --test tests/engine.test.cjs`

## Android-App
Eigenständige Android-App mit Paketkennung `de.donnerfaust.axtundklaue`, lokal eingebettetem Spiel und eigenem Launcher-Symbol. Android 6.0 oder neuer. Keine Internetberechtigung in dieser Alpha. Build über GitHub Actions (Android APK), APK als Artifact und nach erfolgreichem Main-Build als Vorabrelease. Lokal: JDK 17, Android SDK 35, Gradle 8.9, `gradle -p android :app:assembleDebug`.

Die erste Test-APK wird ohne dauerhaften Schlüssel mit einem Debug-Schlüssel signiert. Vor regulären Updates muss ein eigener dauerhaft gesicherter Signaturschlüssel über GitHub-Secrets eingerichtet werden (AXT_KEYSTORE_BASE64, AXT_SIGNING_PASSWORD, AXT_SIGNING_ALIAS, AXT_SIGNING_KEY_PASSWORD). Debug- und Release-Signaturen sind nicht austauschbar. Cloudflare D1 ist noch nicht aktiv; Online-Spiele folgen separat.

## Alpha 0.1.1
Originaler Studio-Ladebildschirm aus Mafivera (Hintergrund, Schrift, Dauer 2400 ms; Spielname angepasst; keine Mafivera-Alterswarnung). Hauptmenü: Singleplayer und Multiplayer als klar markierte noch nicht verfügbare Modi, Private Partie mit lokalem Duell, funktionierende Einstellungen für Koordinaten und Zugmarkierungen, Credits. Android-Zurück-Taste und Hauptmenü-Schaltfläche führen aus dem Spiel ins Menü. Keine Änderung der Spielregeln.

## Alpha 0.1.2
Dreidimensionales Brett mit eigener offlinefähiger Canvas-Projektion aus 3D-Geometrie. Steinfiguren mit farbigen Helmen, Schilden und Hemden; neutrale Spezialfiguren weiß an diesen Stellen. Drachen und Äxte haben dezente Besitzringe, Schiffe farbige Schilde. Kamera um 90 Grad drehbar, Neigung umschaltbar, 2D-Ausweichansicht. Spiellogik und 15×15-Aufstellung unverändert. Modelle sind bewusst stilisiert; keine fotorealistischen Steintexturen. Gerätetest ausstehend.

## Alpha 0.1.3: APK-Updates
Beim Start prüft die native App im Hintergrund die veröffentlichten GitHub-Releases. Nur Releases mit Update-Manifest, höherer Version und dauerhafter Release-Signatur werden angeboten. Download, SHA-256, Paketname, Versionscode und installierte Signatur werden geprüft; Android bestätigt die Installation. Offline bleibt das Spiel nutzbar. Ohne dauerhaftes Signaturschlüsselpaar wird eine Debug-APK nur als Workflow-Artefakt erzeugt, nicht als neues öffentliches Update veröffentlicht. Die erste dauerhaft signierte Version erfordert ggf. einmalige Neuinstallation. Vier AXT_SIGNING-Secrets/Keystore wie oben erforderlich. Kein echter Gerätetest bisher.

## Alpha 0.1.4
Neuer Client mit lokalem Profil vor dem Menü, Matchauswahl, Profilstatistik, Sammlung und kosmetischen Freischaltungen. Lokaler Profilbesitzer spielt Blau. Sieg 60 EP, Remis 45 EP, Niederlage 30 EP, 100 EP pro Level. Eine Partie wird nur einmal gewertet, Profile und ihre Spielstände werden lokal getrennt gespeichert. Gastfortschritt nur in der Sitzung. Keine Online-Authentifizierung oder verifizierte Rangliste. Illustrativer SVG-Sturmhintergrund; Blitze abschaltbar. KI/Online noch nicht spielbar. Alter allgemeiner Spielstand bleibt im Speicher, wird nicht automatisch einem neuen Profil zugeordnet. Permanente APK-Signatur weiterhin Voraussetzung für öffentliche Updates.

## Alpha 0.1.5 – Nordische Hochformat-Lobby
Das vom Nutzer freigegebene Menübild wird als komprimierter Ausschnitt der beiden Wikinger am Spielbrett eingebunden (keine statischen, vorgerenderten Profiltexte oder Schaltflächen). Echte dynamische Profilwerte, sechs Menükacheln inkl. Clans, Freunde und Einstellungen im Kopfbereich; großer Match-Button am unteren Rand. Erst nach Match starten erscheinen Singleplayer, Multiplayer und Private Partie. Lokales Duell unter Private Partie. Online-Clans, Rangliste, Freunde, KI und Online-Partien sind noch nicht angeschlossen. Missionen zeigen lokale Meilensteine; Belohnungen die bestehenden kosmetischen Level-Freischaltungen. Das Spielregelwerk bleibt unverändert. APK-Veröffentlichung benötigt weiterhin dauerhaftes Signing.

## Alpha 0.1.6
Offline-Singleplayer gegen KI (leicht: Auswahl unter fünf bewerteten Zügen; normal/schwer: begrenzte Zweizug-Vorausschau), Spieler Blau, KI Rot. Getrennte gespeicherte Partien für KI und lokales Duell, gemeinsame EP und kosmetische Freischaltungen. Computerzüge pausieren außerhalb der Partie. Keine Änderung der Spielregeln und APK-Signierung. Online-Spielserver, Konten, Clans und Freunde stehen aus.

## Alpha 0.1.7 – Live-Inhalte
Die Basis-App prüft beim Start das HTTPS-Manifest des festen GitHub-Releases `game-content`. Neue Spielinhalte werden als vollständiges ZIP geladen, mit SHA-256 und Dateigröße geprüft, sicher in den privaten App-Speicher extrahiert und atomar aktiviert. Bei fehlendem Netz oder Fehler startet der zuletzt verfügbare Stand; bei Zeitüberschreitung wird eine später fertiggestellte Version erst beim nächsten Start verwendet. Der WebView-Ursprung bleibt gleich, sodass lokale Profile und Spielstände bei normalen Inhaltsupdates erhalten bleiben. Das APK-Workflow veröffentlicht Live-Inhalte auch ohne APK-Signaturschlüssel. Native Änderungen benötigen weiter ein signiertes APK-Update. Die alte Alpha muss einmalig durch die neue Basis-App ersetzt werden. Die Inhaltsprüfung stützt sich auf HTTPS und den vertrauenswürdigen GitHub-Release-Kanal, nicht auf eine separate kryptografische Publisher-Signatur. Gerätetest ausstehend.

Native Revision ist getrennt von Spielversion und Android versionCode: `android/native-revision.txt` nur erhöhen, wenn eine Änderung der nativen Android-Hülle wirklich eine Installation erfordert. Alle normalen Inhaltsupdates werden unabhängig davon automatisch geladen; auch eine neu gebaute APK derselben Native Revision löst keinen Installationsdialog aus.

## Alpha 0.1.8 – Brettdarstellung
Der Brettsockel wird vor sämtlichen Spielfeldern gezeichnet und nicht mehr gemeinsam mit ihnen nach Tiefe sortiert. Landflächen besitzen nur an Küsten sichtbare Seitenflächen. Die Kamera berücksichtigt die vollständige Brettgeometrie und Figurenhöhe. Regressionstests prüfen die sichtbaren Mittelpunkte aller 225 Felder in vier Blickrichtungen und zwei Neigungen. Reines Inhaltsupdate, Native Revision unverändert.

## Alpha 0.1.9 – 3D-Kamera und Modelle
Zwei Ansichtsschalter (3D, 2D); Plus/Minus im 3D-Brett, 100–400 % Zoom, Verschieben per Ziehen im Zoom. Pinch im vergrößerten Brett, Ctrl/Mausrad auf Desktop. Ein Drag führt keinen Spielzug aus. Bei ausgewählter Figur zoomt Plus auf ihre Position. Massivere Steinmodelle mit Reliefs, Schildrand und Nieten; Drachenschwingen, Speerspitzen und Schiffssegel haben Dicke. Passagiere werden als kleine räumliche Figuren an Bord angezeigt; freie Äxte auch auf besetzten Feldern. Software-3D-Projektion auf Canvas, keine WebGL- oder Fotorealismus-Zusage. Native Revision und Regeln unverändert. Gerätetest ausstehend.

## Alpha 0.1.10
Entladen in 2D und 3D: eigenes Schiff mindestens 450 ms halten und loslassen, Figur im Besatzungsdialog wählen, markiertes angrenzendes freies Landfeld antippen. Kein Landplatz: Figur nicht auswählbar. Kurzes Antippen des Schiffs erlaubt weiterhin Schiffsbewegung und Zugang zur Besatzung. Ziehen löst keinen Zug aus. Zoom unter dem Brett statt über Feldern; Pinch auch bei 100 %. Verbesserte Steinmodelle mit gerundeten Formen, Gewandfalten, Umhängen, Schiffsschnitzereien und Drachendetails. Weiterhin stilisierte Polygonmodelle. Keine Änderung der Spielregeln oder nativen Basisrevision.

## Alpha 0.1.11
Full-width board, terrain shading with procedural wave, shoreline foam, moss/rock texture and separate grid lines. Taller and wider stone meshes, full-board fit retained. Set animation for moves/boarding/disembark/rotation, sailing lift reduced, respects reduced motion. Special actions preview and explicit buttons, legal cell picking before overhanging meshes, ownership/axe feedback. Original neutral capture rule (Jarl + warrior, sacrifice) and axe pickup rule retained. No native change; device visual verification pending.

## Alpha 0.1.12 – Vollbildpartie
Die gesamte WebView steht dem Spielfeld zur Verfügung (kleine Kopfzeile mit Zug, 3D/2D und Hamburger-Menü, Fußzeile mit Zoom und Status). Standardkamera füllt den Bildschirm weitgehend und lässt sich verschieben; 100 % zeigt das vollständige Brett. 2D-Raster bleibt quadratisch und lässt sich in beide Richtungen scrollen. Spielverlauf, Aktionen, Besatzung, Spezialzüge, Regeln, Hauptmenü, neue Partie und Aufgabe/Remis in einem separaten seitlichen Dialog. Android-Zurück schließt zunächst den Dialog. Keine Spielregel- oder native Änderung.

## Alpha 0.1.13 – Historische Tafl-Spielsteine und Grafikoptimierung
- Gedrechselte, flachbasige, rundliche/kegelförmige Stein-/Knochen-Spielsteine, gekrönter Jarl; nur der Sockel trägt die Parteifarbe. Historisch inspiriert, keine exakten Repliken; Drache, Schiffe, Axt und Sonderfiguren sind eigene Spielelemente. Referenz: National Museum of Ireland, https://source.museum.ie/en-IE/Collections-Research/Irish-Antiquities-Division-Collections/Collections-List-%281%29/Viking/The-Ballinderry-gaming-board
- Foto-Texturen: Poly Haven Aerial Grass Rock (Rob Tuytel), Rock 3, CC0, https://polyhaven.com/a/aerial_grass_rock und https://polyhaven.com/a/rock_3; Ocean water surface, Florence Lilly, gemeinfrei, https://commons.wikimedia.org/wiki/File:Ocean_water_surface.jpg. Build lädt JPEG-Assets, paketiert sie lokal, keine Bildrequests beim Spiel. Wasserfoto wird auf Wellen beschnitten und eingefärbt. Felsige Zentralinsel, grasbewachsene Außeninseln, Küstenrelief und separate Rasterlinien. Exakte begehbare Felder unverändert.
- Canvas-Renderer: statische Gelände-Atlas-Textur, wiederverwendbare gerenderte 3D-Modell-Sprites mit Alpha-Picking, gecachte Bodengeometrie. Kamera und Animation verwenden nur Bildtransformationen. KI mit kooperativen Zeitabschnitten und Abbruch bei Verlassen/Neustart. Kein garantierter FPS-Wert; Gerätetest offen.

## Alpha 0.1.14
Replaces turned pegs with compact carved Viking statues based on the supplied Hnefatafl reference: helmet, mail hood, cloak, engraved shield, larger crowned Jarl; only the base ring indicates allegiance. Continuous photo-composited world texture with rounded shores, coastal foam, photographic stone/grass, baked relief shadows. Original five islands and 225 legal cells unchanged; land grid overlaid, water navigation marked by small dots. Map and models remain cached; no new native requirement. 2D uses the same baked map. Source photos remain credited above. This is a photo-textured rendered landscape, not a photographic scan of an actual island.

## Alpha 0.1.15 – Drei frei geformte Inseln
Die Landschaft wird aus drei kontinuierlichen, unregelmäßigen Küstenkurven erzeugt, unabhängig vom Raster. Das 15×15-Raster bestimmt keine Inselkonturen mehr; Land- und Wasserfelder werden aus den Kurven abgeleitet. Grasbewachsene Startinseln, felsige Mittelinsel mit Drache, Verräter und Komplize. Startschiffe und Truppen bleiben legal, Grundregeln unverändert. Alte Fünf-Insel-Partien können nach Bestätigung archiviert und durch eine neue Partie ersetzt werden; Profilfortschritt bleibt. Keine native Änderung.

## Alpha 0.1.16
Restores the original five island arrangement and exactly the original 225-cell land/water classification, including separate islands for the traitor and accomplice. Natural coastline contours retain original cell centres. One subtle seamless calm-sea texture under transparent islands and coastal shallows replaces the mirrored storm-photo background; no visible rectangular seam. Both 2D and 3D use the same local materials. Existing three-island matches are archived on confirmed new match; no change to progression or rules. Visual check on device pending.

## Alpha 0.1.17 – compact live delivery
The full-resolution island layer is encoded as transparent WebP and unused source textures are excluded. The same calm sea and five-island layout remain. CI checks the content manifest, expected assets and a maximum 800 kB package size before publishing. Live content is published before Android compilation, preserving the existing protocol 1 and revision numbering. This mitigates startup timeout/download issues without requiring a new APK. Device-side cause of previous update failure is not confirmed.

## Alpha 0.1.18 – sichtbare Updateabfrage
Native revision 2: startup checks only metadata, displays installed and available version and size, requests approval before downloading, shows percentage, validates SHA-256 and activates atomically, then opens new game version after confirmation. Retry/offline choices on failure; no silent twelve-second fallback. Local WebView origin and profiles unchanged. Requires one native APK update from older launcher. Android package signing must match; unsigned test builds cannot guarantee in-place upgrade.

## Alpha 0.1.19
Natural curved asymmetric dragon and skerry coastlines, including bay and cape. Starting islands and all legal tile centres unchanged; existing matches retained. Portrait camera fills available height with a steeper viewpoint; horizontal pan and full-board zoom-out remain available. No native revision change.

## Alpha 0.1.20
Original procedural stone-on-stone sound: dry short scrape followed by a heavy landing clack, generated locally with three variations and cached audio buffers. Plays only after successful move/disembark (human or AI), in both views; no ship sounds or menu clicks. Effect volume 0–100% and preview in settings. No new native APK revision or third-party audio dependency.

## Alpha 0.1.21
Removes all intentional impact and periodic click sounds. Uses short continuous friction excerpts from Bini_trns, 'Stone scratching over rock (close up), continuously, H6.wav', https://freesound.org/people/Bini_trns/sounds/354100/ (CC0). Public preview is processed at build time into three 330ms snippets with even energy and soft fades. If preview unavailable, a non-tonal continuous filtered-noise scrape is bundled instead (CI warning). All audio remains local; existing sound trigger and volume retained.

## Alpha 0.2.1 – Gleichwertige Heere und Seekampf
Neue Partien: je ein Jarl, Drache, Verräter, Komplize, vier Krieger, Langschiff, Königsschiff und Kriegsaxt. Keine neutralen Sonderfiguren in der neuen Startaufstellung. Bestehende Partien behalten ihre Figuren. Schiffsstärke = 1 + Besatzung. Ein stärkeres Schiff kann ein direkt benachbartes schwächeres Schiff in einem Angriffszug versenken. Mindestens zwei benachbarte Schiffe versenken ein gegnerisches Schiff automatisch, wenn ihre Gesamtstärke höher ist; ein Langschiff zählt nur einmal. Bei Gleichstand kein Einzelangriff. Drachen versenken Schiffe unabhängig von der Stärke. Schiff, Besatzung und mitgeführte Äxte gehen verloren; Jarlverlust beendet die Partie. Landkampfregeln unverändert.
## Alpha 0.2.3 – Nordische Landschaft
Detailreiche isometrische Bildobjekte (WebP-Atlas, transparente Texturen) werden als tiefengeprüfte Flächen in die vorhandene WebGL-Landschaft eingebunden. Die Darstellung verwendet unverändert die 225 Felder, Inselkonturen, Bewegungen und Sichtregeln. Das Treffergebiet entspricht der projizierten Bildfläche und transparenten Pixeln. Eigene Rollen und Parteifarben sind an kleinen Markierungen erkennbar, Schiffsfelder und Ausrichtung bleiben sichtbar. Schiffe und Figuren sind in der 3D-Ansicht Sprites mit fester Perspektive, keine vollständig von allen Seiten modellierten Figuren; die klassische Canvas-Ansicht bleibt als Fallback. Der Landschaftsblick im Querformat ist flacher als im Hochformat. Detaillierte Dekorationen ändern die taktischen Geländearten nicht. Native Revision bleibt unverändert. Android-Leistungsprüfung steht aus.

## Alpha 0.2.4 – Licht und Küste
Die Küsten erhalten unterbrochene, windseitig variierende Brandungsbögen, unterschiedlich große Felsgruppen und ruhigere Zwischenräume. Der vorhandene GPU-Renderer berechnet eine 256×256-Schattenkarte aus statischer Landschaft und sichtbaren Figuren, mit weichem Kontakt- und Richtungsschatten; bei unveränderter Figurenstellung wird sie nicht erneut hochgeladen. Die Rollenmarken sind runder und dezenter, Figurenproportionen harmonisiert. Unter der Karte können eigene Figuren direkt ausgewählt werden (wiederholtes Antippen wechselt zwischen gleichartigen Einheiten); nicht am Zug befindliche Parteien sind gesperrt. Es werden keine verdeckten Gegner angezeigt, die Regeln und Native Revision bleiben gleich.

## Alpha 0.2.5 – Jarle und Waldtarnung
Jarle verwenden eigene detailreiche nordische Heerführer-Sprites in Blau und Rot anstelle beweglicher Wachtürme. Die Wachtürme bleiben ausschließlich als Landschaftsdekoration (und haben keine neue Spielfunktion). Konturen im Wald werden aus der Alpha-Silhouette der sichtbaren Figur berechnet, in Parteifarben oberhalb der Bäume gezeichnet und für WebGL sowie Canvas bereitgestellt. Verdeckte gegnerische Figuren erhalten keine Kontur; die bestehenden Sicht- und Bewegungsregeln bleiben unverändert. Art-Quelle: eigens generierte transparente Jarl-Miniaturen, integriert in den bestehenden Atlas.

## Alpha 0.2.6 – Begrenzte Waldtarnung
Krieger, Verräter und Komplizen erhalten beim Betreten des Waldes oder bei Spielbeginn im Wald drei Tarnrunden. Jede vollständig ausgeführte gegnerische Aktion (auch mit einer anderen Figur) reduziert die verbleibende Zeit um eins. Nach der dritten gegnerischen Aktion ist die Figur bis zum Verlassen des Waldes sichtbar. Direkt angrenzende Gegner decken sie schon vorher auf; ein Zug zwischen Waldfeldern erneuert die Tarnung nicht. Erst ein Zug, der außerhalb des Waldes oder an Bord endet, und ein späterer Eintritt gewährt eine neue Frist. Alte Spielstände ohne Tarnzeit erhalten einmalig drei Tarnrunden ab ihrem nächsten Zug; die Frist wird mit dem Spielstand gespeichert. Die Stellungswiederholung berücksichtigt die verbleibende Tarnzeit. Die gemeinsame Regelengine wird offline, von der KI und serverseitig in Lobbys angewandt. Die Anzeige unter der Karte nennt die verbleibende Tarnzeit ausgewählter Figuren.

## Alpha 0.2.7 – News
Eigenständige, responsive News-Ansicht im dunkelblau-goldenen Spielstil. Ein eigens erzeugtes nordisches Rabenbanner (WebP, 1200 × 480) ergänzt die bestehende Menügestaltung; es ist eine Menüillustration, kein Spielrenderer-Screenshot. Die veröffentlichten Meldungen kommen weiterhin ausschließlich vom bestehenden Donnerfaust-Interactive-News-Endpunkt. Neueste Einträge stehen oben; bei langen oder älteren Meldungen lassen sich vollständige Texte aufklappen. Datumsanzeige nutzt Europe/Berlin, Text wird sicher als Klartext dargestellt. Erfolgreich geladene Meldungen werden lokal gespeichert, bei Verbindungsfehlern mit sichtbarem zuletzt geladenem Stand angezeigt; leere Meldungslisten werden von Fehlerzuständen unterschieden. Manuelles Aktualisieren und Abbrechen beim Verlassen der Seite. Spielregeln und übrige Menüpunkte unverändert.

## Alpha 0.2.8 – Spielerprofil
Eigenständige responsive Profilansicht mit eigens generierter Langhaus-Kulisse (WebP, 1350 × 450), dem tatsächlich ausgerüsteten Wappen, Titel, Rahmen und Banner. Level, Gesamt-EP, Fortschritt, nächste Levelbelohnung, Silberbestand sowie lokale Partien/Siege/Niederlagen/Remis und Siegquote werden aus vorhandenen Profildaten dargestellt. Die lokalen Spielstatistiken sind ausdrücklich keine serverseitig verifizierte Ranglistenstatistik. Die letzten fünf Partien werden direkt angezeigt, bis zu 25 weitere aus der vorhandenen Historie lassen sich aufklappen. Sammlung und Belohnungen sind direkt aufrufbar; bestehende Abmeldung bleibt erhalten. Der Profilbildschirm übernimmt erfolgreiche vorhandene Wallet-Synchronisierungen automatisch, ohne zusätzliche Serverabfragen. Keine Änderung an Speicherformat, Spielfortschritt, Spielregeln oder nativer APK-Revision. KI-generierte Kulisse, kein Gameplay-Screenshot.
