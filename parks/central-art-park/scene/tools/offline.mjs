// Run after npm run build. No server, ES module imports or runtime requests
// for neighbouring files are needed when opening the result from file://.
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2];
if (!out?.toLowerCase().endsWith('.html')) throw Error('Expected an output .html path');
const root = path.resolve(import.meta.dirname, '../../../..');
const dist = path.join(root, 'dist/parks/central-art-park/3d');
const read = f => fs.readFileSync(path.resolve(dist, f), 'utf8');
const dataUrl = (f, type) => 'data:' + type + ';base64,' + fs.readFileSync(path.resolve(dist, f)).toString('base64');
const park = JSON.parse(read(path.join(root, 'parks/central-art-park/park.json')));
const manifest = JSON.parse(read('assets/scene.json'));
const assets = {};
const textures = new Set([
  'aggregate.webp', 'surfaces.webp', 'ground-ao.webp', 'daylight.webp', 'reflection.webp',
  ...Object.values(manifest.mats).filter(m => m.tex).map(m => m.tex.f),
]);
for (const file of textures) assets[file] = dataUrl('assets/' + file, 'image/webp');
assets['shade.bin'] = dataUrl('assets/shade.bin', 'application/octet-stream');

function escape(s) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
const links = park.sources.filter(s => s.url && s.url.startsWith('https://')).map(s =>
  '<li><a href="' + escape(s.url) + '" target="_blank" rel="noreferrer">' + escape(s.label) + '</a></li>'
).join('');
const licences = ['LICENSE', 'node_modules/three/LICENSE'].map(file =>
  '<pre>' + escape(read(path.join(root, file)).trim()) + '</pre>'
).join('');
const summary = escape(park.summary);
const css = read('interface.css') + `
#about {
  width: min(530px, 100% - 24px); max-height: calc(100% - 32px); padding: 0 22px 20px;
  background: var(--paper); color: var(--ink); border: 0; border-radius: 15px;
  overscroll-behavior: contain; line-height: 1.7; user-select: text;
}
#about::backdrop { background: #0813288c; }
#about form {
  position: sticky; top: 0; display: flex; align-items: center; justify-content: space-between;
  padding: 7px 0; background: var(--paper); border-bottom: 1px solid #1b214625;
}
#about h2 { margin: 0; font-size: 20px; }
#about button { padding-inline: 7px; }
#about a, #about button:hover { color: #185f82; }
#about p { margin: 12px 0; }
#about ul { margin: 5px 0; padding-left: 20px; }
#about details, #about .credits { font-size: 14px; }
#about summary { cursor: pointer; }
#about pre { font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }`;
const about = `<dialog id="about" aria-labelledby="park-title">
  <form method="dialog"><h2 id="park-title">中央藝文公園</h2><button autofocus>關閉 ×</button></form>
  <p><b>華山大草原遊戲場</b>　${escape(park.city + park.district + park.address)}</p>
  <p>${summary}</p>
  <p>這份離線模型根據六段未公開影片製作。位置、尺寸、地形與鏡頭外的部分為推估。滑索上的黃色帶子取自拍攝當時的畫面，實際開放狀況請看現場公告。</p>
  <p>選「平面圖」可以找到目前所在位置，點選站名能直接跳到該處。選「走走」就能從該站繼續探索。</p>
  <details><summary>參考資料（開啟連結需要網路）</summary><ul>${links}</ul></details>
  <p class="credits">模型與內容 © <a href="https://github.com/ammosu/fangdian-taiwan" target="_blank" rel="noreferrer">放電去哪裡 / ammosu</a> · <a href="https://creativecommons.org/licenses/by/4.0/deed.zh-hant" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
  <details><summary>程式碼與 Three.js 的 MIT 授權</summary>${licences}</details>
</dialog>`;
const setup = `
for (const link of document.querySelectorAll('a[href="#about"]')) {
  link.onclick = event => {
    event.preventDefault();
    document.getElementById('about').showModal();
  };
}
globalThis.centralParkAssets = ${JSON.stringify(assets)};`;
const moduleCode = read('viewer.js').replace(/<\/script/gi, '<\\/script');
const html = read('index.html')
  .replace('../../../icon.svg', () => dataUrl('../../../icon.svg', 'image/svg+xml'))
  .replace('<link rel="stylesheet" href="interface.css">', () => '<style>' + css + '</style>')
  .replace(/<noscript>.*<\/noscript>/, () => '<noscript>請啟用 JavaScript 才能開啟 3D。<p>' + summary + '</p></noscript>')
  .replaceAll('href="../"', 'href="#about" aria-haspopup="dialog"')
  .replace('‹ 公園介紹', '公園介紹')
  .replace('回公園介紹', '公園介紹')
  .replace('<script type="module" src="viewer.js"></script>', () =>
    about + '\n<script>' + setup + '</script>\n<script type="module">' + moduleCode + '</script>');
if (!html.includes('globalThis.centralParkAssets') || /<(link|script) [^>]*(href|src)="(?!data:)/.test(html)) {
  throw Error('Viewer HTML changed. Check the portable build.');
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, html);
console.log(out, (Buffer.byteLength(html) / 1e6).toFixed(2), 'MB');
