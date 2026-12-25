// npm test: every park.json is complete, every answer has a source, every source has a date
import fs from 'node:fs'; import path from 'node:path';
process.chdir(path.resolve(import.meta.dirname, '..')); const bad = []; let n = 0;
for (const d of fs.readdirSync('parks')) {
  const f = `parks/${d}/park.json`; if (!fs.existsSync(f)) { bad.push(`${d}: 缺少 park.json`); continue; } n++;
  let p; try { p = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { bad.push(`${f}: 不是有效的 JSON（${e.message}）`); continue; }
  const need = (ok, m) => { if (!ok) bad.push(`${f}: ${m}`); };
  for (const k of ['slug', 'name', 'city', 'district', 'address', 'lat', 'lon', 'map', 'tagline', 'summary', 'updated', 'facts', 'sources']) need(p[k] !== undefined && p[k] !== '', `缺少 ${k}`);
  need(p.slug === d, 'slug 要和資料夾名稱相同'); need(/^[a-z0-9-]+$/.test(d), '資料夾名稱只能用小寫英文、數字和 -');
  need(p.lat > 21.8 && p.lat < 26.5 && p.lon > 118 && p.lon < 122.1, '座標不在台灣'); need(/^\d{4}-\d{2}-\d{2}$/.test(p.updated), 'updated 要寫成 YYYY-MM-DD');
  const ids = new Set((p.sources || []).map((s) => s.id));
  for (const s of p.sources || []) { need(/^\d{4}-\d{2}(-\d{2})?$/.test(s.checked || ''), `來源 ${s.id} 缺少查證日期`); need(s.url === null || /^https:\/\//.test(s.url), `來源 ${s.id} 的網址要用 https`); }
  const q = (p.facts || []).map((x) => x.q); for (const k of ['下雨', '幾歲', '廁所']) need(q.some((x) => x.includes(k)), `至少要回答「${k}」的問題（查不到就寫還沒查到）`);
  for (const x of p.facts || []) { need(x.q && x.a, `問題或答案是空的：${x.q || '?'}`); need(x.s?.length, `「${x.q}」沒有來源`); for (const s of x.s || []) need(ids.has(s), `「${x.q}」用了不存在的來源 ${s}`); }
  if (p.cover) { need(fs.existsSync(`parks/${d}/${p.cover.file}`), '找不到封面圖'); need(p.cover.alt, '封面圖要有文字說明'); }
  const eq = (p.equipment || []).map((e) => e.id); need(new Set(eq).size === eq.length, '遊具 id 重複');
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); } console.log(`ok   ${n} 座公園的資料完整`);
