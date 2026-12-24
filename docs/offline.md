# Offline, downloads and installation

`packs.js`, `sw.js`, `data/packs/*.json` (built by `editor/packs.py`; run it after any change of a question file, `--check` fails when the lists are out of date).

## What is saved, and when

1. The app itself, on the first visit (`CORE` in `sw.js`).
2. Published corrections and withdrawals (`pub.js`), always before any download.
3. The questions of the chosen class and semester, one pack for each course (`q-<course>`), and Ghanaian Sign Language for first-year semester one. They save themselves on any connection: 8 to 10 MB before compression for a second-year student, about a quarter of that over the network.
4. The specimen photos (`gross` 16.5 MB, `micro` 30 MB), by themselves on Wi-Fi only. "Large downloads on Wi-Fi only" in Settings opens mobile data. Where the browser does not say what it is connected to (every iPhone, most computers) Home asks once.

Nothing starts by itself with Data Saver on, in the app or in the browser. Data Saver also turns decorative movement down. A pack that was removed never returns by itself. Breakdowns are saved by the reader: opened chapters by themselves, all of them with its own button.

## How a pack stays correct

Each pack has its own cache, `dq-pack-<id>`, that releases do not clear. Files are keyed by the first 12 letters of their SHA-256, and a file whose content does not match is not kept. An interrupted download continues with what is missing. An update fetches only changed files, and old files go only when the new set is complete, so the last complete pack always answers. The list (`./manifest`) is written last.

Question files are read from the pack first, so a pack is never half old and half new. `lastCopy` in `sw.js` is the fallback for a phone that has not finished yet. Practical stations in caches of earlier versions are deleted on activation, so a withdrawn station cannot come back.

When there is no room, downloads stop for an hour with one message, and everything already on the device keeps working. Photos do not start by themselves with less than 150 MB free.

Removing a pack never touches answers, cards, attempts or events waiting to be sent: those are in localStorage and are not files.

## Installation

`manifest.webmanifest`: name, icons, standalone window, shortcuts and screenshots. The install offer appears on Home after ten answered questions, never beside another question (`setupInstall` in `app.js`), and always in Settings. Microsoft Store: `docs/microsoft-store.md`.

## Tests

`tests/offline.py` (every first-year course without a connection), `tests/packs.py` (interruption, update, removal, stale stations), `tests/downloads.py` (wrong file, Wi-Fi rules, iPhone question, Data Saver, full device, update, cold restart on a slow phone, session closed midway). Reconnection without double XP and account separation: `tests/online.py`.

Browsers can clear the storage of a site that is not installed and not used for a while. The app asks nothing about this; installed apps are kept longer.
