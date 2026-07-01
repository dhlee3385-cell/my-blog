# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A static blog site that reads Markdown files and renders them as blog posts. No build tools, no bundlers, no frameworks — plain HTML, CSS, and JavaScript only, meant to run by opening `index.html` directly or serving the folder with any static file server.

## Core constraints

- **No frameworks or libraries.** No React/Vue/Svelte, no CSS frameworks (Tailwind, Bootstrap), no build step (Webpack/Vite/etc.), no npm dependencies for the runtime site. A lightweight Markdown parser may be vendored as a single JS file if hand-written parsing becomes impractical, but prefer writing the parser by hand unless the user says otherwise.
- **Plain HTML/CSS/JS only.** Use ES modules (`<script type="module">`) instead of a bundler when splitting JS across files. Use native CSS (custom properties, `@media`, `prefers-color-scheme`) instead of preprocessors.
- **Static output.** There is no backend/server-side rendering — Markdown-to-HTML conversion happens client-side (fetch + parse) or as a simple build script (Node, run manually) that emits static HTML. Confirm which approach is in place before assuming the other.

## Design requirements

- Clean, readable typography — this is a reading-first product. Prioritize line-length, line-height, and font sizing for long-form text.
- Dark mode support via `prefers-color-scheme`, ideally with a manual toggle that persists (e.g. `localStorage`) and overrides the OS preference.
- Mobile-first responsive layout — verify at narrow viewports (~375px) as well as desktop.

## Commands

- `node build.js` (or `npm run build`) — reads everything in `posts/`, regenerates `dist/` from scratch. Run this after adding or editing any `.md` file; nothing auto-rebuilds.
- To preview: serve `dist/` with any static server (e.g. `npx serve dist`), or open `dist/index.html` directly via `file://` — both must work, see path rules below.

## Architecture

**Pipeline**: `build.js` is the entire build system (no dependencies beyond Node's `fs`/`path`). It reads `posts/*.md`, converts each to HTML with a hand-written parser, injects the result into `templates/page.html`, and writes everything to `dist/`. `dist/` is deleted and regenerated on every run — never hand-edit files there.

**Post source convention** (`posts/*.md`):
- Front matter block (`---` delimited, simple `key: value` lines, not full YAML) at the top: `title`, `date` (`YYYY-MM-DD`), `tags` (comma-separated). Missing front matter falls back to a title derived from the filename and the file's mtime as date.
- The **filename is the slug** (`hello-world.md` → `dist/posts/hello-world.html`) — no date prefix in filenames.

**Markdown parser** (inside `build.js`): a two-pass hand-rolled parser, not a vendored library.
- Pass 1 (`segmentBlocks`) splits the body into block-level tokens (heading / paragraph / list / fenced code) by scanning line-by-line.
- Pass 2 (`parseInline`) runs only on heading/paragraph/list text, never on fenced code content. Order matters: HTML-escape → pull out `` `code spans` `` into placeholders (so markdown syntax inside them survives literally) → links → bold → italic → restore code placeholders last.
- Supports: headings, paragraphs, bold/italic, links, inline code, fenced code blocks, flat (non-nested) ordered/unordered lists. Nested lists are intentionally unsupported.

**Templating**: one shared `templates/page.html` with `{{TOKEN}}` placeholders (`{{TITLE}}`, `{{CONTENT}}`, `{{ASSET_PREFIX}}`, `{{EXTRA_SCRIPT}}`), filled via plain `String.replace` in `build.js` — no templating engine.

**Path rule**: every link/asset reference in generated HTML is relative (never root-absolute like `/assets/...`), controlled by `{{ASSET_PREFIX}}` (`""` at `dist/index.html`, `"../"` under `dist/posts/`). This is what makes `dist/` work identically whether opened via `file://` or served over `http://`.

**Post list + tag filter** (`dist/index.html`): the list and filter UI are rendered client-side by `assets/js/tag-filter.js`, but the post metadata (title/date/tags/excerpt/slug) is embedded directly in the page as a `<script type="application/json" id="posts-data">` block at build time — deliberately **not** fetched at runtime, since `fetch()` of local files is blocked by some browsers under `file://`. `dist/posts.json` is also written as a standalone copy but is not read by any runtime code.

**Dark mode** (`assets/css/style.css` + `assets/js/theme.js`): CSS custom properties on `:root`, redefined under `@media (prefers-color-scheme: dark)` for OS-level auto mode, and overridden by `html[data-theme="dark|light"]` attribute selectors for the manual toggle. A small inline script at the top of `templates/page.html`'s `<head>` (before the CSS `<link>`) applies any saved `localStorage` theme synchronously to prevent a flash of the wrong theme on load. `theme.js` only handles the toggle button and persistence.

**Client-side JS is limited to exactly two files** — `theme.js` (dark mode) and `tag-filter.js` (list rendering + filtering on the index page). Everything else is static output from the build step; do not add client-side routing, fetch-based rendering, or other runtime JS.
