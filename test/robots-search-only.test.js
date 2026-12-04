// robots.txt is search only (Micah, 2026-12-03: "Harden all my sites ... I
// want my work to be anti-scrape."). Search engines and share previews keep
// access; AI and training crawlers are disallowed. The tokens come from each
// operator's own crawler page, read 2026-12-03. Letting one back in is
// Micah's call, in his own words; do not relax this file to make room.
import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';

const body = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');

function groups(text) {
  const out = [];
  let cur = null;
  let lastAgent = false;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const i = line.indexOf(':');
    const k = line.slice(0, i).trim().toLowerCase();
    const v = line.slice(i + 1).trim();
    if (k === 'user-agent') {
      if (!cur || !lastAgent) out.push((cur = { agents: [], allow: [], disallow: [] }));
      cur.agents.push(v.toLowerCase());
      lastAgent = true;
    } else {
      lastAgent = false;
      if (cur && k === 'allow') cur.allow.push(v);
      if (cur && k === 'disallow') cur.disallow.push(v);
    }
  }
  return out;
}

const all = groups(body);
const named = (t) => all.filter((g) => g.agents.includes(t.toLowerCase()));

const AI = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
  'Google-Extended', 'GoogleOther', 'Applebot-Extended', 'PerplexityBot', 'Perplexity-User',
  'meta-externalagent', 'meta-webindexer', 'meta-externalfetcher', 'Amazonbot', 'Amzn-SearchBot',
  'Amzn-User', 'CCBot', 'Bytespider', 'DuckAssistBot', 'MistralAI-Training', 'MistralAI-Index',
  'MistralAI-User', '__usage_ai-training',
];

for (const token of AI) {
  test(`${token} is named and disallowed from the whole site`, () => {
    const gs = named(token);
    expect(gs.length, `${token} must be named, not left to *`).toBeGreaterThan(0);
    expect(gs.flatMap((g) => g.disallow)).toContain('/');
    expect(gs.flatMap((g) => g.allow)).not.toContain('/');
  });
}

for (const token of ['Googlebot', 'Bingbot']) {
  test(`${token} may still index the site`, () => {
    const gs = named(token);
    expect(gs.length).toBeGreaterThan(0);
    expect(gs.flatMap((g) => g.disallow)).not.toContain('/');
  });
}

test('the file no longer invites AI crawlers', () => {
  expect(body).not.toMatch(/open to (search engines and )?AI|AI crawlers alike|open to search and AI/i);
});
