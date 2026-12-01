# Læria: direkte inngang til bildejakten

Scope approved 1 December 2026: after selecting a game the first screen must be playable, with any scene selection optional. Include this rule in future play-through QA.

- Norsk → Finn ordene and Engelsk → Find the Words go immediately to the picture and six words. Resume the last scene per language or start in Putehytta. Resume partial finds and preserve all completed-round marks. Enter a new playable round if the last one is finished.
- «Bytt bilde» opens the optional scene chooser. Back from that chooser restores the active round; Back from the game returns to the subject.
- English uses separate Find the Words and Word Hunt signs in the existing five-sign rail, with distinct enamel pictograms. No intermediate Ordlek menu in the trial.
- The ordinary entry stays unchanged until launch. Use ?app=laria&bildejakt=prototype to test. No changes to locked image bytes or HverdagsOss.
- Verified in Chromium through both ordinary in-app subject routes with the opt-in enabled: resume after a find, switch scene, back from game, both English routes. Browser viewports 320×568, 667×375, 820×1180 all had five tappable English signs (at least 44 CSS pixels high) and showed both games without vertical overflow. This is emulation, not physical iOS validation. The latest build still requires physical iPhone/iPad verification and exact release CI before production.
