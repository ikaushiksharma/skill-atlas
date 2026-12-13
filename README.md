# Skill Atlas

A local CLI with a browser UI for exploring and managing agent skills, packs, and installation scope. The scanner and server use Node.js; the UI uses React, shadcn/ui with Radix primitives, Tailwind CSS, Lucide icons, and a locally bundled Inter font. Requires Node.js 20 or newer.

## Run

```sh
git clone https://github.com/ikaushiksharma/skill-atlas.git
cd skill-atlas
npm install
npm start -- --root ..
```

The UI builds automatically and opens at http://127.0.0.1:4317. Stop with Ctrl+C. All UI assets are served locally.

```sh
node src/cli.js --root ../my-project --root ../another-project
node src/cli.js --no-open --port 4320
node src/cli.js --json > inventory.json
node src/cli.js --help
```

After editing UI source in `ui/`, run `npm run build` (or restart with `npm start`). Prebuilt assets live in `public/`. The scanner is in `src/scanner.js`.

To use a named command, run `npm link` once inside this directory, then `skill-atlas --root /path/to/workspace` from anywhere.

## Interface

- Card grid with descriptions, pack/source, agent labels, global/project scope, and installation states.
- Search, pack navigation, shadcn agent/scope/state filters, and sorting by name, pack, or installation count.
- On-demand side inspector with Overview and Instructions tabs, installation paths, link targets, and copy actions. The grid keeps its position behind the inspector.
- Light, dark, and system appearance with a shared indigo accent. Theme choice is saved locally.
- Install skills from a local skill folder or a public GitHub repository, with a review step before copying.
- Enable/disable supported Codex or Claude installations through their native settings; move individual standalone installations between scopes; remove them to a local recoverable trash.
- Filtered JSON export, rescanning, scan coverage, broken-link notices, loading and empty states.
- Desktop keyboard navigation and responsive mobile navigation. Reduced-motion preferences are respected.

| Shortcut | Action |
| --- | --- |
| Cmd/Ctrl+K or `/` | Focus search |
| Arrow keys on a card | Move between cards |
| Enter on a card | Open inspector |
| Escape | Close a menu/panel; blur search; otherwise reset filters |
| `?` | Open shortcut guide |

## Standalone HTML

```sh
npm run build
node src/cli.js --root .. --snapshot skills.html
```

Open `skills.html` directly in your browser. Search, packs, filters, theme switching, instructions and JSON export work offline. Regenerate the file to rescan. Clipboard copy depends on browser permissions. The snapshot contains local paths and skill instructions.

## Discovery and meaning of labels

Global roots are known skill directories beneath your home, including `.agents`, `.codex`, `.claude`, `.cursor`, `.gemini`, `.github`, other agent folders, and selected `.config` locations. Agent labels identify installation folders; Shared identifies a common skills directory. These labels do not verify runtime compatibility or required tools.

Project discovery starts in the current working directory (or each `--root`), includes ancestor skill folders, and searches ordinary subdirectories up to `--depth 6`. It skips project directory symlinks, hidden project directories, dependency trees, build output and caches. Skill symlinks are followed with cycle protection. Use an additional `--root` for projects outside those boundaries. This scans supported locations, not the entire disk.

Packs use plugin manifests or source repositories in skill lockfiles. Linked and identical copies are merged while preserving installation paths, agents, and projects; different contents remain separate. Codex and Claude plugin caches are inventoried with all discovered versions. Cached means present on disk, **not verified enabled**. Skills without pack metadata appear under Standalone skills; Codex system skills appear under Built-in skills.

The live UI previews each change before applying it. Codex controls use `[[skills.config]]` in the user config and may require restarting Codex. Claude controls use `skillOverrides` in user or project-local settings; they match by name and can affect same-named skills at that scope. These show the setting managed here, not an authoritative effective state when higher-priority settings apply. Plugin cache and bundled skills remain managed by their owners.

Move and remove support standalone top-level Shared, Codex and Claude folders. Dependent symlinks, special files, and destination conflicts are rejected. Moved originals and removed installations go to `.skill-atlas-trash` in the original scope; restore by moving the desired folder back and removing its timestamp suffix. Linked installs must be handled individually. Existing external skill-manager lockfiles are not modified, so those managers may report drift or restore removed skills. Moving a skill does not move agent visibility settings and may change its effective state. GitHub imports clone the selected public repository for preview; local imports can reference an absolute skill directory or a directory containing a pack. Restart with a project `--root` to make it available as an install target.

The server listens on loopback, rejects foreign Host and Origin headers for changes, and uses a session token. Exported JSON and offline snapshots include local paths and instructions. Offline snapshots are read-only and cannot manage skills.

## Development checks

```sh
npm run build
npm run typecheck
npm test
```
