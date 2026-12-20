# Respiratory study preview

This is a draft integration of Chapter 1 from DOMiNANCE-Breakdowns PR 89 (5a2fb14abe22721522fa56cb6b52974a1f86c5de). Start at #/home and choose HB2, Physiology and Respiratory Physiology. The direct route is #/hb2/physiology/respiratory.

## Ownership and updates

The manuscript and optional breathing model remain in the Breakdowns repository. After building and auditing that checkout, run `python study/import_chapter.py /path/to/DOMiNANCE-Breakdowns` from the Q Bank root. Review both generated files, bump the cache version in sw.js and rerun the checks. Only import trusted reviewed source. The chapter is static local markup, never a user upload. Links to two CVS chapters are omitted until those routes exist here.

## Behaviour

The reader defaults to sections. Its progress counts seven Core or nine Deep Dive teaching sections. The original Understanding Check and Lock It In are accessible separately as Chapter questions and Chapter summary. Flashcards use the recap with three short prompts for Deep Dive. Recall ratings are manual. They do not imply exam readiness or implement spaced scheduling.

Reading position, completed sections, ratings and chapter questions live in dq.study.hb2.resp-mechanics.v1 on the device. No cross-device account sync. The theme is shared with the host. Full quizzes use the existing topic group for mechanics and airways, including material beyond Chapter 1. Opening these quizzes leaves the existing topic picker selections intact. Chapter 2 has no reader until material is available.

## Verification

Serve the repository root using `python -m http.server 8078`. With Playwright and Chromium available run `node tests/reader.cjs http://127.0.0.1:8078/`. Also try a reload while offline after the service worker is installed. Ask a student to return to the study space after reading, find their place again, and move into practice. Check physical Android behaviour before release. Reconcile the app router, PWA cache and HB2 home with the separate Steeplechase branch before merging.
