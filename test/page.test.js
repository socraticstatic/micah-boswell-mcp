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

// Site gate look, 2026-12-10 (second pass): what the first pass left.
describe('landing page on a phone', () => {
  it('the endpoint never breaks mid-word: it shrinks to fit, then breaks before the path', () => {
    expect(rule('.endpoint')).not.toMatch(/word-break: break-all/);
    expect(rule('.endpoint')).toMatch(/font-size: clamp\(/);
    expect(html).toContain('<p class="endpoint"><code><span class="nb">https://micah-boswell-mcp.vercel.app</span><wbr><span class="nb">/mcp</span></code></p>');
  });
  it('a code block that scrolls sideways can be reached and scrolled from the keyboard', () => {
    const blocks = html.match(/<pre[^>]*>/g);
    expect(blocks).toHaveLength(3);
    for (const b of blocks.filter((x) => !x.includes('class="line"'))) {
      expect(b).toMatch(/tabindex="0"/);
      expect(b).toMatch(/role="region"/);
      expect(b).toMatch(/aria-label="[^"]+"/);
    }
    expect(rule('pre:focus-visible')).toMatch(/outline: /);
  });
  it('the four nav links hold one line at 320', () => {
    const narrow = css.match(/@media \(max-width: 340px\) \{ nav\.site \{([^}]*)\}/);
    expect(narrow, 'a rule for the narrowest phones').toBeTruthy();
    expect(narrow[1]).toMatch(/font-size: 0\.66rem/);
  });
  it('a file name or a domain in running text never breaks at its hyphen', () => {
    expect(html).toContain('<a class="nb" href="https://micahboswell.design/llms-full.txt">llms-full.txt</a>');
    expect(html).toContain('<a class="nb" href="https://conscious-shell.com/llms.txt">conscious-shell.com/llms.txt</a>');
    expect(html).toContain('from <span class="nb">conscious-shell.com</span>.');
  });
  it('the opening line does not end on one word', () => {
    expect(rule('.dek')).toMatch(/text-wrap: balance/);
  });
});

describe('landing page links', () => {
  it('does not send anyone to the Smithery listing, which is gone', () => {
    // 404 in a browser on 2026-12-10; Smithery shut its gateway on 2026-10-31.
    expect(html).not.toMatch(/smithery/i);
    expect(readFileSync(path.join(ROOT, 'README.md'), 'utf8')).not.toMatch(/smithery/i);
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
