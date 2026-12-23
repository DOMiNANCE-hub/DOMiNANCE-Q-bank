# Flashcards

`fc-core.js` holds the rules and has no screen code. It loads on every page, because Home counts due cards. `cards.js` (pages and study screen) and `fc-edit.js` (writing cards, saving questions, sharing) load the first time Flashcards is needed.

Tests: `node tests/cards.test.cjs` (rules), `python3 tests/cards.py` (the app; add widths or the name of a part, such as `editors`), `python3 tests/upgrade.py [commit]`.

## Pages

`#/flashcards`, `/decks`, `/explore`, `/explore/<topic>`, `/<deck>`, `/<deck>/browse`, `/run`, `/done`, `/new`, `/edit/<card>`, `/settings`, `/shared/<link>`. The older `/due/review`, `/<deck>/review` and `/<deck>/practice` still start a session.

## What is saved

Everything is on the device. Nothing here is ever cleared by an update.

| Key | What it holds |
|---|---|
| `dq.cards` | `{ decks, cards, notes }`, everything the student owns. A picture note keeps its picture id, size, covers and mode |
| `dq.cardrec` | Per card: step `s`, `due`, `d` day last counted, `h` marks, `v` checked days, `lk` day Locked In, `vf` failed checks in a row, `at` first day, `n` answers |
| `dq.cardrec.v1` | The records as they were before this version, kept once |
| `dq.cardver` | 2 once the records have been upgraded |
| `dq.cardmeta` | Bookmark `b`, suspended `s`, private note `n`. Never shared |
| `dq.decks` | DOMiNANCE decks the student added: `on`, edition, card ids. Turning one off keeps its progress |
| `dq.fcrun`, `dq.fcundo`, `dq.fcsum` | The one session in progress, the last self-rating to undo, the last summary |
| `dq.carddays`, `dq.fcdays`, `dq.fcday` | Different cards per day, days that met the goal, today's cards |
| `dq.fchist` | Per deck, cards started and Locked In by day, for its chart |
| `dq.fccredit`, `dq.nova` | Mastery credit, each card once; when and how Agent NOVA was unlocked |
| `dq.events` | Adds `card.mastered`, once per card. `approved` is true only for DOMiNANCE cards and unedited Q Bank questions |
| `dq.fcdraft`, `dq.fclast` | Unfinished cards in the editor, the last deck and format |
| `dq.remind`, `dq.remindday`, `dq.novaoff`, `dq.nobuzz` | Settings |
| `dq.fcjournal` | Exists only during a save. An answer changes several records; if the phone stops half way, the same save is completed on the next start |
| IndexedDB `dq-cards` | Pictures (`img:<id>`, at most 1600 px, stripped of camera data) and the text of added decks (`deck:<id>`) |

## Schedule

Gaps after a pass: 1, 3, 7, 14, 30, 45 days, then 45 again. New cards are never due. A card is counted once a day, on or after its date; more answers that day change nothing.

- **Missed it** goes back to the first gap. **Partly** goes back one gap. Both return tomorrow. **Struggled** repeats the present gap. **Nailed it** moves up one.
- In a round, a missed card returns after 3 to 5 others and a partly known one after 8 to 12, at most three showings. Whatever is left is carried into the next learning round.
- A learning round is 20 new cards and ends with the answer to the last new one. Smart Review takes 30, or 20 when more than 30 are due.
- **Review tomorrow** only brings a review forward. Passing it keeps the original date and adds no checked day.
- Free Practice changes no date, status or credit. It does count towards a study day.

## Checked recall

After a card's first day, any card DOMiNANCE can mark is marked: choices, typed answers of up to five words, blanks, ordering, and named parts of a picture. Longer answers stay self-rated unless the deck gives them `checks`, shorter linked prompts. Self-ratings never count as checked.

Capitals, spaces, accents, hyphens, a leading article and British or American spelling are forgiven. Signs, numbers and decimals are not. `exact: 1` forgives only capitals and spaces.

- **Locked In**: a scheduled check passed on three different days. One failed check does not remove it, two in a row do.
- **Tricky Ones**: two misses in the last three marks. This also clears the checked days of a card that is not Locked In.

## DOMiNANCE decks

`data/decks/index.json` lists decks; each has its own file `{ "cards": [...] }`. **There are none yet.** A deck without `approved.by` is never shown.

```json
{ "id": "cvs-cycle-core", "c": "hb2/physiology", "sys": "cvs", "sysTitle": "Cardiovascular", "topic": "cardiac-cycle", "topicTitle": "The Cardiac Cycle",
  "title": "The Cardiac Cycle", "tier": "core", "n": 42, "rev": 1, "file": "data/decks/cvs-cycle-core.json", "approved": { "by": "...", "on": "..." } }
```

`topic` is the stable topic id, the same as the chapter id where there is one; `reads` can name more chapters. Card ids must be permanent and unique across decks, such as `cvs-cycle-core.12`. Raise `rev` for a new edition; a card whose answer changed in meaning gets `"rv": <that rev>` and is asked again at once, with a note to the student.

Card fields: `f` front, `b` back, `fh` `bh` `xh` the same with styling, `x` explanation, `o` `a` choices and the right one, `seq` an order, `alt` other accepted answers, `ty` 1 or 0 to force or stop typing, `exact`, `h` hint while learning, `img` a picture in `./img/`, `checks` shorter prompts.

Styling allows bold, italic, highlight, lists, superscript and subscript. Everything else becomes plain text, on saving and again on showing.

## Sharing

Not open: a link needs a server. The page says so and sends nothing. The server's place is `window.DQShareAdapter = { put(payload) -> token, get(token) -> payload }`. A shared deck carries words only: no progress, bookmarks, notes, pictures, question ids or DOMiNANCE cards. What arrives is checked and cleaned before it is shown (`fromShare`). A server also has to handle removal, reports and size limits.

## Agent NOVA

Lines are in `data/nova.json`, separate from Agent DMC's. NOVA appears only in Flashcards, unlocks for good after seven flashcard days in a row or twenty Locked In cards, and speaks at the end of a round, on the summary, on a return after three days, and when tapped.

## Reminders

`DQCore.reminder` decides: one a day at most, after the chosen time, never in quiet hours, never once the day counts as a study day. Without a server it can only run while the app is open in the background, and the settings page says so.
