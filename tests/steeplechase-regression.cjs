// Run: node --test tests/steeplechase-regression.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = { DQ: { esc: String, store: { get: (k, d) => d }, I: {} } };
vm.runInNewContext(fs.readFileSync('sc.js','utf8'), {window});
const sc = window.DQSC;
const cases = [
  [
    {
      "answer": "Posterior intercostal vein",
      "accept": [
        "intercostal vein"
      ]
    },
    "Intercostal vein",
    "exact"
  ],
  [
    {
      "answer": "Posterior intercostal vein",
      "accept": [
        "intercostal vein"
      ]
    },
    "Intercostal vessels",
    false
  ],
  [
    {
      "answer": "Right 2nd intercostal space, at the edge of the sternum"
    },
    "Right 2nd intercostal space",
    false
  ],
  [
    {
      "answer": "Right 2nd intercostal space",
      "accept": []
    },
    "Right 3rd intercostal space",
    false
  ],
  [
    {
      "answer": "Right atrium"
    },
    "Right atrium (left ventricle)",
    false
  ],
  [
    {
      "answer": "Transversus thoracis"
    },
    "Transversus thoracs",
    "close"
  ],
  [
    {
      "answer": "Oesophagus"
    },
    "Esophagus",
    "exact"
  ],
  [
    {
      "answer": "Sternocostal (anterior) surface"
    },
    "Sternocostal surface",
    "exact"
  ]
];
for (const [q,input,expected] of cases) test(input, () => assert.equal(sc._check(q,input),expected));
test('a near match needs manual confirmation', () => { assert.equal(sc._credited('close'),false); assert.equal(sc._credited('self'),true); });
test('static pointer renderer preserves label and tip', () => { const s=sc._pointersSvg({pointers:[{x:.2,y:.3,l:'A'}]},900,600); assert.match(s,/class="scp"/); assert.match(s,/>A<\/text>/); });
test('service worker syntax', () => new vm.Script(fs.readFileSync('sw.js','utf8')));
