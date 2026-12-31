// يتأكد إن كل ملفات JS تنقرا بدون أخطاء صياغة
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;
for (const dir of ['js', 'app']) {
  for (const f of readdirSync(join(root, dir)).filter((n) => n.endsWith('.js'))) {
    try { new vm.Script(readFileSync(join(root, dir, f), 'utf8'), { filename: `${dir}/${f}` }); }
    catch (e) { bad++; console.error(`${dir}/${f}: ${e.message}`); }
  }
}
JSON.parse(readFileSync(join(root, 'database.rules.json'), 'utf8'));
if (bad) process.exit(1);
console.log('scripts parse fine');
