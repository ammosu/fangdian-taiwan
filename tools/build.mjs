// parks/*/park.json + site/ -> dist/   (plain static files; every link is relative, so it works under any path)
import fs from 'node:fs'; import path from 'node:path';
import { rollup } from 'rollup'; import { nodeResolve } from '@rollup/plugin-node-resolve'; import { minify } from 'terser';
import { homePage, parkPage } from '../site/pages.mjs';
process.chdir(path.resolve(import.meta.dirname, '..'));
const J = (p) => JSON.parse(fs.readFileSync(p, 'utf8')), OUT = 'dist';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/.nojekyll`, '');
fs.copyFileSync('site/style.css', `${OUT}/style.css`); fs.copyFileSync('site/icon.svg', `${OUT}/icon.svg`);
const parks = fs.readdirSync('parks').filter((d) => fs.existsSync(`parks/${d}/park.json`)).map((d) => ({ ...J(`parks/${d}/park.json`), plan: fs.existsSync(`parks/${d}/plan.json`) ? J(`parks/${d}/plan.json`) : null }));
parks.sort((a, b) => a.city.localeCompare(b.city, 'zh-Hant') || a.name.localeCompare(b.name, 'zh-Hant'));
const json = { name: 'json', transform: (code, id) => (id.endsWith('.json') ? { code: `export default ${code}`, map: null } : null) };
async function scene(park, to) {
  const from = `parks/${park.slug}/${park.scene.dir}`; fs.mkdirSync(`${to}/assets/tex`, { recursive: true });
  const bundle = await rollup({ input: `${from}/src/main.js`, plugins: [json, nodeResolve()], onwarn(w, warn) { if (w.code !== 'CIRCULAR_DEPENDENCY') warn(w); } });
  const { output } = await bundle.generate({ format: 'es', inlineDynamicImports: true });
  const notice = fs.readFileSync('node_modules/three/LICENSE', 'utf8').trim();
  fs.writeFileSync(`${to}/viewer.js`, `/*! three.js\n${notice}\n*/\n` + (await minify(output[0].code, { module: true, compress: { passes: 2 }, format: { comments: false } })).code);
  fs.copyFileSync(`${from}/index.html`, `${to}/index.html`); fs.copyFileSync(`${from}/src/interface.css`, `${to}/interface.css`);
  const used = new Set(Object.values(J(`${from}/assets/scene.json`).mats).flatMap((m) => (m.tex ? [m.tex.f, m.tex.n] : [])).filter(Boolean));
  for (const f of fs.readdirSync(`${from}/assets`).filter((f) => f.includes('.')).concat([...used])) fs.copyFileSync(`${from}/assets/${f}`, `${to}/assets/${f}`);
}
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(`${d}/${e.name}`) : fs.statSync(`${d}/${e.name}`).size), 0);
for (const p of parks) {
  const to = `${OUT}/parks/${p.slug}`; fs.mkdirSync(to, { recursive: true });
  for (const f of ['cover.jpg', 'og.jpg']) if (fs.existsSync(`parks/${p.slug}/${f}`)) fs.copyFileSync(`parks/${p.slug}/${f}`, `${to}/${f}`);
  if (p.scene) { await scene(p, `${to}/3d`); p.scene.mb = Math.round(size(`${to}/3d`) / 1e6); }
  fs.writeFileSync(`${to}/index.html`, parkPage(p));
}
fs.writeFileSync(`${OUT}/index.html`, homePage(parks));
console.log(`${parks.length} park(s), ${(size(OUT) / 1e6).toFixed(1)} MB -> ${OUT}/`);
