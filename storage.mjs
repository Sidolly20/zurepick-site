// Small JSON helpers used by the build. readJson(file) throws on a bad file; readJson(file, fallback) returns the fallback instead.
import fs from 'node:fs';
import path from 'node:path';

export function readJson(file, ...rest) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (rest.length) return rest[0];
    throw err;
  }
}

// Writes to a temp file first, then renames, so an interrupted run never leaves half a JSON file behind.
export function atomicJsonText(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
