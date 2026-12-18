// Offline checks. Supply the merged Apache file and its original private copy.
// No outbound requests. Do not commit the live configuration or its backup.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fragment = readFileSync(new URL('./public-guard.conf', import.meta.url), 'utf8');
const load = file => readFileSync(file, 'utf8');
const [candidate, original] = process.argv.slice(2);
assert.ok(candidate && original, 'Usage: node verify.mjs candidate original');
const before = load(original);
const after = load(candidate);
const anchor = 'RewriteOptions AllowNoSlash\n';
assert.equal(before.split(anchor).length, 2);
assert.ok(!before.includes('BEGIN CNC public guard'));
assert.ok(!/^[ \t]*Header\b.*\bStrict-Transport-Security\b/im.test(before));
assert.ok(after === before.replace(anchor, () => anchor + fragment), 'Unexpected changes outside the guard');
assert.ok(fragment.includes("expr=%{HTTPS} == 'on'"));
assert.ok(!/includeSubDomains|preload/i.test(fragment));
assert.ok(!/Header\s+(?:always\s+|onsuccess\s+)?(?:unset|edit)|SetEnv|Redirect|ProxyPass|SetHandler/i.test(fragment.replaceAll('Header onsuccess unset Cache-Control','')));
assert.ok(fragment.includes('Header always set Cache-Control "private, no-store"'));
assert.ok(fragment.includes('Require all denied'));
assert.ok(fragment.includes('!^(GET|HEAD|OPTIONS)$'));
const studioPrivacy = '<Files "studio-gate.php">\n    Header onsuccess unset Cache-Control\n    Header always set Cache-Control "private, no-store"\n</Files>';
assert.equal(fragment.split(studioPrivacy).length, 2);
assert.ok(!/studio-|^RewriteRule .*api\//m.test(fragment.replace(studioPrivacy, '')));
assert.ok(before.includes('studio-gate.php') && before.includes('^api/'));
assert.ok(fragment.includes("frame-ancestors 'self'") && fragment.includes('SAMEORIGIN'));
console.log('Verified exact guard-only insertion and preserved application rules.');
