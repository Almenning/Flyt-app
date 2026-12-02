# Kloden v4: publiseringskandidat
Eiergodkjent 1. desember 2026 for publisering. Godkjenningen gjelder Kloden, ikke endringer i andre fag eller en erklæring om fysisk test. Kilden til den godkjente private forhåndsvisningen er `6e0a2f51518d9a8ad63bbe36200d4b2ecc295b12`; bare de Kloden-spesifikke endringene er overført fra forhåndsvisningen.

- Kloden åpner som globus, med separat flatt kart og valgfritt progresjonslag. Valgt land beholdes mellom visningene og ved retur fra landets oppdagelse.
- Landbilletten er én knapp. Oversikt, zoom og landkort tar ulike områder av skjermen.
- Natural Earth Admin-0 1:50m (public domain, https://www.naturalearthdata.com/about/terms-of-use/) brukes til landflater og treff. Naturpreg og relieff er illustrativt, ikke et detaljert høydekart. Låst fagkunst og profilprogresjon er ikke endret.
- Kandidaten er tilgjengelig med `?app=laria&kloden=premium` til eksakt CI og enhetskontroll er verifisert. Den vanlige ruten endres ikke av denne test-PR-en. Før eventuell aktivering må den vanlige ruten inngå i de samme testene.
- Kjørt i privat forhåndsvisning med fem emulerte formater. Dette er ikke Safari på fysisk iPhone/iPad. CI skal teste begge nettleserne, begge oppsett av landkortet og ta skjermbilder. Publiseringsporten er ikke endret; gammel enhetsdokumentasjon må ikke gjenbrukes som bevis på denne kandidaten.

## Godkjent ordinær inngang – 2. desember

Tore godkjente Kloden og ba om ordinær publisering. Denne kandidaten klargjør v4 som standard i Geografi → Kloden. Tidligere visning kan fortsatt testes med `kloden=classic`; dette bevarer et avgrenset tilbakeføringsløp. USA-delstater og den senere lokale fullbredde-iterasjonen er ikke inkludert. Den nye standardinngangen må bestå QA fra vanlig fagmeny. Godkjenning gjelder produkt/design, ikke en attest om fysisk enhet.
