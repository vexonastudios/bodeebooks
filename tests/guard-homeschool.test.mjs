import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import ts from 'typescript';

const file = path.resolve('app/guard/homeschool/model.ts');
const module = new Module(file);
module.require = createRequire(file);
module._compile(
  ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
  file
);
const { states, programs, guideAt, gradeNumber, applicable, plusDays, score } = module.exports;

test('each US state and DC has an identified pathway and a primary source for every selected item', () => {
  const national =
    'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(
      ' '
    );
  assert.deepEqual(Object.keys(programs).sort(), national.sort());
  assert.equal(Object.keys(states).length, 57);
  for (const code of national) {
    const guide = programs[code];
    assert.ok(guide.program && guide.items.length && guide.reviewed.match(/^\d{4}-\d{2}-\d{2}$/));
    for (const item of guide.items) {
      for (const url of [states[code].source, item.source]) {
        const source = new URL(url);
        assert.equal(source.protocol, 'https:');
        assert.match(source.hostname, /(?:\.gov|\.us|\.net|\.org|\.edu)$/, url);
      }
      assert.ok(item.group && item.title && item.detail);
      if (item.afterStart) assert.ok(Number.isInteger(item.afterStart) && item.afterStart > 0);
    }
  }
  assert.equal(programs.GU, undefined);
  assert.equal(programs.OUT, undefined);
});

test('effective dated location, child exceptions and returning to family settings', () => {
  const p = (scope, state_code, effective_on, pathway = 'listed') => ({
    scope,
    state_code,
    effective_on,
    pathway,
  });
  const history = [
    p('family', 'TX', '2026-10-01'),
    p('a', 'FL', '2026-09-01', 'other'),
    p('family', 'GA', '2026-01-01'),
    p('a', '', '2026-11-01', 'inherit'),
  ];
  assert.equal(guideAt(history, 'a', '2025-12-31'), undefined);
  assert.equal(guideAt(history, 'a', '2026-08-31').state_code, 'GA');
  assert.equal(guideAt(history, 'a', '2026-10-31').pathway, 'other');
  assert.equal(guideAt(history, 'b', '2026-10-01').state_code, 'TX');
  assert.equal(guideAt(history, 'a', '2026-11-01').state_code, 'TX');
  assert.equal(guideAt(history, 'family', '2026-08-31').state_code, 'GA');
});

test('date calculations use whole calendar days; unknown grade preserves conditional guidance', () => {
  assert.equal(plusDays('2028-02-01', 30), '2028-03-02');
  assert.equal(plusDays('2026-12-15', 30), '2027-01-14');
  assert.equal(gradeNumber('Grade 5'), 5);
  assert.equal(gradeNumber('Kindergarten'), 0);
  const instruction = programs.NY.items.find((x) => x.classroomTip);
  assert.equal(applicable(instruction, 'Grade 6'), true);
  assert.equal(applicable(instruction, 'Grade 7'), false);
  const item = programs.PA.items.find((x) => x.grades);
  assert.equal(applicable(item, 'Grade 4'), false);
  assert.equal(applicable(item, ''), true);
  assert.equal(applicable(item, '5th grade'), true);
  assert.equal(score({ correct: '0', total: '4' }), '0 of 4 correct');
  assert.equal(score({ correct: null, total: null }), 'Completed');
  assert.equal(score({ subject: 'Spelling', correct: '4', total: '5' }), '4 of 5 correct on the first try');
});
