// post-x-promote-make-your-own-bounty-01 (Node 22, standard library only).
// Reads POST.json from MAKEFUN_BOT_DIR, checks that `url` is an x.com or
// twitter.com status link, and copies POST.json to MAKEFUN_OUTPUT_DIR.
//
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node --experimental-strip-types main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const STATUS_URL = /^https:\/\/(?:x|twitter)\.com\/[^/?#\s]+\/status\/(\d+)\/?$/;

/** Parse POST.json text. Returns the status link and its numeric id, or throws. */
export function parsePostUrl(raw: string): { url: string; statusId: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('POST.json is not valid JSON');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('POST.json must be a JSON object with a "url" field');
  }
  const url = (parsed as { url?: unknown }).url;
  if (typeof url !== 'string' || url.length === 0) {
    throw new Error('POST.json "url" must be a non-empty string (https://x.com/<handle>/status/<digits>)');
  }
  let host: string;
  let pathname: string;
  try {
    const u = new URL(url);
    host = u.host;
    pathname = u.pathname;
  } catch {
    throw new Error(`url is not a valid URL (expected https://x.com/<handle>/status/<digits>): ${url}`);
  }
  const match = STATUS_URL.exec(url);
  if (host !== 'x.com' && host !== 'twitter.com') {
    throw new Error(`url host must be x.com or twitter.com, got "${host}" in ${url}`);
  }
  if (!match || !/^\/[^/]+\/status\/\d+\/?$/.test(pathname)) {
    throw new Error(`url must be https://x.com/<handle>/status/<digits> (or twitter.com); got path "${pathname}"`);
  }
  return { url, statusId: match[1] };
}

const source = join(BOT_DIR, 'POST.json');
let raw: string;
try {
  raw = readFileSync(source, 'utf8');
} catch (err) {
  console.error(`POST.json could not be read from ${BOT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}

let parsed: { url: string; statusId: string };
try {
  parsed = parsePostUrl(raw);
} catch (err) {
  console.error(`invalid POST.json: ${(err as Error).message}`);
  process.exit(1);
}

if (process.argv.includes('--selftest')) {
  console.log(`ok ${parsed.statusId}`);
  process.exit(0);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(source, join(OUTPUT_DIR, 'POST.json'));
} catch (err) {
  console.error(`POST.json could not be copied to ${OUTPUT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}
