#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

const names = ['gradle.ps1', 'gradle.cmd', 'gradle.bat', 'gradle.exe', 'gradle'];

function exists(path) {
  try {
    accessSync(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveFromPath(name) {
  const entries = (process.env.PATH ?? '').split(delimiter).filter(Boolean);
  const extensions = process.platform === 'win32'
    ? ['', ...(process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD;.PS1').split(';').filter(Boolean)]
    : [''];
  for (const entry of entries) {
    if (name.includes('.')) {
      const path = join(entry, name);
      if (exists(path)) return path;
      continue;
    }
    for (const ext of extensions) {
      const path = join(entry, name + ext);
      if (exists(path)) return path;
    }
  }
  return null;
}

function resolveGradle() {
  const fromEnv = process.env.GRADLE?.trim();
  if (fromEnv) {
    const path = isAbsolute(fromEnv) ? fromEnv : join(process.cwd(), fromEnv);
    if (!exists(path)) {
      console.error(`GRADLE 指向的可执行文件不存在：${fromEnv}`);
      process.exit(1);
    }
    return path;
  }
  for (const name of names) {
    const path = resolveFromPath(name);
    if (path) return path;
  }
  console.error('未找到 gradle。请将 gradle.ps1 / gradle 加入 PATH，或设置 GRADLE。');
  process.exit(1);
}

const gradle = resolveGradle();
const args = process.argv.slice(2);
const isPs1 = /\.ps1$/i.test(gradle);
const powershell = process.env.SystemRoot
  ? join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  : 'powershell.exe';
const command = isPs1 ? powershell : gradle;
const commandArgs = isPs1 ? ['-NoProfile', '-File', gradle, ...args] : args;

const result = spawnSync(command, commandArgs, {
  stdio: 'inherit',
  windowsHide: true,
  shell: false,
});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
