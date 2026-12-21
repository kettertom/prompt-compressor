// Regressions found by the weekly code-health run on 2026-12-20. Each case
// runs against the npm library and the website copy (src/compression.js).
// The same cases live in the Python port (tests/test_regressions_2026_12_21.py)
// so the two ports stay in step.
//  - prose lines starting with "#" ("#1 check the logs", "#urgent") were
//    deleted as comments at low and medium
//  - ``` blocks with no language had both // and # stripped: `n // 2` became
//    `n`, `#include <stdio.h>` and Markdown headings were deleted
//  - lead-in removal ("Please note:", "It is worth noting that") differed
//    between the JS and Python ports
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compress, stripCodeComments, removeFiller } from '../index.js';
import * as web from '../../compression.js';

const both = (name) => [{ stripCodeComments, removeFiller }[name], web[name]];

test('prose lines starting with # are kept at low and medium', () => {
  const text = 'Steps:\n#1 check the logs\n#2 restart the job\n#urgent tickets go first.\nPost in #general when done.';
  for (const level of ['low', 'medium']) {
    const out = compress(text, level).output;
    assert.match(out, /#1 check the logs/, level);
    assert.match(out, /#2 restart the job/, level);
    assert.match(out, /#urgent tickets go first\./, level);
    assert.match(out, /#general/, level);
  }
  for (const fn of both('stripCodeComments')) {
    assert.equal(fn('#1 check the logs\n#2 restart'), '#1 check the logs\n#2 restart');
    assert.equal(fn('# Rules\nBe brief.'), '# Rules\nBe brief.');
  }
});

test('``` blocks with no language: only whole-line // comments are removed', () => {
  const keep = [
    '```\nhalf = n // 2\n```',
    '```\n#include <stdio.h>\nint main(void) { return 0; }\n```',
    '```\n# Title\nSome text\n```',
    '```\necho ${#arr[@]}\nls /tmp/*.log  # list\n```',
    '```\nx = 1  # keep this note\n```',
  ];
  for (const fn of both('stripCodeComments')) {
    for (const code of keep) assert.equal(fn(code), code);
    assert.equal(fn('```\n// setup\nconst a = 1;\n```'), '```\n\nconst a = 1;\n```');
  }
  for (const level of ['low', 'medium']) {
    for (const code of keep) {
      const out = compress('Run this:\n' + code + '\nDone.', level).output;
      const body = code.split('\n').slice(1, -1);
      for (const line of body) assert.ok(out.includes(line.replace(/ {2,}/g, ' ')), `${level}: ${line}`);
    }
  }
});

test('code blocks with a language still lose their comments', () => {
  for (const fn of both('stripCodeComments')) {
    assert.equal(fn('```python\n# setup\nx = 1\n```'), '```python\n\nx = 1\n```');
    assert.equal(fn('```js\nconst a = 1; // note\n```'), '```js\nconst a = 1;\n```');
  }
});

// Shared with the Python port: input -> output of the filler / lead-in step
export const LEAD_INS = [
  ['Please note that the key rotates daily.', 'The key rotates daily.'],
  ['Please note: the key rotates daily.', 'The key rotates daily.'],
  ['Note: use UTC.', 'Use UTC.'],
  ['It is important to note that tests must pass.', 'Tests must pass.'],
  ["It's important to note that tests must pass.", 'Tests must pass.'],
  ['It should be noted that tests must pass.', 'Tests must pass.'],
  ['It is worth noting that 2 > 1.', '2 > 1.'],
  ['Please be advised that we log calls.', 'We log calls.'],
  ['It goes without saying that tests must pass.', 'Tests must pass.'],
  ['What this means is that the cache is cold.', 'The cache is cold.'],
  ['In other words, be brief.', 'Be brief.'],
  ['As mentioned above, use UTC.', 'Use UTC.'],
  ['For the record, we never store PII.', 'We never store PII.'],
  ['Kindly reply in English.', 'Reply in English.'],
  ['Reply soon; please note that the key rotates.', 'Reply soon; the key rotates.'],
  ['Be brief. Please note that you must never share PII.', 'Be brief. You must never share PII.'],
];

test('lead-ins are dropped and the sentence is kept (same as Python port)', () => {
  for (const fn of both('removeFiller')) {
    for (const [input, expected] of LEAD_INS) assert.equal(fn(input), expected, input);
  }
});
