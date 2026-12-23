# Rewards

The numbers are in `data/rewards.json`. Never edit a table that is in use: add one with a later `from` date, so that points already earned keep their value. The same numbers stand in `pg-core.js` for the first visit without a connection.

- The second right or wrong answer to one question on one day gives half, further ones nothing. Answers in an Understanding Check, a copy of a question, and simulations with less than half answered give nothing.
- First mastery, a chapter with its check, a station, a sign lesson and a flashcard reaching Locked In each count once.
- **Study day:** ten different questions, five flashcards, five stations, one sign lesson, or one Breakdown with its check. Seven study days earn a shield; at most two are kept. A missed day uses one by itself, and work that arrives late gives it back.
- **Arena** results count only with the `VALID` flag, which only a server may set. Nothing in the app sets it.
- Nothing can be bought, and no page says that a reward predicts an exam result.

Achievements are the list `ACH` in `pg-core.js`. One with a text in its last place cannot be earned yet and says so on its card. Hidden ones show only that they exist.
