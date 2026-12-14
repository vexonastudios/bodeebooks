import booksData from "./books.json";

const newestSlugs = [
  "the-boy-knight",
  "a-dangerous-friend",
  "the-hidden-treasure",
  "hayslope-grange",
  "the-siege-of-fort-duncan",
];

export const newestBooks = newestSlugs
  .map((slug) => booksData.find((book) => book.slug === slug))
  .filter((book) => book !== undefined);
