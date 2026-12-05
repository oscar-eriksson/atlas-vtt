# Working on this fork

This fork is Atlas VTT as upstream ships it, plus the features its owner plays with. It is **not** sent upstream:
upstream did not take these changes, so the fork keeps them itself and follows upstream by merging.

## Remotes

- `upstream` is Atlas VTT, `atlas-vtt/atlas-vtt` (formerly `ByteMirror/atlas-vtt`).
- `origin` is this fork, `oscar-eriksson/atlas-vtt`.

## One branch

`main` is upstream's stable release (`upstream/main`) with the fork's commits on top, merged in at each upgrade: create-map-from-image (right-click menu and command), the statblock import's count filters, the grid read from
a map's file name, the Size tab of Grid Alignment, moving a level's image under the grid (with ghosts of the levels
next to it), a TrueScale toggle (Shift+K and the command palette), the command that shows or hides every pin's name,
and a ring for timers in the player view. Opening scenes the fork saved before it took upstream's levels
(`forkSceneMigration.ts`) is one too. The fork's own notes (this file) are commits in the same line.

Area templates, map rotation on import, pin titles, floors and the TV viewport are gone: upstream ships the same
itself (the Measure tool's areas, TrueScale's turn, pin names, scene levels, TrueScale), and the fork uses those.

New work is a commit on `main`. Keep each feature in its own commits, so a feature that upstream ships itself can
be dropped later.

## Taking in upstream

Upstream's `main` holds the stable releases, merged from `release/x.y.z`; it develops on `beta`, which the fork does
not follow. The fork **merges** upstream's `main` (never rebases), so each upgrade conflicts only where upstream and
the fork changed the same lines, once, and history is not rewritten.

1. `git fetch upstream`
2. Back up: `git tag backup/pre-<upstream version> main`, then `git switch -c merge/upstream-<version>`
3. `git merge --no-commit --no-ff upstream/main` and resolve each conflict, reading both sides. Keep in mind:
   - Take upstream's version files (`package.json`, `versions.json`, `releases.json`, `CHANGELOG.md`); keep the fork's name in `manifest.json`.
   - Objects belong to a level: a new kind of map object extends `OnOneLevel`, is placed with
     `placedOnViewedLevel` and is read with `levelObjects(state)` (a lint rule rejects `state.objects.<kind>`).
   - Settings are read with `settings.get('<key>')` and written with `settings.set('<key>', value)`.
   - Toolbar controls take their label and description from `t('toolbarEdit.<id>.label')` and `.description`.
   - Messages go through `showNotice`; a lint rule rejects `new Notice`.
   - Hotkeys must not clash with upstream's (`src/app/keyboard/mapHotkeys.ts`); a new hotkey id is appended to the list in `tests/unit/storedIds/settings.test.ts`.
   - The fork's texts exist in English only. Add each new fork key to `tests/unit/forkUntranslatedKeys.ts`; the app falls back to English for them.
   - `rerere` is on (`git config rerere.enabled true`), so a conflict fixed once is fixed the same way next time.
4. `npx tsc --noEmit -p .`, `npm run lint`, `npx vitest run --project unit` (about ten minutes: save the output to a file), `npm run build`
5. Copy `dist/main.js`, `dist/styles.css` and `manifest.json` into a test vault's plugin folder and look at the map in Obsidian.
6. Commit the merge, merge the branch into `main`, then `git push fork main` (a plain push: nothing is rewritten).

## Releasing

Bump the version in `package.json`, `manifest.json` and `versions.json`, move `changelog/Unreleased.md` to
`changelog/<version>.md` (with its frontmatter), build, push, and publish the release on the fork with
`main.js`, `manifest.json` and `styles.css` from `dist/`.
