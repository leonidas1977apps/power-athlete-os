# APEX

<sup>POWERED BY POWER ATHLETE OS</sup>

**Train on your biology.** A private, offline-first operating system that adapts training, fasting, recovery and nutrition to an individual's own biology and day-to-day readiness.

It exists to help self-directed athletes make calm daily decisions from their own data, in a tool they completely own. Four principles: evidence over ego, biology as the baseline, privacy by design and adaptive realism.

It installs to a phone home screen, works offline, and keeps every record on the device. There is no server, account or analytics.

Optional features go online only when you use them: a barcode lookup sends the barcode number to [Open Food Facts](https://world.openfoodfacts.org) (data under the ODbL); photo estimates and document reading send that photo or file to the AI provider you choose (Anthropic, Google or OpenAI) with your own API key, stored only on the device and left out of backups; and the exercise library is downloaded from GitHub.

This repository holds the app only. Logs, scans, lab panels and profile notes live in the phone's storage.

## Publish

GitHub Pages serves `main` / root. The source is in `source/`; the files at the root are the built app.

```bash
sh publish.sh "Build 2: what changed"
```

This runs the tests, rebuilds, commits and pushes. It needs [Node.js](https://nodejs.org) 22 or newer.

First time only: create an empty public repository, run the command above, then **Settings → Pages → Deploy from a branch → main / (root)**.

## Install on a phone

Open `https://<user>.github.io/power-athlete-os/`, then:

- **iPhone (Safari):** Share → Add to Home Screen.
- **Android (Chrome):** ⋮ → Install app.

Open it from the icon and log only there. To add a private profile: **Plan → Backup and restore → Import**.

## Updates

After publishing, open the app and tap **Update now** when it appears. It can take a few minutes for GitHub Pages to serve a new build. The build time is shown under **Plan → Backup and restore**.

Updates never touch your logs. New defaults apply to anything you have not edited in the app; **Reset** under Plan takes the latest version of a section.

## Keep your data safe

- Export a JSON backup weekly. Removing the app or clearing website data for this `github.io` address deletes everything.
- Every app on the same `<user>.github.io` address shares browser storage, so only publish code you trust there.

## Develop

```bash
cd source && npm ci && npm run dev
```

This is a personal log, not medical advice.
