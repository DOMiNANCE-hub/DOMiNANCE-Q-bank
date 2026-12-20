# GSL I (DRS 159): inventory and academic audit

December 2026. Branch `gsl-drs159`. Scope: HB1 semester one only. DRS 160 and DRS 259 pictures stay in the handover zip for later.

## 1. Sources used

| Source | What it is | Used for |
|---|---|---|
| `GSL_DOMiNANCE_handover.zip` | 1,100 sign crops from R. Adade, *Introduction to Sign Language*, a manifest, 122 theory MCQs in 13 topics | Pictures, labels, page numbers, theory bank |
| `GSL-DRS159-Signs.pdf` | The lecturer's 55-page DRS 159 handout (a phone scan of the book pages set for the course) | Scope check, and a line-by-line proofread of every description |
| Lecturer site, DRS 159 page (sites.google.com/view/richmousclasses/drs-159) | Exam format, rules and examples | Exam format, marking rules, mock design |
| Lecturer site, Week 1 page and lesson videos | Concept of deafness outline, YouTube lesson videos | Syllabus gap, video preparation links |

The original book PDF was not supplied. Everything below was checked against the handout. Nothing was taken from memory or from other sign languages.

## 2. Verified inventory

* The handout covers printed book pages 11 to 15, 17 to 82, 100 to 107 and 182 to 186. This matches the handover's 435 DRS 159 pictures exactly. No DRS 159 sign is missing and none is extra.
* 435 pictures show **363 different signs**. 72 pictures are second drawings of a sign that is already in the set (for example BABY on pp. 39 and 99). The app treats each sign once in a session and shows the other drawings under "Also drawn as".
* Groups: Alphabet 26, Numerals 24, Common hand shapes 8, Lessons 1 to 10 (273), People and pronouns 65, Time and weather 39.
* Pictures: converted to greyscale WebP, longest side 520 px, 3.3 MB in total (the PNGs were about 20 MB). The source PNGs are untouched in the handover.
* 10 pictures come from faint scans (mostly pp. 61 and 62). They are readable but weak. FOOD has a white blotch over the face in both the book crop and the handout.

## 3. Sign descriptions

All 377 descriptions that the book gives (every sign except the alphabet, numerals and hand shapes) were read against the handout and corrected where OCR had garbled them. The proofread text is in `tools/gsl/drs159-descriptions.tsv`.

| Result | Count |
|---|---|
| Confirmed against the handout | 359 |
| Completed (OCR had dropped words) | 5 |
| Confirmed from a faint scan | 7 |
| Book error (see below) | 4 |
| Incomplete in the book | 1 |
| Label uncertain | 1 |

### Book and handout errors

These are errors in the book itself, not in our extraction. The app shows a note on each one and never shows the wrong text as the instruction.

