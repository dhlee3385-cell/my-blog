'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const POSTS_DIR = path.join(ROOT, 'posts');
const DIST_DIR = path.join(ROOT, 'dist');
const TEMPLATE_PATH = path.join(ROOT, 'templates', 'page.html');
const ASSETS_SRC_DIR = path.join(ROOT, 'assets');

// ---------- fs helpers ----------

function rimraf(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// ---------- HTML escaping ----------

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ---------- front matter ----------

function parseFrontMatter(raw, fallbackTitle, fallbackDate) {
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const meta = { title: fallbackTitle, date: fallbackDate, tags: [] };

  if (!/^---\s*\r?\n/.test(text)) {
    return { meta, body: text };
  }

  const afterOpen = text.replace(/^---\s*\r?\n/, '');
  const closeMatch = afterOpen.match(/\r?\n---\s*\r?\n?/);
  if (!closeMatch) {
    return { meta, body: text };
  }

  const fmBlock = afterOpen.slice(0, closeMatch.index);
  const body = afterOpen.slice(closeMatch.index + closeMatch[0].length).replace(/^\r?\n+/, '');

  fmBlock.split(/\r?\n/).forEach((line) => {
    if (!line.trim()) return;
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) return;
    const key = line.slice(0, colonIndex).trim().toLowerCase();
    let value = line.slice(colonIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === 'tags') {
      meta.tags = value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    } else if (key === 'title') {
      meta.title = value;
    } else if (key === 'date') {
      meta.date = value;
    }
  });

  return { meta, body };
}

// ---------- markdown: block segmentation ----------

const FENCE_RE = /^```(\w*)\s*$/;
const FENCE_CLOSE_RE = /^```\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const UL_ITEM_RE = /^[-*+]\s+(.+)$/;
const OL_ITEM_RE = /^\d+\.\s+(.+)$/;
const BLANK_RE = /^\s*$/;

function isBlockStart(line) {
  return (
    FENCE_RE.test(line) ||
    HEADING_RE.test(line) ||
    UL_ITEM_RE.test(line) ||
    OL_ITEM_RE.test(line) ||
    BLANK_RE.test(line)
  );
}

function segmentBlocks(body) {
  const lines = body.split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = line.match(FENCE_RE);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines = [];
      i++;
      while (i < lines.length && !FENCE_CLOSE_RE.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push({ type: 'code', lang, raw: codeLines.join('\n') });
      continue;
    }

    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    const ulMatch = line.match(UL_ITEM_RE);
    const olMatch = line.match(OL_ITEM_RE);
    if (ulMatch || olMatch) {
      const ordered = !!olMatch;
      const itemRe = ordered ? OL_ITEM_RE : UL_ITEM_RE;
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(itemRe);
        if (!m) break;
        items.push(m[1].trim());
        i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    if (BLANK_RE.test(line)) {
      i++;
      continue;
    }

    // paragraph fallback: accumulate consecutive lines that don't start a new block
    const paraLines = [];
    while (i < lines.length && !isBlockStart(lines[i])) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

// ---------- markdown: inline parsing ----------

function parseInline(text) {
  let out = escapeHtml(text);

  const codeSpans = [];
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    const token = '⁣CODE' + codeSpans.length + '⁣';
    codeSpans.push('<code>' + code + '</code>');
    return token;
  });

  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = url.replace(/"/g, '&quot;');
    return '<a href="' + safeUrl + '">' + label + '</a>';
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  out = out.replace(/⁣CODE(\d+)⁣/g, (_, idx) => codeSpans[Number(idx)]);

  return out;
}

// ---------- markdown: block rendering ----------

function renderBlocks(blocks) {
  return blocks
    .map((block) => {
      if (block.type === 'heading') {
        return `<h${block.level}>${parseInline(block.text)}</h${block.level}>`;
      }
      if (block.type === 'paragraph') {
        return `<p>${parseInline(block.text)}</p>`;
      }
      if (block.type === 'list') {
        const tag = block.ordered ? 'ol' : 'ul';
        const items = block.items.map((item) => `<li>${parseInline(item)}</li>`).join('');
        return `<${tag}>${items}</${tag}>`;
      }
      if (block.type === 'code') {
        const langClass = block.lang ? ` class="language-${block.lang}"` : '';
        return `<pre><code${langClass}>${escapeHtml(block.raw)}</code></pre>`;
      }
      return '';
    })
    .join('\n');
}

function makeExcerpt(blocks, maxLength) {
  const firstParagraph = blocks.find((b) => b.type === 'paragraph');
  if (!firstParagraph) return '';
  let plain = firstParagraph.text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
  if (plain.length > maxLength) {
    plain = plain.slice(0, maxLength).trim() + '...';
  }
  return plain;
}

// ---------- templating ----------

function renderTemplate(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : ''
  );
}

