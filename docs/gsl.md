# Ghanaian Sign Language I (DRS 159)

`gsl.js` holds the Study pages, the three Q Bank tiles, the simulations, results extras, cards and the Progress section. Questions run in the shared quiz engine in `app.js`; a sign is a typed question with `sign: 1` and a part of kind `strict`.

- **Data:** `editor/gsl.py` builds `data/gsl/*.json` and names the drawings so a file name never gives the meaning. Run `editor/packs.py` afterwards. Faint drawings, unresolved pages, uncertain spellings and eight theory questions are held; the script prints them. Three signs are shown in Study but never asked, because their drawing is identical to another sign's.
- **Learning:** ten new signs (or what is left), then a check. This check is the only place with choices for signs. A lesson marks signs as met and counts once for the day only when its check is finished.
- **Marking:** the same `mark.js` rule as the practicals. A wrong answer that is exactly another verified sign shows both drawings.
- **Simulations:** 23 + 12 in 23 minutes, 92 + 46 in 92 minutes. These are our own presets, labelled image and theory only. Video, Concept of Deafness and the lecturer's exam clues are not in the app because we do not hold them. The book's descriptions are an optional hint in practice and never appear in a simulation.
- **Vocabulary:** New, Learning (met or practised), Known (typed right last time and at least twice). Self-ratings and the check never make a sign Known.
- **Cards:** `cgsl-<sign>` reads the sign, `cgslp-<sign>` makes it. An existing card is never written again, so its schedule cannot move.
- **Storage:** `dq.gsl`. Practice uses the usual `dq.rec`, `dq.hist` and `dq.att` keys.
