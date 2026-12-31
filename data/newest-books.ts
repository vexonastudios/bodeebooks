import booksData from "./books.json";

const newestSlugs = [
  "the-mystery-of-hoyles-mouth",
  "the-boy-knight",
  "a-dangerous-friend",
  "the-hidden-treasure",
  "hayslope-grange",
];

export const newestBooks = newestSlugs
  .map((slug) => booksData.find((book) => book.slug === slug))
  .filter((book) => book !== undefined);
