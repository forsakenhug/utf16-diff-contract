import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audit } from './audit.mjs';

const ok = (before, after, diff) => assert.deepEqual(audit(before, after, diff), {ok: true});
const fail = (before, after, diff, code) => assert.equal(audit(before, after, diff).code, code);
const pairs = [
  ['\u{1f600}', '\u{1f601}'],
  ['\u{1f1e6}', '\u{1f1e7}'],
  ['\u{1f3fb}', '\u{1f3fc}'],
  ['\u{20000}', '\u{20001}']
];
for (const [a,b] of pairs) {
  test('rejects shared high surrogate edit '+a, () => {
    const diff = [[0,'a '+a[0]],[-1,a[1]],[1,b[1]],[0,' b']];
    assert.equal(diff.filter(([op])=>op!==1).map(x=>x[1]).join(''),'a '+a+' b');
    assert.equal(diff.filter(([op])=>op!==-1).map(x=>x[1]).join(''),'a '+b+' b');
    fail('a '+a+' b','a '+b+' b',diff,'split-start');
  });
  test('accepts whole scalar replacement '+a, () => ok('a '+a+' b','a '+b+' b',[[0,'a '],[-1,a],[1,b],[0,' b']]));
}
test('end cut',()=>fail('😀','😁',[[-1,'\ud83d'],[0,'\ude00']], 'split-end'));
test('insert between pair',()=>fail('😀','😀x',[[0,'\ud83d'],[1,'x'],[0,'\ude00']], 'split-start'));
test('isolated surrogate payload',()=>fail('','a',[[1,'\ud800']], 'ill-formed-edit'));
test('bad source',()=>fail('x','y',[[-1,'z'],[1,'y']], 'source-mismatch'));
test('missing equal',()=>fail('xy','xy',[[0,'x']], 'unconsumed-source'));
test('wrong target',()=>fail('x','y',[[0,'x']], 'target-mismatch'));
test('bad document',()=>fail('\ud800','',[], 'ill-formed-document'));
test('bad tuple',()=>fail('','',[[2,'']], 'invalid-operation'));
test('invalid types',()=>fail(null,'',[], 'invalid-input'));
test('adjacent equal halves do not edit the pair',()=>ok('😀','😀',[[0,'\ud83d'],[0,'\ude00']]));
test('empty no-op',()=>ok('','',[]));
test('combining and ZWJ boundaries are scalar-level, not grapheme policy',()=>ok('e\u0301','e',[[0,'e'],[-1,'\u0301']]));
test('two independent replacements',()=>ok('😀 x 😁','🙂 x 🙃',[[-1,'😀'],[1,'🙂'],[0,' x '],[-1,'😁'],[1,'🙃']]));
test('400 deterministic scalar replacements',()=>{
  for(let i=0;i<400;i++){
    const a=String.fromCodePoint(0x10000+i*13),b=String.fromCodePoint(0x10000+i*13+1);
    ok(a+'xy'+a,b+'xy'+b,[[-1,a],[1,b],[0,'xy'],[-1,a],[1,b]]);
  }
});
test('ZWJ sequence may be split at valid scalar boundaries',()=>ok('👩‍💻','👩💻',[[0,'👩'],[-1,'\u200d'],[0,'💻']]));
