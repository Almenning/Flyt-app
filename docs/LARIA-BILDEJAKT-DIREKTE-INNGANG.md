# Læria: direkte inngang til bildejakten

Scope approved 1 December 2026: after selecting a game the first screen must be playable, with any scene selection optional. Include this rule in future play-through QA.

- Norsk → Finn ordene and Engelsk → Find the Words go immediately to the picture and six words. Resume the last scene per language or start in Putehytta. Resume partial finds and preserve all completed-round marks. Enter a new playable round if the last one is finished.
- «Bytt bilde» opens the optional scene chooser. Back from that chooser restores the active round; Back from the game returns to the subject.
- English uses separate Find the Words and Word Hunt signs in the existing five-sign rail, with distinct enamel pictograms. No intermediate Ordlek menu in the trial.
- This draft defaults to the exact direct route for validation. Keep the ordinary app unchanged until physical iPhone/iPad validation and the release quality gate pass. The classic fallback remains opt-in via `?app=laria&bildejakt=classic`. Locked image bytes and HverdagsOss are unchanged.
- Verified in Chromium through both ordinary in-app subject routes with the opt-in enabled: resume after a find, switch scene, back from game, both English routes. Browser viewports 320×568, 667×375, 820×1180 all had five tappable English signs (at least 44 CSS pixels high) and showed both games without vertical overflow. This is emulation, not physical iOS validation. The latest build still requires physical iPhone/iPad verification and exact release CI before production.

- After six finds the selected troll appears inside the painting with localized congratulations. One action starts the next round, or the next picture after the last round. Spoken praise uses the local language and respects the sound preference; the visible message always works.

## Publiseringskandidat 2. desember

- Eier bekreftet den etterspurte testen i fysisk Safari på iPhone og iPad i samtalen 2. desember. Dette er eierens bekreftelse, ikke en separat enhetstest utført av utvikler.
- Privat testversjon 5, kildecommit `4ca516935d9c470db16ff6f8360cd139c836977b`. Selve spillets JavaScript, kontrast-CSS og de tre motivene skal være byte-identiske med testversjonen. Publiseringskandidaten beholder produksjonsversjonen av Kloden og Trollbutikken.
- Vanlig inngang bruker bildejakten uten testparameter. `bildejakt=classic` beholdes kun som eksplisitt vei tilbake; eksisterende lagringsnøkler endres ikke.
- Motivbiblioteket med 30 motiver er en separat utvidelse og omfattes ikke av denne godkjenningen.
