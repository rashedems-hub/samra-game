// يبني مجلد www/ للتطبيق (Capacitor) من نفس ملفات اللعبة.
// كل شي ينحط داخل التطبيق (Firebase و QR والخطوط)، عشان يفتح بدون نت ولا يعتمد على روابط خارجية.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'www');
const nm = join(root, 'node_modules');

rmSync(www, { recursive: true, force: true });
mkdirSync(join(www, 'vendor', 'fonts'), { recursive: true });
cpSync(join(root, 'css'), join(www, 'css'), { recursive: true });
cpSync(join(root, 'js'), join(www, 'js'), { recursive: true });
cpSync(join(root, 'app'), join(www, 'app'), { recursive: true });
cpSync(join(root, 'img'), join(www, 'img'), { recursive: true });
cpSync(join(root, 'audio'), join(www, 'audio'), { recursive: true });

// Firebase (نفس النسخة اللي في الموقع) ومكتبة رمز QR
for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-database-compat.js']) {
  copyFileSync(join(nm, 'firebase', f), join(www, 'vendor', f));
}
copyFileSync(join(nm, 'qrcode-generator', 'qrcode.js'), join(www, 'vendor', 'qrcode.js'));
// جسر Capacitor (registerPlugin) عشان app/native.js يكلّم الجوال
copyFileSync(join(nm, '@capacitor', 'core', 'dist', 'capacitor.js'), join(www, 'vendor', 'capacitor.js'));

// الخطوط: Lalezar للعناوين و Tajawal للنص (عربي ولاتيني)
let fontCss = '';
function addFonts(pkg, family, weights) {
  for (const w of weights) {
    for (const sub of ['arabic', 'latin']) {
      const file = `${pkg}-${sub}-${w}-normal.woff2`;
      const src = join(nm, '@fontsource', pkg, 'files', file);
      if (!existsSync(src)) throw new Error('missing font ' + file);
      copyFileSync(src, join(www, 'vendor', 'fonts', file));
      const range = sub === 'arabic'
        ? 'U+0600-06FF,U+0750-077F,U+0870-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FEFC'
        : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
      fontCss += `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${w};src:url(fonts/${file}) format('woff2');unicode-range:${range}}\n`;
    }
  }
}
addFonts('lalezar', 'Lalezar', [400]);
addFonts('tajawal', 'Tajawal', [400, 700, 800, 900]);
writeFileSync(join(www, 'vendor', 'fonts.css'), fontCss);

// index.html: نبدّل الروابط الخارجية بالملفات المحلية ونضيف طبقة التطبيق قبل main.js
let html = readFileSync(join(root, 'index.html'), 'utf8');
const swaps = [
  [/<link rel="preconnect"[^>]*>\s*/g, ''],
  [/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="vendor/fonts.css">'],
  [/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z-]+\.js)/g, 'vendor/$1'],
  [/https:\/\/cdn\.jsdelivr\.net\/npm\/qrcode-generator@[\d.]+\/qrcode\.js/, 'vendor/qrcode.js'],
  [/(<script src="js\/main\.js[^"]*"><\/script>)/, '<script src="vendor/capacitor.js"></script>\n<script src="app/native.js"></script>\n$1'],
  [/(<\/head>)/, '<link rel="stylesheet" href="app/native.css">\n$1'],
];
for (const [re, to] of swaps) {
  const before = html;
  html = html.replace(re, to);
  if (html === before) throw new Error('build-www: pattern not found in index.html: ' + re);
}
if (/https?:\/\//.test(html.replace(/<!--[\s\S]*?-->/g, ''))) throw new Error('build-www: index.html still loads something from the internet');
html = html.replace('<body>', '<body class="native-app">');
writeFileSync(join(www, 'index.html'), html);
console.log('www/ ready');
