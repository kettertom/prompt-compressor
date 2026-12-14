// Regressions found by the weekly code-health run on 2026-12-13. Each case
// runs against the npm library and the website copy (src/compression.js).
//  - cleanPunctuation turned `a ?? b` into `a ? b` in code, at every level
//  - stripCodeComments cut "https://x.com/a//b" at the second `//`
//  - stripCodeComments deleted Markdown headings ("# Rules") as # comments
//  - "Please note: X" became "Please X"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compress, cleanPunctuation, stripCodeComments, removeFiller } from '../index.js';
import * as web from '../../compression.js';

const LEVELS = ['none', 'very-low', 'low', 'medium'];
const LIB = { cleanPunctuation, stripCodeComments, removeFiller };
const both = (name) => [LIB[name], web[name]];

test('?? / !! inside ``` code are kept at every level', () => {
  const code = '```js\nconst n = a ?? 0;\nlet b = !!x;\nc ??= 1;\n```';
  for (const level of LEVELS) {
    const out = compress(code, level).output;
    assert.match(out, /a \?\? 0;/, level); assert.match(out, /!!x/, level); assert.match(out, /c \?\?= 1/, level);
  }
  for (const fn of both('cleanPunctuation')) {
    assert.equal(fn(code), code);
    assert.equal(fn('What?? Really!!! Wait....'), 'What? Really! Wait...');
    assert.equal(fn('use `a ?? b` here'), 'use `a ?? b` here');
  }
});

test('// inside strings is not a comment (JS)', () => {
  const code = '```js\nconst url = "https://x.com/a//b"; // real comment\nconst p = \'//cdn\';\nf(x); // call\n```';
  for (const fn of both('stripCodeComments')) {
    const out = fn(code);
    assert.match(out, /"https:\/\/x\.com\/a\/\/b";/); assert.match(out, /'\/\/cdn'/); assert.match(out, /f\(x\);/);
    assert.doesNotMatch(out, /real comment|\/\/ call/);
  }
  for (const level of ['low', 'medium']) assert.match(compress(code, level).output, /a\/\/b";/, level);
});

test('# inside Python strings and Python // division are kept', () => {
  const code = '```python\n# comment line\nurl = "http://e.com/#x"\nhalf = n // 2\n```';
  for (const fn of both('stripCodeComments')) {
    const out = fn(code);
    assert.doesNotMatch(out, /comment line/); assert.match(out, /"http:\/\/e\.com\/#x"/); assert.match(out, /n \/\/ 2/);
  }
});

test('Markdown headings outside code are not comments', () => {
  const text = '# Rules\nNever share the key.\n## Output\nReturn JSON.';
  for (const fn of both('stripCodeComments')) assert.equal(fn(text), text);
  for (const level of LEVELS) {
    const out = compress(text, level).output;
    assert.match(out, /# Rules/, level); assert.match(out, /## Output/, level);
  }
});

test('"Please note:" is removed as a whole, not left as "Please"', () => {
  for (const fn of both('removeFiller')) {
    assert.equal(fn('Please note: order IDs look like ORD-12345.'), 'Order IDs look like ORD-12345.');
    assert.equal(fn('Note: keep it short.'), 'Keep it short.');
  }
});
