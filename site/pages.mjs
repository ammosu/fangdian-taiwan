const REPO = 'https://github.com/ammosu/fangdian-taiwan', SITE = 'https://ammosu.github.io/fangdian-taiwan/';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const suggest = `${REPO}/issues/new?template=park.yml`, fix = `${REPO}/issues/new?template=fix.yml`;
const ext = (url, text, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`;
const layout = ({ title, desc, root, url, image, body }) => `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#7fb6c2">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="${url}">${image ? `<meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Huninn&display=swap">
<link rel="stylesheet" href="${root}style.css">
</head>
<body>
${body}
<footer><p>公園的狀況會變，出門前請以現場和主管機關公告為準。</p><p>${ext(REPO, '原始碼與資料')}，歡迎補資料。程式 MIT 授權，內容 CC BY 4.0。</p></footer>
</body>
</html>
`;
/** closed smooth curve through the points (Catmull-Rom as cubic Beziers) */
const smooth = (P) => { const n = P.length, f = (v) => v.toFixed(2); let d = `M${P[0].map(f)}`; for (let i = 0; i < n; i++) { const [a, b, c, e] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]]; d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; } return d + 'Z'; };
/** top view of the park; every marker opens the 3D scene at that piece of equipment */
function plan(p) {
  const { bounds: [x0, y0, x1, y1], surfaces, posts, base } = p.plan, X = (x) => +(x - x0).toFixed(2), Y = (y) => +(y1 - y).toFixed(2);
  const dots = p.equipment.map((e, i) => `<a href="3d/?at=${e.id}" aria-label="${esc(e.name)}，在 3D 裡看"><circle class="hit" cx="${X(e.at[0])}" cy="${Y(e.at[1])}" r="1.15"/><circle class="dot" cx="${X(e.at[0])}" cy="${Y(e.at[1])}" r=".72"/><text x="${X(e.at[0])}" y="${Y(e.at[1]) + .29}">${i + 1}</text></a>`).join('');
  return `<svg class="plan" viewBox="0 0 ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}" role="group" aria-label="${esc(p.name)}俯視平面圖"><rect width="100%" height="100%" fill="${base}"/>${surfaces.map((s) => `<path fill="${s.color}" d="${smooth(s.points.map(([x, y]) => [X(x), Y(y)]))}"/>`).join('')}${posts.map(([x, y]) => `<circle class="post" cx="${X(x)}" cy="${Y(y)}" r=".13"/>`).join('')}${dots}</svg>`;
}
export function homePage(parks) {
  const cards = parks.map((p) => { const f = (k) => p.facts.find((x) => x.q.includes(k)); return `<article class="park">
<a class="shot" href="parks/${p.slug}/" tabindex="-1" aria-hidden="true"><img src="parks/${p.slug}/${p.cover.file}" alt="" width="1920" height="1080"></a>
<div><p class="where">${esc(p.city)}${esc(p.district)}</p><h2><a href="parks/${p.slug}/">${esc(p.name)}</a></h2><p class="tag">${esc(p.tagline)}</p>
<dl>${['下雨', '幾歲', '廁所'].map(f).map((x) => `<div><dt>${esc(x.q)}</dt><dd>${esc(x.a)}</dd></div>`).join('')}</dl>
<p class="go"><a class="btn" href="parks/${p.slug}/">看這座公園</a>${p.scene ? `<a class="btn quiet" href="parks/${p.slug}/3d/">直接逛 3D</a>` : ''}</p></div>
</article>`; }).join('\n');
  return layout({ title: '放電去哪裡｜台灣幼兒公園筆記', desc: '出門前先知道：下雨能不能玩、幾歲適合、有沒有廁所。有些公園還能先在 3D 裡逛一圈。', root: './', url: SITE, image: `${SITE}parks/${parks[0].slug}/og.jpg`, body: `<header class="floor"><div><h1>放電去哪裡</h1><p>小孩電力滿格，出門前先看：下雨能不能玩、幾歲適合、有沒有廁所。收了 3D 場景的公園，還能先進去逛一圈。</p></div></header>
<main>${cards}
<section class="next"><h2>目前收錄 ${parks.length} 座，下一座你推薦哪裡？</h2><p>填一張表就好，不用會寫程式。需要一個 GitHub 帳號。</p><p>${ext(suggest, '推薦一座公園', 'btn')}</p></section></main>` });
}
export function parkPage(p) {
  const src = Object.fromEntries(p.sources.map((s) => [s.id, s]));
  const cite = (ids) => ids.map((i) => (src[i].url ? ext(src[i].url, esc(src[i].label)) : esc(src[i].label))).join('、');
  return layout({ title: `${p.name}（${p.city}${p.district}）｜放電去哪裡`, desc: p.summary, root: '../../', url: `${SITE}parks/${p.slug}/`, image: `${SITE}parks/${p.slug}/og.jpg`, body: `<nav class="top"><a href="../../">放電去哪裡</a></nav>
<main class="one"><header><p class="where">${esc(p.city)}${esc(p.district)}</p><h1>${esc(p.name)}</h1><p class="lead">${esc(p.summary)}</p></header>
<figure class="shot"><img src="${p.cover.file}" alt="${esc(p.cover.alt)}" width="1920" height="1080">${p.scene ? `<figcaption><a class="btn" href="3d/">進去 3D 逛逛</a><span>約 ${p.scene.mb} MB，建議連 Wi-Fi 開。${esc(p.scene.note)}</span></figcaption>` : ''}</figure>
<section><h2>出門前先看</h2><dl class="facts">${p.facts.map((f) => `<div><dt>${esc(f.q)}</dt><dd><strong>${esc(f.a)}</strong><p>${esc(f.d)}</p><small>來源：${cite(f.s)}</small></dd></div>`).join('')}</dl></section>
${p.plan ? `<section><h2>有哪些遊具</h2><p>點號碼或名稱，會在 3D 裡帶你走到那件遊具前面。</p>${plan(p)}<ol class="eq">${p.equipment.map((e) => `<li><a href="3d/?at=${e.id}">${esc(e.name)}</a><span>${esc(e.note)}</span></li>`).join('')}</ol></section>` : ''}
<section><h2>怎麼去</h2><p>${esc(p.city)}${esc(p.district)}${esc(p.address)}<br>${esc(p.alias || '')}</p><p>${ext(p.map, '用 Google 地圖導航', 'btn')}</p></section>
<section class="src"><h2>資料來源</h2><ul>${p.sources.map((s) => `<li>${s.url ? ext(s.url, esc(s.label)) : esc(s.label)}<span>${s.checked} 查證</span></li>`).join('')}</ul><p>更新日期 ${p.updated}。發現寫錯或變了？${ext(fix, '回報更正')}</p></section></main>` });
}
