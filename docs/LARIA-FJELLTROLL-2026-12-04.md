# Fjelltrollene: Runa og Iver

The product owner commissioned and accepted the depicted Runa and Iver as additional alternatives for pupils in grades 5–7 on 4 December 2026. The source illustration was delivered in that conversation. The two production assets are separate cutouts, not a new landscape or a replacement for the three original companions.

| Asset | Canvas | SHA-256 |
| --- | --- | --- |
| `laer-litt-mer/assets/fjelltroll/runa-v1.webp` | 512 × 1024 RGBA | `c4bb9ecbd6597b6a9ee2a7ab73e1de7a3e834273248c54f8b666317a84c3a97c` |
| `laer-litt-mer/assets/fjelltroll/iver-v1.webp` | 512 × 1024 RGBA | `183667f4a466ab280e5c7f517c05d8af1b96ccc99bfec8abf6aa49d387637aa8` |

- The chooser opens without automatically changing a child's existing companion. Grades 5–7 also see the alternatives during setup, after selecting a grade. The shared chooser retains the three original options.
- The optional `profile.fjelltroll` field is scoped to the child's actual grade. The compatibility field `profile.tallvikaTroll` remains an original identity for older versions. Selecting an original clears the optional choice. No migration of learning history.
- The illustrations use existing TrollActor gestures and screen placement; no new voice or gameplay branch. All scene backgrounds and original companion asset bytes are unchanged.
- Browser evidence is produced by `tests/laria-fjelltroll.playwright.js`. A real-device or child session is not implied by browser emulation.
