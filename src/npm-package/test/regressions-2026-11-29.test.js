// Regressions found by the weekly code-health run on 2026-11-29.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compress, removeMetaCommentary, shortenPhrases, compressWhitespace, cleanPunctuation, normalizeIndentation } from '../index.js';
import * as web from '../../compression.js';

const LEVELS = ['none', 'very-low', 'low', 'medium'];
const PY = '```python\ndef f(x):\n    if x:\n        return 1\n    return 0\n```';
const pyBody = (out) => out.match(/```python\n([\s\S]*?)```/)[1];
// Python code is valid if indentation is consistent: nested lines are deeper than their parent
const nestingKept = (body) => {
  const ind = body.split('\n').filter(Boolean).map(l => l.match(/^ */)[0].length);
  return ind[0] === 0 && ind[1] > ind[0] && ind[2] > ind[1] && ind[3] === ind[1];
};

test('"Here is …: <content>" keeps rules and IDs (was deleted at low)', () => {
  const t = 'Here is what you must never do: share passwords.\nBelow is the rule you must follow: never refund above 500 USD.';
  const t2 = 'Here is the account to use: ACC-7781.\nPlease summarize it.';
  for (const level of LEVELS) {
    const o = compress(t, level).output, o2 = compress(t2, level).output;
    assert.match(o, /share passwords/, level); assert.match(o, /never refund above 500 USD/, level);
    assert.match(o2, /ACC-7781/, level);
  }
});

test('pure lead-in lines are still removed; "Sure,"-style openers need punctuation', () => {
  assert.equal(removeMetaCommentary('Here is the order data:\nORDER'), 'ORDER');
  assert.equal(removeMetaCommentary('Here is a summary.\nX'), 'X');
  assert.equal(removeMetaCommentary('Sure, I can help.'), 'I can help.');
  assert.equal(removeMetaCommentary('Surely you must check twice.'), 'Surely you must check twice.');
  assert.equal(removeMetaCommentary('Here are 3 rules:\n- a'), 'Here are 3 rules:\n- a');
});

test('code indentation survives every level (was stripped even at none)', () => {
  for (const level of LEVELS) assert.ok(nestingKept(pyBody(compress(PY, level).output)), level);
  assert.equal(compressWhitespace(PY), PY);
  assert.equal(cleanPunctuation('```py\n    x = 1\n```'), '```py\n    x = 1\n```');
});

test('normalizeIndentation only halves blocks indented in steps of 4', () => {
  const two = '```js\nif (a) {\n  if (b) {\n    go();\n  }\n}\n```';
  assert.equal(normalizeIndentation(two), two);
  assert.equal(normalizeIndentation('```py\nif x:\n    y\n        z\n```'), '```py\nif x:\n  y\n    z\n```');
});

test('shortenPhrases keeps the capital at sentence start', () => {
  assert.equal(shortenPhrases('In order to escalate, open a ticket.'), 'To escalate, open a ticket.');
  assert.equal(shortenPhrases('Do this in order to win.'), 'Do this to win.');
});

test('website copy: same fixes, plus markdown and punctuation keep code intact', () => {
  assert.equal(web.removeMetaCommentary('Here is the account to use: ACC-7781.'), 'Here is the account to use: ACC-7781.');
  assert.equal(web.compressWhitespace(PY), PY);
  const code = '```python\ndef f(**kwargs):\n    user_id = kwargs["user_id"]\n    return std::x, a[::2]\n```';
  assert.equal(web.stripMarkdown(code), code);
  assert.equal(web.stripMarkdown('Use user_id, call f(**kwargs), see **this**.'), 'Use user_id, call f(**kwargs), see this.');
  assert.equal(web.cleanPunctuation('std::vector, a[::2]'), 'std::vector, a[::2]');
  assert.match(web.stripHtmlTags('<p>Hi</p>\n' + code), /\n    user_id = /);
  const all = Object.fromEntries(Object.entries(web.DEFAULT_OPTS).map(([k, v]) => [k, typeof v === 'boolean' ? true : v]));
  const out = web.compress(PY, all); assert.ok(nestingKept(pyBody(out.output ?? out)));
});
