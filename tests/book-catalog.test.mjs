import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildSync } from "esbuild";

const books = JSON.parse(readFileSync("data/books.json", "utf8"));
const { outputFiles } = buildSync({
  stdin: {
    contents: 'export * from "./data/newest-books"; export * from "./data/chapters";',
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, format: "esm",
});
const { newestBooks, chapterNumber, chapterTitle } = await import(
  "data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64")
);

test("the newest shelf links to five distinct catalog entries", () => {
  assert.equal(newestBooks.length, 5);
  assert.equal(new Set(newestBooks.map(book => book.slug)).size, 5);
  for (const book of newestBooks) {
    assert.equal(books.filter(item => item.slug === book.slug).length, 1);
    assert.match(book.youtubeVideoId, /^[\w-]{11}$/);
  }
});

test("Hoyle’s Mouth has a playable introduction and 24 numbered chapters", () => {
  const book = books.find(item => item.slug === "the-mystery-of-hoyles-mouth");
  assert.equal(book.youtubeVideoId, "xi_INLF7qX4");
  assert.equal(book.printEdition.format, "Hardcover");
  assert.equal(book.duration, "2:48:15");
  const [intro, ...chapters] = book.chapters;
  assert.equal(intro.timestamp, 0);
  assert.equal(chapterNumber(intro.title), undefined);
  assert.equal(chapters.length, 24);
  for (const [i, chapter] of chapters.entries()) {
    assert.equal(chapterNumber(chapter.title), String(i + 1));
    assert.ok(chapter.timestamp > book.chapters[i].timestamp && chapter.timestamp < 10095);
  }
  assert.equal(chapterTitle(chapters[0].title), "Taking French Leave");
  assert.equal(chapters[0].timestamp, 16);
  assert.equal(chapters.at(-1).timestamp, 9546);
});
