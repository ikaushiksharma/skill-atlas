# Skill Atlas

A local CLI with a polished browser UI for exploring agent skills, packs, and installation scope. The scanner and server use Node.js; the UI uses React, shadcn/ui with Radix primitives, Tailwind CSS, Lucide icons, and a locally bundled Inter font. Requires Node.js 20 or newer.

## Run

```sh
cd /Users/kaushiksharma/Documents/Work/Projects/skill-atlas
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

The tool reads skill files, skill lockfiles, plugin manifests and directory metadata. It does not execute skills or change installations. The server listens on loopback, rejects foreign Host headers, and exposes only its inventory and UI files. Exported JSON includes local paths and instructions. Keep exports and snapshots local unless you intend to share them.

## Development checks

```sh
npm run build
npm run typecheck
npm test
```
