<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Source and deployment

Use the current `origin/main` as the development base. Old release branches
are historical. Never infer the live version from a local folder or `main`.
Use the existing explicit Vercel candidate/check/promote procedure.
Keep automatic Git deployment disabled for main in vercel.json. Verify
Bodee Bikes with the release check. See [the source map](docs/source-baselines.md).
This repository is public. Keep private pilots, family data and secrets out.