| Sign | Page | Problem | What the app does |
|---|---|---|---|
| BABY (second drawing) | 39 | The text under the BABY picture is SON's ("make the sign for BOY then move the hand to the inner elbow"). The handover's "looks like SON" flag was about this text, not the picture. | Treats it as BABY and uses BABY's own description from the same page |
| HOLD | 61 | Text is a copy of RECEIVE/GET | Hides the text and explains why. Kept out of mock exams |
| THINGS | 68 | Text is a copy of SEE | Same |
| MOTHER | 98 (dictionary) | Text says forehead (FATHER's place). The picture and Lesson 4 say chin | Uses the chin description and shows a note |
| DON'T WANT | 45 | Text is cut off at the page edge in both the book and the handout | Shows what is printed and marks it incomplete. Kept out of mock exams |
| FIT (handover label) | 61 | The faded label reads PUT in both copies. The picture matches PUT | Uses PUT and asks for confirmation. Kept out of mock exams |

### Same pictures under different meanings

* YOUR (p.18) and HIS/HERS (p.19) are drawn and described the same way.
* THIS (p.18) and HIS/HE/IT (p.18) are drawn and described the same way.
* SECONDS and MINUTE (p.52) are very close.

In practice either answer is accepted with a note. These pictures are kept out of mock exams, because the real exam's clue is what decides them and we do not have those clues.

### Labels and accepted answers

* Labels in the handout with typos (AUNTE, DUATHER, BECUASE, YAER, TOMMOROW, BARCHELOR, BANNANA, OURSELVE, CANT) were already normalised in the manifest. We kept the corrected forms.
* Multi-meaning labels (for example CAN/ABLE/CAPABLE) are split into separate accepted answers. The exam wants **one**, so typing two (CAN/ABLE) is marked wrong, as the lecturer's rules say.
* AUNTIE and AUNT are the same sign. Both are accepted. SEX is accepted for INTERCOURSE.
* Numerals accept the word or the digits (SEVEN or 7). Hand shapes accept "C HAND" or "C".
* The book uses American spelling in four places: COLOR, APOLOGIZE, FAVORITE and ONCE A WHILE. The app accepts the British or longer form with a warning to check with the lecturer. See section 6.

### Clues

The exam shows a picture with a clue (for example "Rotate the 'W' hand" for WEDNESDAY). Our clue is the verified description. Where a description contains the answer word, that word is masked (QUESTION, WRITE, LAST YEAR, LAST WEEK, BREAST and HEART). Common words such as YOUR, AND and WITH are left alone. Alphabet, numeral and hand shape pictures get a short generic clue.

### Look-alike signs

There are 31 groups of signs that students are likely to confuse (for example GOOD, BAD and THANKS). Each group has one sentence that tells them apart, written only from the verified descriptions. When a student types a look-alike answer, the app shows both pictures side by side with that sentence.

## 4. Theory questions (122)

All IDs are kept (`dq-gsl1-0001` to `dq-gsl1-0122`).

**Automatic checks.** The answer key is balanced (A 31, B 31, C 30, D 30). Every wrong option has an explanation. No two stems are the same. Before our fixes, the correct option was clearly the longest in 26 questions. That is about what chance would give, but the worst cases made the answer easy to guess, so they were fixed.

**Changes**

| ID | Change | Why |
|---|---|---|
| 0034, 0041, 0048, 0056, 0060, 0074, 0075, 0082, 0116 | Distractors rewritten to similar length and form (0056 notes updated to match) | The correct answer stood out by length alone |
| 0063 | Stem now reads "Which English words are normally left out of GSL sentences?" The explanation notes that the dictionary does have IS/AM/BE/WAS signs (pp. 182-183) | The old stem said GSL has no such words, which the book contradicts |
| 0011 | The explanation adds that in December 2025 the Minister of Education announced plans to make GSL an official language, and that students should ask which answer the exam expects | The answer "not an official language" may date |

**Needs a page check in the book** (these are outside the handout pages, so we could not confirm them):

* 0010: more than 75% of deaf Ghanaians use GSL
* 0017: Andrew Foster came to Ghana in June 1957
* 0023: which body recently added sign language to its curriculum
* 0037: 22 hand shapes in the manual alphabet
* 0077: whether TEACH, HATE and SHOW are agreement verbs in the book's own list
* 0102: "smallest element of a sign"
* 0120, 0121: the CL-V and CL-R classifier names are not in the handout

## 5. Exam format (checked on the lecturer's site)

180 questions, 2 hours, on computer, in random order.

| Section | Questions | Format | How DOMiNANCE prepares |
|---|---|---|---|
| 1 Image identification | 92 | A picture and a clue, typed answer, no options | Typed practice and mock with strict marking, using real book pictures |
| 2 Video translation | 42 | 12 closest meaning (A to D), 5 best response (A to D), 25 true or false | **Not simulated.** Links to the lecturer's lesson videos, plus 14 gloss-reading drills, clearly labelled as reading practice and not video |
| 3 Theory | 46 | A to D | 122 questions by topic, mixed and in the mock |

Rules from the page: one answer only (CAN or ABLE, not both), no explanation, no full stop, any spelling mistake is wrong. The page does not say whether capitals matter. The app ignores case and extra spaces.

The mock exam has 92 image and 46 theory questions in 92 minutes. That is the real pace of 40 seconds a question, without the video section.

## 6. Open questions for the lecturer or the owner

1. **Concept of deafness.** This is on the exam syllabus. The lecturer's Week 1 page lists the slides "CONCEPT OF DEAFNESS.pptx", two readings and **Adade p.7**. The handover said the book does not cover it, but the lecturer's page says p.7 does. No questions have been written yet, because we will not write them without the source.
2. Spelling: are COLOUR, APOLOGISE, FAVOURITE and ONCE IN A WHILE accepted, or only the book's forms?
3. Is CAN'T accepted without the apostrophe? Digits for numbers? Do capitals matter?
4. The agent sign on p.31: is the answer PERSON or AGENT?
5. p.61: is the faded label PUT?
6. The theory items in section 4 that need a book page.
7. Lesson 10 video: it is missing from the lecturer's video page.
