# Delstater i USA i Kloden

Velg USA i **Globus** eller **Kart**, og trykk **Delstater i USA**. Den samme
kartvisningen åpner i begge. Den viser de 48 sammenhengende delstatene og har
egne utsnitt for Alaska, Hawaii og det nordøstlige området rundt Washington,
D.C. Søk gjerne på norsk navn, engelsk navn eller tobokstavskode. Washington,
D.C. vises som et føderalt distrikt, ikke som en 51. delstat. Delstaten
Washington er en egen oppføring ved Stillehavet.

Kartgrensene er forenklet fra [U.S. Census Bureau sine kartdata for 2025](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.2025.html),
1:20 000 000. Det opprinnelige arkivet
[`cb_2025_us_state_20m.zip`](https://www2.census.gov/geo/tiger/GENZ2025/shp/cb_2025_us_state_20m.zip)
har SHA-256 `9340b6d995e971b2b4230518f4fa85e6cd9e7fe6811afabc90a6a8b1191530f6`.
Det lokale uttrekket inneholder 50 delstater og Washington, D.C. Alle navn,
ringer og koordinater er sammenlignet med kildearkivet (koordinatavvik mindre
enn 0,0001°). Ingen ekstern kartforespørsel er nødvendig for delstatsgrensene.

Dette er en lokal utforskning uten kontodata, lagring av læringsprogresjon eller
endringer i de øvrige landenes kart. Verifiser de to startveiene, berøring,
søkeliste, utsnitt og retur ved hjelp av
`tests/laria-usa-states.playwright.js` i Chromium og WebKit. Nettleseremulering
er ikke verifisering på en fysisk iPhone eller iPad.

Bare den synlige prikken velger Washington, D.C. på kartet. Nærliggende
trykk velger delstaten under fingeren, ikke et usynlig felt rundt prikken.
Listen har et større trykkmål for hovedstaden. Nettlesertesten prøver
Maryland og Virginia ved siden av prikken, selve prikken og søk på
`WA` og `Washington DC` fra begge kartinnganger.

## Innbyggertall

Delstatskort viser et anslag for 1. juli 2025 fra
[U.S. Census Bureau](https://www.census.gov/newsroom/press-kits/2026/national-state-population-estimates.html).
Verdiene er hentet fra `POPESTIMATE2025` i `NST-EST2025-ALLDATA.csv` (SHA-256
`92188e29cb0a67dcf95afa7d6c47359409782f086478b70ea4128eb70e223ca9`),
koblet på FIPS-kode med uavhengig kontroll av navnet. De 50 delstatene og
Washington, D.C. summerer til folketallsanslaget for USA; Puerto Rico er
ikke med i denne summen. D.C. er et føderalt distrikt, ikke en delstat.
Kartet laster tallene lokalt; ingen befolkningsforespørsel sendes fra appen.
