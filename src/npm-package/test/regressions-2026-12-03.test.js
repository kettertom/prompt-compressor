// Regressions found by the weekly code-health run on 2026-12-03:
// truncateStackTraces treated any line containing Error/Exception as a stack-trace
// header and any indented line as a "frame", so code in ``` blocks was cut and
// replaced with "... (N more frames)" at the default 'low' level.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compress, truncateStackTraces } from '../index.js';
import * as web from '../../compression.js';

const LEVELS = ['none', 'very-low', 'low', 'medium'];
const EXCEPT = '```python\ntry:\n    v = int(x)\nexcept ValueError:\n    v = 0\n    log(v)\n    a = 1\n    b = 2\n    c = 3\nprint(v)\n```';
const CLASS = '```python\nclass ConfigError(Exception):\n    def __init__(self, key, msg):\n        self.key = key\n        self.msg = msg\n        super().__init__(msg)\n\n    def __str__(self):\n        return f"{self.key}: {self.msg}"\n```';

test('code after "except XError:" / "class X(Exception):" is never truncated', () => {
  for (const level of LEVELS) {
    const o1 = compress(EXCEPT, level).output, o2 = compress(CLASS, level).output;
    assert.doesNotMatch(o1, /more frames/, level); assert.match(o1, /c = 3/, level);
    assert.doesNotMatch(o2, /more frames/, level); assert.match(o2, /def __str__/, level); assert.match(o2, /self\.msg\}/, level);
  }
  for (const fn of [truncateStackTraces, web.truncateStackTraces]) {
    assert.equal(fn(EXCEPT), EXCEPT); assert.equal(fn(CLASS), CLASS);
  }
});

test('real stack traces are still truncated (JS and Python)', () => {
  const js = 'TypeError: x is undefined\n' + Array.from({ length: 8 }, (_, i) => `    at fn${i} (app.js:${i}:1)\n`).join('') + 'done';
  const py = 'Traceback (most recent call last):\n' + Array.from({ length: 8 }, (_, i) => `  File "m${i}.py", line ${i}, in f${i}\n    call_${i}()\n`).join('') + 'ValueError: bad';
  for (const fn of [truncateStackTraces, web.truncateStackTraces]) {
    const a = fn(js); assert.match(a, /more frames/); assert.match(a, /at fn0/); assert.doesNotMatch(a, /at fn7/); assert.match(a, /done$/);
    const b = fn(py); assert.match(b, /more frames/); assert.match(b, /m0\.py/); assert.doesNotMatch(b, /m7\.py/); assert.match(b, /ValueError: bad$/);
  }
});
