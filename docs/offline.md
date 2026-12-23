# Offline packs

`packs.js`, `sw.js`, `data/packs/*.json` (built by `editor/packs.py`; `--check` fails when they are out of date).

Each pack has its own cache, `dq-pack-<id>`, which releases do not clear. Files are keyed by content hash. An update downloads only changed files, and old files go only when the new set is complete, so the last complete pack always works.

- `gsl` (3.5 MB) saves itself the first time the course opens, without a prompt. It does not start in data-saver mode, and never returns after a student removes it.
- `gross` (16.5 MB) and `micro` (30 MB) start only from Settings, Storage & Downloads. Where the browser reports the connection, mobile data is refused while "Wi-Fi only" is on. A finished pack takes corrections under 2 MB by itself.
- Practical stations in caches of earlier versions are deleted on activation, so a withdrawn station cannot come back offline.
- Removing a pack never touches answers, cards or attempts. There is no server copy of the study record.
