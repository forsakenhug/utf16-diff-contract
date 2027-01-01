# UTF-16 Diff Contract

A tiny dependency-free test gate for collaborative editors and text sync adapters that consume diff-match-patch-style tuples. A diff may reconstruct perfectly with JavaScript string concatenation yet attempt to delete half of a surrogate pair. Checking only the final text misses this.

## Quick start (Node.js 22+)

```sh
node --test audit.test.mjs
node audit.mjs unsafe.json  # exits 1, split-start at UTF-16 offset 3
node audit.mjs safe.json    # exits 0
```

Or use the exported `audit(before, after, diffs)` function. The input is a JSON object with `before`, `after`, and `diffs`: ordered tuples of 0 (retain), -1 (delete), and 1 (insert), with a string payload for each. Offsets are sequential UTF-16 code units, and the entire source must be consumed. The checker identifies the first contract failure and returns a code, operation index and offset without logging document content. CLI exit codes are 0 (valid), 1 (contract failure), 2 (invalid command/file).

The included unsafe fixture changes 😀 to 😁 by retaining their shared high surrogate. The old and new strings reconstruct correctly, but the first delete starts inside the surrogate pair. The safe fixture replaces the entire Unicode scalar. The tests also exercise CJK outside the BMP, regional indicators, skin-tone modifiers, multiple edits and 400 deterministic whole-scalar replacements.

## Scope

This is a synthetic, offline regression gate, not a diff algorithm or CRDT implementation. It does not repair diffs, run Yjs, prove convergence, require grapheme-cluster atomicity, or check editor-specific CRLF offset maps. Use the actual editor's generated tuples as additional fixtures. The implementation replays edits and is intended for tests, not high-throughput production use.

Related report: [Engram Obsidian #988](https://github.com/engram-app/Engram-obsidian/issues/988). At revision [6611284](https://github.com/engram-app/Engram-obsidian/blob/6611284a35579fd2007b1bae8371b1845b34167d/src/crdt/bridge.ts#L33-L59), the bridge applies individual inserts/deletes from a diff. The fixtures model that reported operation shape; they do not claim to have executed the plugin or its dependencies.

See [Unicode section 3.9](https://www.unicode.org/versions/Unicode16.0.0/core-spec/chapter-3/#G7404) for UTF-16 encoding.
