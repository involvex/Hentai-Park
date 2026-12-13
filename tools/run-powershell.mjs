#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

function exists(path) {
  try {
    accessSync(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function resolvePowerShell() {
  const candidates = [];
  if (process.env.SystemRoot) {
    candidates.push(join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'));
  }
  candidates.push('powershell.exe', 'pwsh');
  for (const candidate of candidates) {
    if (candidate.includes('\\') || candidate.includes('/')) {
      if (exists(candidate)) return candidate;
      continue;
    }
    const result = spawnSync(candidate, ['-NoProfile', '-Command', 'exit 0'], {
      stdio: 'ignore',
      windowsHide: true,
      shell: false,
    });
    if (!result.error && result.status === 0) return candidate;
  }
  console.error('未找到 powershell.exe 或 pwsh。');
  process.exit(1);
}

const scriptArg = process.argv[2];
if (!scriptArg) {
  console.error('用法：node tools/run-powershell.mjs <script.ps1> [args...]');
  process.exit(2);
}

const script = isAbsolute(scriptArg) ? scriptArg : resolve(process.cwd(), scriptArg);
if (!exists(script)) {
  console.error(`脚本不存在：${script}`);
  process.exit(1);
}

const shell = resolvePowerShell();
const result = spawnSync(shell, ['-NoProfile', '-File', script, ...process.argv.slice(3)], {
  stdio: 'inherit',
  windowsHide: true,
  shell: false,
});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
