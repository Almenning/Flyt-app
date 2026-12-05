# Flaggjakten og Hovedstadsjakten

Nordlysleiren viser Kloden og to selvstendige jakter. Den eksisterende Land og flagg-motoren forblir tilgjengelig fra eldre ruter slik at tidligere lagret fremgang, bokmerker og øvrige geografifunksjoner ikke nullstilles. Det finnes ikke et ekstra parallelt skilt for den.

## Spilleflyt
- Flaggjakten: se et flagg og velg land, velg flagget til et navngitt land, skill mellom lignende flagg og finn landet på kartet der konturene støtter oppgaven.
- Hovedstadsjakten: postkortene lar elever oppdage land og hovedstad før første øvelse. Trykk eller bruk tastatur for å koble land og by, velg riktig land/by og finn vertsbyen blant kartpunktene der kilden støtter presis plassering.
- Valgt skogstroll introduserer, gir faglige hint og støtter ved nytt forsøk. Oppgaven er lesbar uten lyd, og bevegelse følger nettleserens innstilling.
- Deler geografisk katalog med Kloden, men bruker separat fremgang for Flaggjakten og Hovedstadsjakten. En vanlig runde omfatter åtte spørsmål. Start i Norden og åpne neste område etter minst seks riktige på første forsøk uten hint. Feil stenger ikke runden; repeter relevante spørsmål senere. Bevar økt ved å gå ut eller laste om. Ved blokkert lagring vises varsel.
- Datakatalog: 166 land, 56 verifiserte bypunkter, åtte oppgavetyper totalt. Ikke bruk omtrentlig bypunkt når ikke kilden/landkonturen stemmer. [Kilder og lisens](LARIA-GEO-HUNT-SOURCES.md).

## Test og publisering
- Kjør hele prosjektsuiten med npm run test:node. Datakontroll og motortest: node --test tests/laria-geo-hunt*.test.cjs.
- Læria Geo Hunts i Actions tester begge spill via ekte Nordlysleiren-skilt, faktisk avbrudd/gjenopptakelse med profilen, fullføring, feil/hint, kart, 44 px mål og tilbake til både skilt og Kloden. De representative formatene dekker iPad stående/liggende, iPhone stående/kompakt liggende og desktop, Chromium + WebKit.
- Nettlesertester og bildebevis er ikke fysisk iOS- eller læringseffekttest. Vanlige prosjektkrav for publisering gjelder fortsatt. Ingen avhengighet til parallelle kandidater for USA eller globus.
