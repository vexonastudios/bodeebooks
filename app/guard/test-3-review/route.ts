import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-static";

export async function GET() {
  const html = await readFile(join(process.cwd(), "app/guard/test-3-review/exam.html"), "utf8");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Bodee-Quiz": "test-3-review",
      "X-Bodee-Quiz-Revision": "10",
    },
  });
}
