import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { buildExam } from "./algebra.mjs";

export const dynamic = "force-static";

export async function GET() {
  const template = await readFile(join(process.cwd(), "app/guard/math-review/exam.html"), "utf8");
  const payload = JSON.stringify(buildExam()).replaceAll("<", "\\u003c");
  return new Response(template.replace("__EXAM_DATA__", () => payload), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Bodee-Quiz": "math-review",
      "X-Bodee-Quiz-Revision": "1",
    },
  });
}
