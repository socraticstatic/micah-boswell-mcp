// What the bundled data may never carry is kept in the private canon, not here.
// Resolves the same way as the career canon: IDENTITY_ROOT, else ../identity.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const rulesPath = path.join(process.env.IDENTITY_ROOT || path.join(ROOT, '..', 'identity'), 'private', 'mcp-content-rules.json');

/** The rules, or null when the private canon is not on this machine. */
export function loadContentRules(file = rulesPath) {
  if (!existsSync(file)) return null;
  const { forbidden, private_poems } = JSON.parse(readFileSync(file, 'utf8'));
  if (!forbidden?.length) throw new Error(`no content rules in ${file}`);
  return { forbidden: forbidden.map((p) => new RegExp(p, 'i')), privatePoems: private_poems || [] };
}
