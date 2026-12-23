# Skill Atlas

A local CLI with a browser UI for exploring and managing agent skills, packs, and installation scope. The standalone CLI embeds a Bun runtime; source development uses Node.js. The UI uses React, shadcn/ui with Radix primitives, Tailwind CSS, Lucide icons, and a locally bundled Geist font.

## Preview

![Skill Atlas with the Swarm AI inspired interface](docs/images/skill-atlas-swarm-preview.png)

Explore all installed skills in one searchable grid, then inspect or manage each installation from the side panel.

## Install

macOS (Apple Silicon or Intel) and Linux (ARM64 or x64):

```sh
curl -fsSL https://raw.githubusercontent.com/ikaushiksharma/skill-atlas/main/install.sh | sh
```

The installer downloads a standalone executable from GitHub Releases, verifies its SHA-256 checksum, and installs it into `~/.local/bin`. Node.js, npm, and Bun are not required. If that directory is not in your PATH, add it to your shell configuration. The installer prints the directory and does not edit your shell profile.

Windows x64: download `skill-atlas-windows-x64.exe` from [GitHub Releases](https://github.com/ikaushiksharma/skill-atlas/releases/latest), rename it to `skill-atlas.exe`, and place it in a directory on PATH.

## Use

```sh
skill-atlas                    # global skills plus the current workspace
skill-atlas .                  # current project
skill-atlas /path/to/project    # a particular project
skill-atlas ~/work/project-a ~/work/project-b
skill-atlas --no-open --port 4320
skill-atlas --json > inventory.json
skill-atlas --snapshot skills.html
skill-atlas --version
skill-atlas --help
```

The CLI opens the local UI at http://127.0.0.1:4317. If the default port is busy, it chooses a free port and prints the URL. An explicitly requested occupied port reports an error. Stop the server with Ctrl+C. All UI assets are embedded in the executable and served locally. Git is required only when importing skills from GitHub.

## Update

Run this command from any directory with a standalone build that supports self-updates:

```sh
skill-atlas --update
```

Skill Atlas checks the latest stable GitHub release. If a newer version is available, it verifies the SHA-256 checksum and runs the downloaded binary with `--version` before replacing the executable in place. Restart any running Skill Atlas sessions to use the new version. Your skills and settings stay in place.

**Upgrading from v1.1.3 or earlier?** Run the [installer](#install) again on macOS or Linux, or replace the Windows executable with the latest download. Once `skill-atlas --help` lists `--update`, you can use it for future upgrades.

For a source checkout, run `git pull --ff-only`, `npm ci`, then `npm run build` in the repository.

To install a particular version or location on macOS or Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/ikaushiksharma/skill-atlas/main/install.sh -o install-skill-atlas.sh
SKILL_ATLAS_VERSION=1.1.3 SKILL_ATLAS_INSTALL_DIR="$HOME/.local/bin" sh install-skill-atlas.sh
```

Uninstall by deleting `~/.local/bin/skill-atlas` (or your chosen installation path). Skill installations, agent settings, and local trash are preserved.

## Develop from source

Requires Node.js 20+; standalone compilation additionally requires Bun 1.3.14.

```sh
git clone https://github.com/ikaushiksharma/skill-atlas.git
cd skill-atlas
npm ci
npm start -- --root ..
```

The UI builds automatically. After editing `ui/`, run `npm run build` or restart `npm start`. Prebuilt web assets live in `public/`; the scanner and management server live in `src/`.

```sh
npm run build:binary
node scripts/build-binary.mjs bun-linux-x64-baseline
node scripts/smoke-binary.mjs dist/skill-atlas-darwin-arm64
node scripts/installer-smoke.mjs dist/skill-atlas-darwin-arm64
```

Supported binary targets: macOS ARM64/x64, Linux ARM64/x64, and Windows x64. Binaries embed the runtime and UI. Linux builds target glibc; Alpine/musl is not currently supported. Binary outputs and temporary embedding source are ignored by Git.

The release workflow runs checks, builds all five targets, smoke-tests native targets, and publishes binaries plus `SHA256SUMS` when a `v<package-version>` tag is pushed. Manual workflow runs build artifacts without publishing a release.

## Interface

- Card grid with descriptions, pack/source, agent labels, global/project scope, and installation states.
- Search, pack navigation, shadcn agent/scope/state filters, and sorting by name, pack, or installation count.
- On-demand side inspector with Overview and Instructions tabs, installation paths, link targets, and copy actions. The grid keeps its position behind the inspector.
- Light, dark, and system appearance with an electric blue accent and a point field inspired by the Swarm AI reference. Theme choice is saved locally.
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

The standalone CLI can generate this with `skill-atlas --snapshot skills.html`. Open `skills.html` directly in your browser. Search, packs, filters, theme switching, instructions and JSON export work offline. Regenerate the file to rescan. Clipboard copy depends on browser permissions. The snapshot contains local paths and skill instructions.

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

## Sponsor

If Skill Atlas is useful to you, consider [sponsoring me on GitHub](https://github.com/sponsors/ikaushiksharma) to support its development.
