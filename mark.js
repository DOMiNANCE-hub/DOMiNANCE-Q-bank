/* DOMiNANCE: marking typed answers in the practicals and in Sign Language. One rule for both, in practice and in exams:
   extra spaces and capital letters do not matter, and nothing else is forgiven. A typed answer is right only when it is one of
   the approved answers listed for that item. A slip that can only be one answer is explained after marking; it earns nothing. */
(function (root) {
  'use strict';
  // A phone types a curly apostrophe by itself, so ’ and ' are the same key to the student.
  const norm = s => String(s == null ? '' : s).normalize('NFC').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  // One slip: a letter added, left out or changed, or two neighbours swapped.
  function oneSlip(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  const SIDE = /\b(left|right)\b/;
  /* item: { a: the approved answer, ac: [others approved], nr: { form: 'side' | 'muscle' | 'side+muscle' | 'more' } }
     known: Map of every other answer in the subject (plain text -> [ids]), used to name another item or refuse to guess.
     Returns { ok, code, text, other }: code is '' when there is nothing to explain. */
  function mark(item, given, known) {
    const g = norm(given), right = [item.a].concat(item.ac || []).map(norm).filter(Boolean);
    if (!g) return { ok: false, code: 'blank', text: '' };
    if (right.includes(g)) return { ok: true, code: '', text: '' };
    const no = (code, text, other) => ({ ok: false, code, text, other });
    const near = item.nr && Object.keys(item.nr).find(k => norm(k) === g);
    if (near) return no(item.nr[near], { side: 'The side is missing. Say left or right.', muscle: 'Right structure, but the word “muscle” is missing.', 'side+muscle': 'The side and the word “muscle” are missing.' }[item.nr[near]] || 'Not complete enough. The approved answer says more.');
    const bare = g.replace(/[.!?,;:]+$/, '').trim();
    if (bare !== g && right.includes(bare)) return no('stop', 'The word is right, but the punctuation at the end makes it a different answer.');
    const many = g.split(/\s*(?:\/|,|;|\bor\b)\s*/).filter(Boolean);
    if (many.length > 1 && many.some(x => right.includes(x))) return no('two', 'Two answers were given. Only one is allowed.');
    const hit = known && known.get(g); if (hit && hit.length) return no('other', '', hit);
    if (SIDE.test(g) && right.some(a => SIDE.test(a) && a.replace(SIDE, '#') === g.replace(SIDE, '#'))) return no('wrongside', 'That is the other side.');
    if (g.length >= 4 && right.some(a => oneSlip(a, g)) && !(known && [...known.keys()].some(k => !right.includes(k) && oneSlip(k, g)))) return no('typo', 'Check the spelling. A spelling mistake earns no mark.');
    return no('', '');
  }
  const api = { norm, mark, oneSlip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DQMark = api;
})(typeof window !== 'undefined' ? window : globalThis);
