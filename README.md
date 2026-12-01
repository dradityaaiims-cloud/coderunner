# CodeRunner

An offline, phone-first timing and documentation aid for adult in-hospital cardiac arrest.

**Live app:** https://dradityaaiims-cloud.github.io/coderunner/

> The physician owner attested on 2026-12-01 that the sources are verified and follow the standard algorithms.
> The app has not been formally validated on real devices. Check it on yours before use.

## Disclaimer

Timing and documentation aid only. It does not replace clinical judgment, institutional protocols, or current
American Heart Association (AHA) guidelines. It is not a medical device.

CodeRunner is an independent project. It is **not affiliated with, endorsed by, or sponsored by the American Heart
Association**. "American Heart Association", "AHA" and related marks belong to their owner and are used only to
identify the guidelines referenced. The code, wording, icon and layout are original.

## Features

- Code timers, 2-minute CPR cycle, epinephrine timer, alerts, metronome, compression fraction
- Algorithm-driven prompts, one-tap logging with its own button for each action, a terminate button on the main screen, dose warnings
- H's and T's and post-ROSC checklists
- Algorithms tab: CodeRunner's own flowcharts for twelve algorithms (the arrest one highlights the current step) with links to the AHA originals, with the CPR and epinephrine timers kept in view. Add your own picture of each chart (or all at once, with files named after the app's titles); pictures stay on your device
- Print report: editable code report (correct or delete entries) with PDF export
- Updates itself: after a new release, open the app online, then close and reopen it
- Works offline once opened. No backend, no accounts; the record stays on the device

Do not enter patient identifiers.

## Install on a phone

- **iPhone:** open the live app in Safari → Share → **Add to Home Screen**.
- **Android:** open it in Chrome → menu → **Install app**.

Open it once while online, then check that it starts in airplane mode.

## Auditing the clinical configuration

Every clinical rule is in [`src/config/acls.ts`](src/config/acls.ts). How each source was read, and what was not
found, is in [`docs/research.md`](docs/research.md).

Each rule has a `source`, a location (`at`), sometimes a `quote`, and a `status`:

| status | meaning |
|---|---|
| `official` | read in a file served by an AHA domain |
| `mirror` | read in a third-party copy of a guideline PDF — check against the DOI |
| `snippet` | seen only as a search excerpt — check against the DOI |
| `derived` | our reading of the algorithm drawing |
| `institutional` | local protocol choice (for example the preset shock energy) |
| `unverified` | no source found, or an app design default |

To audit:
1. Open each source URL and compare every value, then change `status` as appropriate.
2. Replace the local protocol values (`institutional`) with your institution's.
3. Set `GUIDELINE.reviewedBy` and `GUIDELINE.reviewedOn`. Until both reflect a real review, leave them `null`.
4. Run `npm test` and `npm run build`. The tests encode the algorithm paths, so a deliberate rule change needs a matching test change.

The app does not list rule statuses on screen; read them in the config file.

### Reference algorithms

[`src/config/algorithms.ts`](src/config/algorithms.ts) holds the flowcharts, written for CodeRunner from the 2025 AHA charts: check each against the chart named in its `chart` field. AHA artwork is not included
in this repository; do not commit it without written permission.
Each chart screen links to the AHA's own PDF (`url`), which needs internet; when the AHA revises a chart, update its file name there.

For a local copy only, put chart pictures in `private-charts/` (git-ignored), each named after its title in the app. They are
built into that copy. `npm run phone` builds it and serves it to your local network.

## Development

```bash
npm ci
npm run dev     # local server
npm test        # unit tests
npm run build   # type check and production build
```

Pushing to `main` runs the tests and deploys to GitHub Pages.

## Not yet built

Text/CSV export, saved code history, debrief view, practice mode, end-to-end test, accessibility and Lighthouse checks.

## License

[MIT](LICENSE). The licence covers this project's code, not any AHA material.
