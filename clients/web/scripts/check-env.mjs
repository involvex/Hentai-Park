import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { assertSupportedNode } from './node-version.mjs';
try{assertSupportedNode();}catch(error){console.error(error.message);process.exit(1);}
const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const expected=pkg.packageManager.split('@').at(-1);
const bunBin=process.platform==='win32'?'bun.exe':'bun';
const version=spawnSync(bunBin,['--version'],{encoding:'utf8',windowsHide:true});
if(version.status!==0||version.stdout.trim()!==expected){console.error(`需要 Bun ${expected}。安装 https://bun.com 后重试。`);process.exit(1);}
console.log(`环境检查通过：Node ${process.versions.node} / Bun ${expected}`);
