// server/testenv.ts: no test reads or writes the real ~/.taskdesk (#2613). Imports nothing of Taskdesk itself, so
// this file is safe to run by hand without the preload too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const preload = path.join(import.meta.dirname, 'testenv.ts');

/** TASKDESK_DATA as a process started with the preload sees it, from this environment. */
function dataWith(env: NodeJS.ProcessEnv): string {
  return execFileSync(process.execPath, ['--import', preload, '-e', 'process.stdout.write(process.env.TASKDESK_DATA ?? "")'], { env, encoding: 'utf8' });
}

test('pnpm test loads the preload before every test file', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.test, /node --import \.\/server\/testenv\.ts --test /);
});

test('without TASKDESK_DATA a test gets a fresh folder under the tmp folder, never ~/.taskdesk', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'td-testenv-home-'));
  try {
    const env = { PATH: process.env.PATH, HOME: home };
    const a = dataWith(env);
    const b = dataWith(env);
    assert.ok(a.startsWith(os.tmpdir()), a);
    assert.ok(fs.statSync(a).isDirectory());
    assert.notEqual(a, b, 'each process its own folder');
    assert.equal(fs.existsSync(path.join(home, '.taskdesk')), false);
    for (const d of [a, b]) fs.rmSync(d, { recursive: true, force: true });
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('a TASKDESK_DATA set before the preload is kept', () => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'td-testenv-own-'));
  try {
    assert.equal(dataWith({ PATH: process.env.PATH, TASKDESK_DATA: own }), own);
  } finally {
    fs.rmSync(own, { recursive: true, force: true });
  }
});
