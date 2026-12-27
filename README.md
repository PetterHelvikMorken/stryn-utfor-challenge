# Stryn utfor-challenge

Åpne `index.html` i en oppdatert nettleser for å spille uten nett. Velg en av de 24 skiløperne og styr med piltastene eller A/D på datamaskin. På mobil kan du dra med fingeren eller holde inne pilknappene.

Følg svingene ned den 888 meter lange løypa. Løssnø, skrensing og hindringer bremser deg. Unngå barna som går oppover i klassisksporet til venstre. Personlige rekorder lagres per løper i nettleseren når lokal lagring er tilgjengelig.

## Grafikk og bevegelse

Three.js og WebGL 2 tegner skiløperne og terrenget i 3D. Kameraet følger farten, svingene og høydeforskjellene. Løperne flytter vekten, bøyer knær og albuer, tar seg for ved fall og setter seg opp etter å ha sklidd. Kristian har en egen fallsekvens.

Fjell og himmel er et panorama inspirert av Nordfjord, ikke en nøyaktig gjengivelse av Stryn. Panoramaet, grantrærne og snøen er laget for spillet og ligger som WebP-bilder i `src/`. Bygget pakker dem inn i spillfilen.

Hvis WebGL 2 mangler eller bildefrekvensen blir svært lav, bruker spillet en lettere Canvas-visning med samme løype, kamera og leddbevegelser, men enklere modeller og skygger.

## Utvikling

Installer byggavhengighetene med `npm ci` og kjør `npm run build` etter endringer i `src/`. Dette bygger en selvstendig `index.html`; den trenger verken Node.js eller en server for å spilles. `npm run build:debug` bygger en uminifisert versjon.

Kjør `npm test` for å kontrollere bevegelsene, bakkekontakten og sluttstillingene i begge fallsekvensene.

Three.js distribueres under MIT-lisensen. Lisensen er inkludert i den genererte HTML-filen.
