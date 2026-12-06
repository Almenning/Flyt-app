# Kloden: treff og zoom på iPhone

- Reprodusert mot publisert `d5fe0d8d`: På 390 × 660 i WebKit endret landkortet globusens bredde fra 338 til 366 CSS-piksler og flyttet den. Påfølgende trykk på Norge kunne bli stående på Frankrike selv om nettleseren registrerte trykket på lerretet. Lenger stående format flyttet også globusen ved landvalg.
- Globus og landkort har nå fast plass. Trykkposisjonen oversettes fra CSS-mål til samme målesystem som det viste bildet. Korte fingerbevegelser skal ikke rotere globusen, og avbrutt fingerfangst skal ikke blokkere neste trykk.
- Kniping bruker forholdet mellom fingeravstandene og holder det geografiske punktet under midten så langt det er synlig innenfor globusen. Kniping velger ikke et land. Landgrenser, illustrasjoner og kartets egen kode er uendret.
- Ny nettlesertest går fra Hjem via Geografi til Kloden, trykker Frankrike og Norge med nettleserens berøringsinput, sjekker at globusen står stille etter landvalg, trykker zoomknappene, simulerer pinch/avbrudd og åpner Norge i Kartet. Fysisk iPhone er ikke verifisert i denne testen.
