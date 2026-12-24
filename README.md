<div align="center">

<img src="docs/screenshots/icon.png" width="104" alt="Meme File icon" />

# Meme File

**Your reaction video library.<br/>Tag it with chips, find it in a second, drag it straight into a chat.**

[![Build](https://github.com/Enver-Onur-Cogalan/meme-file/actions/workflows/build.yml/badge.svg)](https://github.com/Enver-Onur-Cogalan/meme-file/actions/workflows/build.yml)
[![Release](https://img.shields.io/github/v/release/Enver-Onur-Cogalan/meme-file?color=f5c542&label=release)](https://github.com/Enver-Onur-Cogalan/meme-file/releases/latest)
![Platform](https://img.shields.io/badge/platform-Windows-5cc3e8)
[![License](https://img.shields.io/badge/license-MIT-7fd47f)](LICENSE)

![Electron](https://img.shields.io/badge/Electron-44-2b2e3a?logo=electron&logoColor=9feaf9)
![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-0f172a?logo=tailwindcss&logoColor=38bdf8)
![SQLite](https://img.shields.io/badge/SQLite-FTS5-003b57?logo=sqlite&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-6-007808?logo=ffmpeg&logoColor=white)

[**Download for Windows**](https://github.com/Enver-Onur-Cogalan/meme-file/releases/latest) &nbsp;·&nbsp; [Türkçe](README.tr.md) &nbsp;·&nbsp; [Project plan](docs/PLAN.md)

<br/>

<img src="docs/demo/hero.gif" width="860" alt="Hover to scrub through a video, filter by chips, switch AND/OR, open the player" />

</div>

## Why

Reaction videos pile up by the hundreds, and finding the right one while the moment is still funny takes too long.
Meme File watches your folders, builds a thumbnail and a scrubbable preview for every clip, lets you tag them with
colorful chips, and sends the one you need to a chat in a single gesture. Your files never move; the app only adds a
tagging layer on top of them.

## Highlights

<table>
<tr>
<td width="33%" valign="top"><b>Find in seconds</b><br/>Search by name or chip, combine chips with AND/OR, scrub a clip by hovering over it.</td>
<td width="33%" valign="top"><b>Send in one move</b><br/>Drag a card into a chat or press <code>Ctrl+C</code> and paste. Works for several videos at once.</td>
<td width="33%" valign="top"><b>Summon from anywhere</b><br/><code>Ctrl+Shift+Space</code> opens a quick search over whatever you're doing, even in-game.</td>
</tr>
<tr>
<td valign="top"><b>Fits the 10 MB limit</b><br/>Trim and shrink a clip under 10 MB (or export a GIF) without touching the original.</td>
<td valign="top"><b>Plays everything</b><br/>HEVC, ProRes, AC-3 audio and mkv files get a compatible copy in the background.</td>
<td valign="top"><b>Stays fast</b><br/>Virtualized grid and SQLite full-text search; smooth 60 FPS scrolling as the library grows.</td>
</tr>
<tr>
<td valign="top"><b>Four themes with a soul</b><br/>Sticker Wall, a yellow hologram Cyberpunk, a steel-plate Modern and a Windows 98 Old School — each with its own typography, chips, motion and sound.</td>
<td valign="top"><b>Drop it in</b><br/>Drag files onto the window or press <code>Ctrl+V</code>; the Inbox even suggests chips from the file name.</td>
<td valign="top"><b>Meme text</b><br/>Add top and bottom captions to a clip, exactly as you see them in the preview.</td>
</tr>
</table>

## In action

<table>
<tr>
<td width="58%" valign="top">
<img src="docs/demo/trim.gif" alt="Trimming: the preview follows the handles" /><br/>
<b>Trim & fit to 10 MB</b> · the preview jumps to the exact frame under the handle, then loops the selection.
The estimated size updates live; the encoder picks bitrate, resolution and frame rate for the target.
</td>
<td width="42%" valign="top">
<img src="docs/demo/quick.gif" alt="Quick search: type, pick with the arrow keys, Enter to copy" /><br/>
<b>Quick search</b> · type, pick with <code>↑</code> <code>↓</code>, <code>Enter</code> copies the file. Drag works too.
</td>
</tr>
</table>

## Features

**Library**

- Add folders (subfolders included); they're watched, and new videos land in the **Inbox** for quick tagging with the number keys
- Drag files onto the window or paste them with `Ctrl+V` to copy them into your library folder
- Thumbnails, hover-scrub previews, duration and sound indicators, a badge for files over 10 MB
- Sort by date, name, size, duration or send count; favorites, most sent, duplicate detection
- **Random** opens something from whatever you are looking at right now, filters included, without repeating the last ten

**Chips**

- 24 sticker colors (8 hues × 3 tones), 2000+ icons browsable by category or search, or upload your own SVG / PNG
- Add chips from the player by typing (unknown names create a new chip), or tag many videos at once
- The Inbox suggests chips from the file name and from similar videos — `A` accepts them all
- Reorder chips by dragging; `/` opens a chip search when the list gets long
- Sort chips into your own collapsible groups: drag a chip onto a group header or right-click → *Move to group*

**Playing**

- When a clip ends it moves to the next one in the list; `L` switches between in order, loop and shuffle
- `‹` `›` or `N` / `P` to step through the list by hand

**Sending**

- Drag & drop from a card, the player or the quick search window
- `Ctrl+C` puts the actual file on the clipboard, ready for `Ctrl+V` in any chat

**Editing**

- Trim, fit to 10 MB / 50 MB, or make a GIF; the result is copied to the clipboard, and new videos inherit the chips
- Burn **meme text** onto a clip: top and bottom captions in three sizes, drawn in the preview exactly as they come out
- Select several videos and fit them all at once from the selection bar
- Rename (the file on disk too) and move to the Recycle Bin; moved or renamed files keep their chips

**App**

- **Stats** screen: totals, the last 12 months, most sent videos, chip spread and records
- Four themes with their own chips, backgrounds, motion and sound
- Interface sounds generated on the fly, one voice per theme — switch off in Settings
- Text size for the whole interface (small / medium / large)
- English and Turkish UI, following the system language
- System tray, start with Windows, automatic updates from GitHub Releases, JSON backup & restore

<details>
<summary><b>More screenshots</b></summary>
<br/>

| Player                                                    | Chip editor                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------- |
| <img src="docs/screenshots/en/player.jpg" alt="Player" /> | <img src="docs/screenshots/en/chip-editor.jpg" alt="Chip editor" /> |
| **Inbox**                                                 | **Settings**                                                        |
| <img src="docs/screenshots/en/inbox.jpg" alt="Inbox" />   | <img src="docs/screenshots/en/settings.jpg" alt="Settings" />       |

</details>

## Themes

Themes are not a palette swap: the shell, the card frames, the chip surface, the typeface, the motion profile and even the interface sounds change together. Your chip colors stay in the database and are translated onto the theme's surface.

- **Sticker Wall** — lined notebook, 3D post-it cards pinned to the wall (paper that tilts toward the cursor, light sliding across it, its colour taken from the card's chips), paper that rips off the wall when you drag it, a torn edge on videos with no chips, paper-rustle sounds
- **Cyberpunk** — boots like an OS (`NEON_PRISM_OS`), live status strip, CRT scanlines, Chakra Petch / Share Tech Mono, hologram chips whose labels tear into red and cyan on hover, cyan-and-red electric arcs crackling around the hovered card, a terminal-style player, alarm-red buttons
- **Modern** — brushed steel plates, rivets on the name strip, a light sweeping across the card, calm slow motion
- **Old School 98** — grey bevels, teal title bar, a real File/Edit/View/Help menu, a status bar (`17 objects · 20.0 MB`), classic dialog boxes and system beeps

| **Sticker Wall** · warm dark, lined notebook                               | **Cyberpunk** · yellow hologram                                             |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| <img src="docs/screenshots/themes/sticker.jpg" alt="Sticker Wall theme" /> | <img src="docs/screenshots/themes/cyber.jpg" alt="Cyberpunk theme" />       |
| **Modern** · steel plate with rivets                                       | **Old School 98** · bevelled grey, pixel type                               |
| <img src="docs/screenshots/themes/modern.jpg" alt="Modern theme" />        | <img src="docs/screenshots/themes/classic.jpg" alt="Old School 98 theme" /> |

### Safe with anti-cheat

Meme File runs next to Vanguard, Easy Anti-Cheat, Ricochet and similar software without touching them: no access to
game processes or memory, no keyboard hooks, no in-game overlay. It only reads the folders you choose, and the global
shortcut uses Windows' standard `RegisterHotKey`. The only network request is the update check.

## Design

The UI is a small design system called **Sticker Wall**: a warm dark palette, chips that look like stickers with ink
outlines and offset shadows, a lined-notebook library background, and spring-based motion everywhere (cards lean
when hovered, stickers "slap" onto the screen, removed items fly away). Motion respects the OS "reduce animations"
setting.

![#1b1814](https://img.shields.io/badge/-1b1814-1b1814?style=flat-square)
![#f4ecdc](https://img.shields.io/badge/-f4ecdc-f4ecdc?style=flat-square)
![#f5c542](https://img.shields.io/badge/-f5c542-f5c542?style=flat-square)
![#f59a3d](https://img.shields.io/badge/-f59a3d-f59a3d?style=flat-square)
![#f2665a](https://img.shields.io/badge/-f2665a-f2665a?style=flat-square)
![#ee7fb4](https://img.shields.io/badge/-ee7fb4-ee7fb4?style=flat-square)
![#b69cf2](https://img.shields.io/badge/-b69cf2-b69cf2?style=flat-square)
![#5cc3e8](https://img.shields.io/badge/-5cc3e8-5cc3e8?style=flat-square)
![#6fd6c0](https://img.shields.io/badge/-6fd6c0-6fd6c0?style=flat-square)
![#7fd47f](https://img.shields.io/badge/-7fd47f-7fd47f?style=flat-square)

Type: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) and [DM Mono](https://github.com/googlefonts/dm-mono), bundled for offline use.
The original design canvas lives in [`design/`](design/).

## Under the hood

```mermaid
flowchart LR
  subgraph Renderer["Renderer · React, sandboxed"]
    UI["Library · Player · Inbox · Quick search"] --> Store[("Zustand")]
  end
  subgraph Main["Main process · Node"]
    IPC["Typed IPC"] --> Repo[("SQLite + FTS5")]
    IPC --> Jobs["Background jobs<br/>thumbnails · previews · conversion"]
    Watch["Folder watcher"] --> Repo
    Proto["media:// protocol<br/>Range + allow-list"]
    Share["Drag and drop · clipboard"]
    Updater["electron-updater"]
  end
  Store <-->|preload bridge| IPC
  UI -->|videos and thumbnails| Proto
  IPC --> Share
  Jobs --> FF["ffmpeg"]
  Releases["GitHub Releases"] -.-> Updater
```

| Layer    | Stack                                                                                      |
| -------- | ------------------------------------------------------------------------------------------ |
| Desktop  | Electron 44 (sandbox + context isolation), electron-vite, electron-builder (NSIS)          |
| UI       | React 19, TypeScript, Tailwind CSS 4, Motion, Zustand, TanStack Virtual, Lucide            |
| Data     | Electron's built-in `node:sqlite` with FTS5 full-text search                               |
| Video    | ffmpeg: probing, thumbnails, preview strips, codec conversion, size-targeted encoding, GIF |
| Delivery | GitHub Actions on Windows, GitHub Releases, electron-updater                               |

**Engineering notes**

- **Locked-down file access.** The renderer can't touch the file system. Videos are streamed through a custom
  `media://` protocol that only serves files inside library folders, supports HTTP Range for seeking, and rejects
  path traversal.
- **Size-targeted encoding.** Bitrate is derived from the clip length and target size; resolution and frame rate
  step down at low bitrates, and the encode is retried if the output overshoots.
- **Stable identity.** Files are matched by a content hash (size + first/last 1 MB), so a video that's moved or
  renamed outside the app keeps its chips, favorite flag and send count.
- **Accent-insensitive search.** FTS5's `remove_diacritics` doesn't fold the Turkish "ı", so the index and queries
  are normalized before matching.
- **One dictionary, two processes.** Main and renderer share a type-safe translation table; a missing string is a
  compile error, and English plurals are picked without breaking animated counters.
- **Release pipeline.** A version tag builds on a Windows runner, uploads into a draft release, verifies that the
  installer and `latest.yml` are both present, then publishes; installed apps pick it up automatically.

## Performance

Measured during development on a MacBook, using Chrome DevTools Protocol metrics and real mouse-wheel input.

| Scenario                                                                   | Result                             |
| -------------------------------------------------------------------------- | ---------------------------------- |
| Library query on 5,000 videos (all / search / chip filter)                 | ~20 ms / 2 ms / 1 ms               |
| Cards rendered while scrolling a 500-video library                         | ~40 (virtualized)                  |
| Wheel scrolling with the CPU throttled 4× (p50 / p95 frame time)           | 17 ms / 18 ms, 0 frames over 33 ms |
| Main-thread work while idle, before → after fixing a refresh feedback loop | ~75% → 0%                          |

A 5,000-video performance budget runs in CI next to unit tests and ffmpeg integration tests on Windows.

## Getting started

1. Download `MemeFile-x.y.z-setup.exe` from the [latest release](https://github.com/Enver-Onur-Cogalan/meme-file/releases/latest).
2. The installer isn't code-signed, so SmartScreen shows a warning: **More info → Run anyway**.
3. Add your meme folder. Updates install themselves from then on.

### Development

```bash
npm install
npm run dev         # run the app with hot reload
npm test            # unit, performance and ffmpeg integration tests
npm run lint
npm run typecheck
```

### Releasing

```bash
npm version patch   # bumps the version and creates a tag
git push --follow-tags
```

## License

[MIT](LICENSE) © Enver Onur Çoğalan. The bundled FFmpeg binary is GPL-licensed; see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