// ---------- build ----------

function titleFromSlug(slug) {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function build() {
  rimraf(DIST_DIR);
  fs.mkdirSync(path.join(DIST_DIR, 'posts'), { recursive: true });

  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'));

  const posts = files.map((file) => {
    const filePath = path.join(POSTS_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf8');
    const slug = path.basename(file, '.md');
    const fallbackTitle = titleFromSlug(slug);
    const fallbackDate = fs.statSync(filePath).mtime.toISOString().slice(0, 10);

    const { meta, body } = parseFrontMatter(raw, fallbackTitle, fallbackDate);
    const blocks = segmentBlocks(body);
    const contentHtml = renderBlocks(blocks);
    const excerpt = makeExcerpt(blocks, 150);

    return {
      slug,
      title: meta.title,
      date: meta.date,
      tags: meta.tags,
      contentHtml,
      excerpt,
    };
  });

  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const metaList = posts.map(({ slug, title, date, tags, excerpt }) => ({
    slug,
    title,
    date,
    tags,
    excerpt,
  }));

  fs.writeFileSync(path.join(DIST_DIR, 'posts.json'), JSON.stringify(metaList, null, 2));

  posts.forEach((post) => {
    const tagsHtml = post.tags.length
      ? '<ul class="tag-list">' +
        post.tags.map((t) => `<li><a class="tag-pill" href="../index.html">${escapeHtml(t)}</a></li>`).join('') +
        '</ul>'
      : '';

    const content =
      '<a class="back-link" href="../index.html">&larr; 목록으로</a>' +
      '<article class="post">' +
      `<h1 class="post-title">${escapeHtml(post.title)}</h1>` +
      `<p class="post-date">${escapeHtml(post.date)}</p>` +
      tagsHtml +
      post.contentHtml +
      '</article>';

    const html = renderTemplate(template, {
      TITLE: `${escapeHtml(post.title)} - My Blog`,
      ASSET_PREFIX: '../',
      CONTENT: content,
      EXTRA_SCRIPT: '',
      PAGE_CLASS: 'page-post',
    });

    fs.writeFileSync(path.join(DIST_DIR, 'posts', `${post.slug}.html`), html);
  });

  const embeddedJson = JSON.stringify(metaList).replace(/</g, '\\u003c');
  const listContent =
    '<section class="hero">' +
    '<h1 class="hero-title">글 목록</h1>' +
    '<p class="hero-sub">마크다운으로 쓰고, 정적 HTML로 굽습니다.</p>' +
    '</section>' +
    '<div id="tag-filter-bar" class="tag-filter-bar"></div>' +
    '<ul id="post-list" class="post-list"></ul>' +
    `<script type="application/json" id="posts-data">${embeddedJson}</script>`;

  const indexHtml = renderTemplate(template, {
    TITLE: 'My Blog',
    ASSET_PREFIX: '',
    CONTENT: listContent,
    EXTRA_SCRIPT: '<script src="assets/js/tag-filter.js" defer></script>',
    PAGE_CLASS: 'page-index',
  });

  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), indexHtml);

  copyDir(ASSETS_SRC_DIR, path.join(DIST_DIR, 'assets'));

  console.log(`Built ${posts.length} post(s) into ${path.relative(ROOT, DIST_DIR)}`);
}

build();
