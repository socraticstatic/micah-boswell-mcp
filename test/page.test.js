// The landing page, read as text: the faults seen when it was looked at enlarged on 2026-12-10.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const rule = (sel) => (css.match(new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}')) || [])[1] || '';

describe('landing page finish', () => {
  it('the title does not leave one word alone on its last line', () => {
    expect(rule('h1')).toMatch(/text-wrap: balance/);
  });
  it('paragraphs, rules and code blocks share one right edge', () => {
    expect(rule('p')).not.toMatch(/max-width/);
  });
  it('a long command wraps inside its box and is never cut at the edge', () => {
    // One shell line wraps. Blocks with their own line structure keep it and scroll on a narrow screen.
    expect(rule('pre.line')).toMatch(/white-space: pre-wrap/);
    expect(rule('pre.line')).toMatch(/overflow-wrap: anywhere/);
    expect(html).toContain('<pre class="line"><code>claude mcp add');
    expect(html.match(/<pre class="line">/g)).toHaveLength(1);
  });
  it('a date or a registry name never breaks at its hyphen', () => {
    expect(rule('.nb')).toMatch(/white-space: nowrap/);
    expect(html).toMatch(/<time class="nb" datetime="\d{4}-\d{2}-\d{2}">/);
    // It may break after the slash, the one place a reader expects, so a 320px phone does not scroll sideways.
    expect(html.match(/<span class="nb">io\.github\.socraticstatic\/<\/span><wbr><span class="nb">micah-boswell<\/span>/g)).toHaveLength(2);
  });
});

describe('landing page facts', () => {
  it('the footer date is the date of the bundled facts', () => {
    const facts = JSON.parse(readFileSync(path.join(ROOT, 'data/facts.json'), 'utf8'));
    const m = html.match(/Facts last refreshed <time class="nb" datetime="([^"]+)">([^<]+)<\/time>/);
    expect(m, 'the footer carries a <time>').toBeTruthy();
    expect(m[1]).toBe(facts.lastUpdated);
    expect(m[2]).toBe(facts.lastUpdated);
  });
  it('the structured data names the version that is shipped', () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    expect(ld.softwareVersion).toBe(pkg.version);
  });
});

describe('the sync keeps the footer date in step', () => {
  it('stampPage rewrites the date in the footer and nothing else', async () => {
    const { stampPage } = await import('../scripts/lib/career-format.mjs');
    const out = stampPage(html, '2031-01-02');
    expect(out).toContain('Facts last refreshed <time class="nb" datetime="2031-01-02">2031-01-02</time>');
    expect(out.length).toBe(html.length);
    expect(stampPage(out, '2031-01-02')).toBe(out);
  });
});
