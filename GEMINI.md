# DBO Basketball Academy — Persistent Project Rules

## Deployment & Git Changelog Rule (MANDATORY — REMEMBER ALWAYS)

Every time the user asks to **deploy** to production (`main` / `https://dbobasketball.vercel.app/`):

1. **Always update `CHANGELOG.md` and commit it into Git BEFORE/WITH every production deployment:**
   - Prepend a new version section at the top of `CHANGELOG.md` describing:
     - Version (`vX.Y`), date/time, and commit references (`dev` & `main`)
     - All features added, bugs fixed, and UX/data behavior changed **since the previous production deploy**
     - Exact list of modified files
     - Handoff notes for teammates who pull the repo afterwards
2. **Attach clear release notes inside Git commit & merge commit messages:**
   - The `dev` release commit and `main` merge commit (`Merge branch 'dev' (vX.Y: ...)`) must summarize what changed so teammates can inspect changes directly with `git log` or `CHANGELOG.md`.
3. **Keep `dev` and `main` synchronized across both remotes:**
   - Push the updated `CHANGELOG.md` and version bump (`APP_VERSION` in `js/config/constants.js` + `?v=...` cache-busters in `index.html`) to both `origin` (`dbo-basketball-academy.git`) and `dbobasketball` (`dbobasketball.git`) on both `dev` and `main`, then switch back to `dev`.
4. **Never lose team tracking:**
   - When the user asks what changed since the last deploy or when teammates pull/push back to the repo, compare against `CHANGELOG.md` and the latest `main` merge commit (`git log <last_deploy>..HEAD`).
