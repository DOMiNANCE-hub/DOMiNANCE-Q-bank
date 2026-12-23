# Sample mode

`sample.html` is the app with a made-up student, for testing content that nobody has approved yet. It is for private builds only: `.vercelignore` leaves `sample.html`, `sample.js` and `sample/` out of every release, and git ignores `sample/`, because this repository is public.

Make a build outside the repository:

`python3 editor/sample.py <new folder> <decks folder> <built reader> [draft chapters folder]`

Then serve that folder and open `/sample.html`.

- **Separate store.** Everything it saves goes under `dqs:` in the session storage of that tab, and into databases named `sample-`. The real record is neither read nor written. Closing the tab ends it.
- **No network.** Only reading files is possible. Reports, sharing to a server, the service worker and saved caches are off.
- **Labelled.** A bar on every page says Sample mode, with Reset and Exit. Draft decks and chapters have titles that start with "Draft:".
- **The approval check is not changed.** Drafts get a stand-in approval in memory only. `data/decks/index.json` stays as it is.
- The badge menu and the friends in it are made up. No other page can give a badge.
- The scripts in `sample.html` must be the same as in `index.html`; the test checks this.

Test: `TEST_BUILD=<folder> python3 tests/sample.py [widths]`. It walks from Home to the Cardiac Cycle Breakdown, its check, cards and questions, opens every draft deck and chapter, and compares the real record before and after.
