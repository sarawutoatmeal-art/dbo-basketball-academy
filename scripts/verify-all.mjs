#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const jsDirs = ['api', 'js', 'js/config', 'js/state', 'js/modules', 'tests'];
const filesToCheck = [path.join(rootDir, 'server.js')];

for (const dir of jsDirs) {
  const fullDir = path.join(rootDir, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const name of fs.readdirSync(fullDir)) {
    if (name.endsWith('.js')) filesToCheck.push(path.join(fullDir, name));
  }
}

for (const file of filesToCheck) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
execFileSync(process.execPath, ['--test', path.join(rootDir, 'tests', 'attendance.test.js'), path.join(rootDir, 'tests', 'api-security.test.js')], { stdio: 'inherit' });
console.log(`Verified ${filesToCheck.length} JS files + all unit test suites.`);
