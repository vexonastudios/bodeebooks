# Protecting Bodee Bikes in website releases

Start from the latest production source including `codex/bikes-auto-entry`. The
website commit `3b8edbabc70e58935291987864bc04c46f23b50d` and game commit
`a246c2bcc84b4e05aecd9e800b0ece11b7c271d0` have the same recovery tag in
their respective repositories, `bodee-bikes/managed-auto-entry-v1`.

The Vercel project build command is `npm run build:with-bikes`. Keep this
project-level requirement so a checkout predating the guard fails before
promotion. Local `npm run build` uses the same command. Never promote an old,
already-built deployment to roll back unrelated site changes. Apply the fix
on current source and rebuild.

Every build checks the website's profile, parent and session entry points,
verifies the reviewed game bundle, and simulates automatic create, join and
resume with a synthetic parent frame. CLI archives have no Git tree. Their
check uses the same pinned SHA-256 over sorted filenames and file hashes,
normalizing CRLF only for text assets.

## Updating the game

1. Run `node --test` in a clean game checkout. Export using
   `node tools/export-playtest.mjs <website-root>`. Review the diff including
   any removed or renamed assets. Keep Windows launcher JS and CSS in sync.
2. In the website run
   `npm run check:bikes -- --source <game-root> --windows <child-root>`.
   This requires both release histories, a clean game source, the Windows
   game entry and a full comparison with a fresh temporary export.
3. Only for a deliberate game update, after reviewing those changes, update
   `expected` in `scripts/check-bodee-bikes.cjs` to the reported digest from
   **that source comparison**. An export mismatch stops before the digest.
   Repeat the source comparison and run `npm run build`. Keep the original
   history requirements in place. Verify paired play, parent limits, leaving
   and code-based standalone play before promoting the candidate.
4. Back up the new sources and follow the normal candidate verification and
   promotion procedure. A source backup alone does not publish the website.
