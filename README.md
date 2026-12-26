# Stryn utfor-challenge

Åpne `index.html` i en nettleser for å spille. Spillet fungerer uten nettverk. Bruk piltaster eller A/D på datamaskin, og dra eller bruk pilknappene på mobil.

Grafikken bruker Three.js og WebGL 2 med lys, skygger og prosedyregenererte overflater. Figurene og omgivelsene er stiliserte, ikke fotorealistiske. Når WebGL 2 ikke er tilgjengelig, brukes en enklere Canvas-versjon. Personlige rekorder lagres lokalt i nettleseren når lagring er tilgjengelig.

## Utvikling

Installer byggavhengighetene med `npm ci` og kjør `npm run build` etter endringer i `src/`. Dette bygger en selvstendig `index.html`; den trenger verken Node.js eller en server for å spilles. `npm run build:debug` bygger en uminifisert versjon.

Kjør `npm test` for testene av fallanimasjonene.

Three.js distribueres under MIT-lisensen. Lisensen er inkludert i den genererte HTML-filen.
