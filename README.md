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
