import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function boundary(s, i) {
  return !(i > 0 && i < s.length &&
    s.charCodeAt(i - 1) >= 0xd800 && s.charCodeAt(i - 1) <= 0xdbff &&
    s.charCodeAt(i) >= 0xdc00 && s.charCodeAt(i) <= 0xdfff);
}

// Diff tuples are [0, equal], [-1, delete], [1, insert] in sequential order.
// Fail before an unsafe edit would be sent to the document.
export function audit(before, after, diffs) {
  const fail = (code, operation = null, offset = null) => ({ ok: false, code, operation, offset });
  if (typeof before !== 'string' || typeof after !== 'string' || !Array.isArray(diffs)) return fail('invalid-input');
  if (!before.isWellFormed() || !after.isWellFormed()) return fail('ill-formed-document');
  let working = before, cursor = 0;
  for (let i = 0; i < diffs.length; i++) {
    const tuple = diffs[i];
    if (!Array.isArray(tuple) || tuple.length !== 2 || ![-1, 0, 1].includes(tuple[0]) ||
        typeof tuple[1] !== 'string') return fail('invalid-operation', i, cursor);
    const [op, data] = tuple;
    if (!data.length) continue;
    if (op !== 1 && working.slice(cursor, cursor + data.length) !== data)
      return fail('source-mismatch', i, cursor);
    if (op === 0) { cursor += data.length; continue; }
    if (!boundary(working, cursor)) return fail('split-start', i, cursor);
    if (op === -1 && !boundary(working, cursor + data.length))
      return fail('split-end', i, cursor + data.length);
    if (!data.isWellFormed()) return fail('ill-formed-edit', i, cursor);
    if (op === -1) working = working.slice(0, cursor) + working.slice(cursor + data.length);
    else {
      working = working.slice(0, cursor) + data + working.slice(cursor);
      cursor += data.length;
    }
  }
  if (cursor !== working.length) return fail('unconsumed-source', diffs.length, cursor);
  if (working !== after) return fail('target-mismatch', diffs.length, cursor);
  return { ok: true };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error('usage: node audit.mjs CASE.json');
    const { before, after, diffs } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
    const result = audit(before, after, diffs);
    console.log(JSON.stringify(result));
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
