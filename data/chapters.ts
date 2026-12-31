// The catalog includes playable introductions and prefaces before chapter 1.
const chapterPrefix = /^(?:-\s*)?(\d+)\s*[-–—]\s*/;

export function chapterNumber(title: string) {
  return title.match(chapterPrefix)?.[1];
}

export function chapterTitle(title: string) {
  return title.replace(chapterPrefix, "");
}
