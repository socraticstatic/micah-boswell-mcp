// Security headers live in vercel.json. Vercel already sends
// Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
// on every response, so this file does not set it again.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const vercel = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const html = readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');

const rule = (source) => vercel.headers.find((h) => h.source === source);
const mapOf = (source) => Object.fromEntries(rule(source).headers.map((h) => [h.key, h.value]));

const SHARED = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};
const DOCUMENT_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self'",
  "connect-src 'self'",
].join('; ');
const API_CSP = "default-src 'none'; frame-ancestors 'none'";

describe('security headers', () => {
  it('sets the shared headers and a report-only document policy on every route', () => {
    const map = mapOf('/(.*)');
    expect(map).toMatchObject(SHARED);
    expect(map['Content-Security-Policy-Report-Only']).toBe(DOCUMENT_CSP);
    expect(map['Content-Security-Policy']).toBeUndefined();
    expect(map['Strict-Transport-Security']).toBeUndefined();
  });

  it('uses a strict report-only policy on the API routes, and nowhere else', () => {
    for (const source of ['/mcp', '/healthz', '/api/(.*)']) {
      const map = mapOf(source);
      expect(map['Content-Security-Policy-Report-Only'], source).toBe(API_CSP);
      expect(Object.keys(map), source).toEqual(['Content-Security-Policy-Report-Only']);
    }
    const strict = vercel.headers.filter((h) => h.headers.some((x) => x.value === API_CSP)).map((h) => h.source);
    expect(strict).toEqual(['/mcp', '/healthz', '/api/(.*)']);
  });

  it('does not set an enforcing CSP or any CORS header', () => {
    for (const rule of vercel.headers) {
      for (const h of rule.headers) {
        expect(h.key, rule.source).not.toBe('Content-Security-Policy');
        expect(h.key.toLowerCase().startsWith('access-control-'), `${rule.source} ${h.key}`).toBe(false);
      }
    }
  });

  it('keeps the content-type and cache rules that were already there', () => {
    expect(mapOf('/llms.txt')['Content-Type']).toBe('text/plain; charset=utf-8');
    expect(mapOf('/server.json')['Content-Type']).toBe('application/json; charset=utf-8');
    const glama = mapOf('/.well-known/glama.json');
    expect(glama['Content-Type']).toBe('application/json; charset=utf-8');
    expect(glama['Cache-Control']).toBe('public, max-age=300');
    expect(mapOf('/(icon-512.png|icon-192.png|icon.svg)')['Cache-Control']).toBe('public, max-age=86400');
  });

  it('the document policy allows the origins the landing page actually loads', () => {
    const csp = mapOf('/(.*)')['Content-Security-Policy-Report-Only'];
    const tags = html.match(/<(?:link|script|img)\b[^>]*>/gi) || [];
    const origins = new Set();
    for (const tag of tags) {
      const rel = tag.match(/\brel="([^"]+)"/)?.[1] || '';
      const loads = tag.startsWith('<script') || tag.startsWith('<img') || /stylesheet|preload|modulepreload|icon/.test(rel);
      if (!loads) continue;
      const url = tag.match(/\b(?:href|src)="(https:[^"]+)"/);
      if (url) origins.add(new URL(url[1]).origin);
    }
    expect([...origins]).toEqual(['https://fonts.googleapis.com']);
    for (const origin of origins) expect(csp).toContain(origin);
    // The stylesheet then loads the font files from fonts.gstatic.com.
    expect(csp).toContain('https://fonts.gstatic.com');
    expect(html).toContain('<style>');
    expect(html).toContain('type="application/ld+json"');
  });
});
