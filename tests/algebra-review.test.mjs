import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script } from "node:vm";
import { buildExam } from "../app/guard/math-review/algebra.mjs";

const read = file => readFileSync(file, "utf8");
const { full, quick, maps } = buildExam();

test("both algebra modes cover each lesson and preserve device answer indices", () => {
  assert.deepEqual(buildExam(), { full, quick, maps });
  const lessons = [6, 8, 7].flatMap((count, chapter) =>
    Array.from({ length: count }, (_, i) => (chapter + 1) + "." + (i + 1)));
  for (const [mode, size] of [[full, 4], [quick, 1]]) {
    assert.equal(mode.questions.length, lessons.length * size);
    assert.equal(mode.sections.length, lessons.length);
    for (const [i, section] of mode.sections.entries()) {
      assert.equal(section.title.split(" ")[0], lessons[i]);
      assert.deepEqual([section.start, section.end], [size * i, size * (i + 1)]);
      for (const question of mode.questions.slice(section.start, section.end)) {
        assert.equal(question.section, i);
        assert.ok(full.questions.some(item => item.prompt === question.prompt));
      }
    }
  }
});

test("every practice problem has a distinct retry, four answers, guidance and valid graph references", () => {
  const prompts = new Set();
  const graphs = new Set();
  for (const item of full.questions) {
    for (const q of [item, item.retry]) {
      assert.ok(!prompts.has(q.prompt), q.prompt);
      prompts.add(q.prompt);
      assert.equal(q.choices.length, 4);
      assert.equal(new Set(q.choices).size, 4);
      assert.ok(Number.isInteger(q.correct) && q.choices[q.correct]);
      assert.ok(q.hint && q.explanation && q.hint !== q.explanation);
      assert.equal(q.source, "Lesson " + full.sections[item.section].title);
      if (q.map) {
        graphs.add(q.map);
        assert.match(maps[q.map].svg, /role="img" aria-label="[^"]+"/);
        assert.doesNotMatch(maps[q.map].svg, /NaN|undefined|Infinity|<script/);
        assert.ok(maps[q.map].caption);
      }
    }
  }
  assert.equal(prompts.size, 168);
  assert.equal(graphs.size, 12);
  assert.equal(graphs.size, Object.keys(maps).length);
});

test("the algebra page and offline worker are isolated from geography", () => {
  const exam = read("app/guard/math-review/exam.html");
  const worker = read("public/math-review/offline.js");
  const route = read("app/guard/math-review/route.ts");
  const manifest = JSON.parse(read("public/math-review/manifest.webmanifest"));
  assert.equal(manifest.start_url, "/math-review/");
  assert.equal(manifest.scope, manifest.start_url);
  const revision = route.match(/"X-Bodee-Quiz-Revision": "(\d+)"/)[1];
  for (const page of [exam, worker]) {
    assert.ok(page.includes("var revision = '" + revision + "'"));
    assert.match(page, /bodee-math-review-offline-v1/);
    assert.doesNotMatch(page, /test-3-review|world-geography|World Geography/);
  }
  assert.match(exam, /algebra-review-score-v1/);
  assert.equal(exam.split("__EXAM_DATA__").length, 2);
  new Script(exam.match(/<script>([\s\S]*?)<\/script>/)[1]);
  new Script(worker);
});
