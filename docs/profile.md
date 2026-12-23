# Profile, badges, friends and the bell

There is one private record, `dq.me`. `card()` in `profile.js` makes the Arena Profile from a list of allowed fields: name, username, picture, level, Arena XP, league, rating, last five matches, badge, title, pins, and the streak if it is turned on. Full name, institution, programme, contact, marks, accuracy, weak topics and goals have no way in. Add a field there only on purpose.

- **Badges** come from `DQAccount.grants()`, signed records from the server. A badge that is unsigned, revoked, expired or unknown is not shown. No date or setting on the phone makes one. The Pioneer cut-off belongs to the server.
- **Friends:** `rules()` in `friends.js` has no screen code, so the server can use the same rules. Without `DQAccount.friends` the page says that friends open with accounts.
- **Pictures** are drawn again at 256 px, which drops the place and camera data in the file.
- **The bell** is worked out from what is waiting each time it opens. Every line has a fixed id, so nothing is repeated after a reload. Phone messages follow `reminder()` in `fc-core.js`: one a day at most, none in quiet hours, none once the day is a study day.
- **What's New** is `data/news.json`. Its newest `v` must equal the number in `CACHE` of `sw.js`.

`window.DQAccount` does not exist yet. It is where accounts will connect: `grants()`, `arena()`, `notes()`, `friends`.
