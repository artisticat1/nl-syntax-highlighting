# Multilanguage Part-of-Speech Highlighter — agent context

Obsidian community plugin `multilanguage-part-of-speech-highlighter`: highlights
adjectives, nouns, adverbs, verbs, and conjunctions in the editor via a CodeMirror 6
decoration field, using per-language `compromise` NLP instances. This file is the
single source of truth for how agents work in this repo. Keep it versioned with the
code and update it whenever a convention below changes. Do not duplicate `README.md`
here.

## Stack

- TypeScript bundled by esbuild to a single `main.js` at the repo root. Package manager
  is **npm only** — do not introduce pnpm/yarn.
- NLP libraries (`compromise` + `de/es/fr/it/ja/pt-compromise`) live in devDependencies
  because esbuild bundles them into `main.js`; `obsidian` is types-only. Do not add
  runtime dependencies that would stay external.
- Tooling is standardized across the author's other plugin repos (see
  `obsidian-text-placement`): `node:test` tests bundled by `esbuild.test.mjs`, ESLint 10
  flat config (`eslint.config.mts`) with `eslint-plugin-obsidianmd`, prettier,
  dependabot + automerge workflow.

## Commands (definition of done)

```bash
npm ci            # install (npm ci in CI)
npm run dev       # watch-mode build
npm run build     # tsc --noEmit + production bundle — must pass before every commit
npm test          # node:test in tests/, bundled by esbuild.test.mjs into .test-dist/ — must pass
npm run lint      # ESLint flat config with obsidianmd rules — must pass
npm run format    # prettier --write .
npm run format:check   # CI gate
npm run version   # bump manifest.json version + versions.json entry (before tagging)
```

## Layout & conventions

- `src/main.ts` is the plugin lifecycle entry; `src/nlp.ts` holds the language registry
  and POS-span extraction (pure, testable — keep it free of Obsidian imports);
  `src/syntaxHighlight.ts` wires spans into CodeMirror; `src/settings.ts` the settings
  tab.
- Developer tests live in `tests/` as `node:test` cases (see `tests/nlp.test.ts`, which
  uses the original English compromise pipeline as a parity oracle). `npm test` bundles
  them with `esbuild.test.mjs` into `.test-dist/` (gitignored) and runs `node --test`.
- Formatting: prettier (`.prettierrc`: tabs, single quotes, width 120).
- UI copy: sentence case, short, no jargon. Build DOM with `createEl`/`createDiv` —
  never `innerHTML`. Styling via CSS classes in `styles.css` using Obsidian CSS
  variables; never attach `<style>` elements.
- Use `this.app`, never the global `app`. Register listeners with `this.register*`
  helpers; clean up in `onunload`.
- Command IDs and the plugin `id` are stable once released — never rename them.
- Prefer `async/await`, `const`/`let` (never `var`).

## CI & releases

- `.github/workflows/lint.yml` ("Node.js build") runs on every push/PR across Node
  20/22/24: `npm ci`, build, test, format:check, lint.
- Dependabot (`.github/dependabot.yml`, npm weekly) PRs are auto-merged by
  `.github/workflows/automerge.yml`, which waits for the `lint.yml` run on the PR head
  SHA and squash-merges.
- Pushing a tag triggers `.github/workflows/release.yml`: build, attest provenance,
  draft GitHub release tagged exactly as `manifest.json` `version` (no `v` prefix) with
  `main.js`, `manifest.json`, `styles.css` attached.
- Never commit `main.js`, `node_modules/`, or `.test-dist/`.

## Agent do/don't

**Do**

- Keep NLP logic in `src/nlp.ts` pure and covered by `tests/`.
- Add new languages by extending the registry in `src/nlp.ts` plus a parity test.
- Keep commands' IDs stable; provide defaults and validation in settings.

**Don't**

- Add network calls, telemetry, or remote code.
- Store or transmit vault contents.
- Commit build artifacts.

## References

- Sample plugin: https://github.com/obsidianmd/obsidian-sample-plugin
- Plugin guidelines: https://docs.obsidian.md/plugins/releasing/guidelines
- API docs: https://docs.obsidian.md
