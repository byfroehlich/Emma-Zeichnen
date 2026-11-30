// node render.js [ids...]  -> out/<id>_col.png, out/<id>_dbg.png, sheet_col.png, sheet_dbg.png, checks
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const animals = JSON.parse(fs.readFileSync(path.join(DIR, 'animals.json'), 'utf8'));
const only = process.argv.slice(2);

const pageFn = async (a) => {
  const S = 2, W = 1600, H = 1200;
  const loadImg = (svg, w, h) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="${w}" height="${h}">${svg}</svg>`);
  });
  const lineIm = await loadImg(a.svg, W, H);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(lineIm, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  const line = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const l = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; line[i] = l < 140 ? 1 : 0; }
  const lab = new Int32Array(W * H).fill(-1);
  const sizes = []; let n = 0;
  const st = new Int32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (line[i] || lab[i] >= 0) continue;
    let sp = 0; st[sp++] = i; lab[i] = n; let cnt = 0;
    while (sp) { const p = st[--sp]; cnt++; const x = p % W, y = (p / W) | 0;
      if (x > 0 && !line[p - 1] && lab[p - 1] < 0) { lab[p - 1] = n; st[sp++] = p - 1; }
      if (x < W - 1 && !line[p + 1] && lab[p + 1] < 0) { lab[p + 1] = n; st[sp++] = p + 1; }
      if (y > 0 && !line[p - W] && lab[p - W] < 0) { lab[p - W] = n; st[sp++] = p - W; }
      if (y < H - 1 && !line[p + W] && lab[p + W] < 0) { lab[p + W] = n; st[sp++] = p + W; } }
    sizes.push(cnt); n++;
  }
  const bg = lab[0];
  const errs = [];
  const at = (x, y) => { x = Math.round(x * S); y = Math.round(y * S); return y * W + x; };
  const circleCheck = (name, cx, cy, r) => {
    const labs = new Set(); let lp = 0;
    for (let y = Math.floor((cy - r) * S); y <= Math.ceil((cy + r) * S); y++) for (let x = Math.floor((cx - r) * S); x <= Math.ceil((cx + r) * S); x++) {
      if ((x / S - cx) ** 2 + (y / S - cy) ** 2 > r * r) continue;
      if (x < 0 || y < 0 || x >= W || y >= H) { lp++; continue; }
      const p = y * W + x; if (line[p]) lp++; else labs.add(lab[p]);
    }
    if (lp) errs.push(`${name}: ${lp} line px`);
    if (labs.size !== 1) errs.push(`${name}: ${labs.size} regions`);
    if (labs.has(bg)) errs.push(`${name}: touches background`);
    return [...labs][0];
  };
  a.eyes.forEach((e, i) => circleCheck('eye' + i, e.x, e.y, e.r + 10));
  { const m = a.mouth; const labs = new Set(); let lp = 0;
    for (let y = (m.y - 20) * S; y <= (m.y + 40) * S; y++) for (let x = (m.x - m.w - 10) * S; x <= (m.x + m.w + 10) * S; x++) { const p = y * W + x; if (line[p]) lp++; else labs.add(lab[p]); }
    if (lp) errs.push(`mouth: ${lp} line px`); if (labs.size !== 1) errs.push(`mouth: ${labs.size} regions`); if (labs.has(bg)) errs.push('mouth bg'); }
  a.cheeks.forEach((ch, i) => { const p = at(ch.x, ch.y); if (line[p]) errs.push('cheek' + i + ' on line'); else if (lab[p] === bg) errs.push('cheek' + i + ' bg'); });
  a.spots.forEach((s, i) => circleCheck('spot' + i, s.x, s.y, s.r + 6));
  // spot spacing & overlap
  const avoid = [...a.eyes.map(e => ({ x: e.x, y: e.y, r: e.r })), ...a.cheeks.map(c => ({ x: c.x, y: c.y, r: 20 })), { x: a.mouth.x, y: a.mouth.y + 10, r: a.mouth.w + 10 }];
  a.spots.forEach((s, i) => { avoid.forEach(o => { if (Math.hypot(s.x - o.x, s.y - o.y) < s.r + o.r) errs.push(`spot${i} overlaps face feature`); });
    a.spots.forEach((t, j) => { if (j > i && Math.hypot(s.x - t.x, s.y - t.y) < 2 * Math.max(s.r, t.r)) errs.push(`spot${i}/${j} too close`); }); });
  a.wraps.forEach((w, i) => { const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y); if (L < 120 || L > 260) errs.push(`wrap${i} length ${L.toFixed(0)}`);
    for (let k = 0; k <= L; k += 1) { const x = w.a.x + (w.b.x - w.a.x) * k / L, y = w.a.y + (w.b.y - w.a.y) * k / L; const p = at(x, y); if (!line[p] && lab[p] === bg) { errs.push(`wrap${i} leaves figure at ${x.toFixed(0)},${y.toFixed(0)}`); break; } } });
  { let best = 1e9; const b = a.bump; for (let y = (b.y - 14) * S; y <= (b.y + 14) * S; y++) for (let x = (b.x - 14) * S; x <= (b.x + 14) * S; x++) if (line[y * W + x]) best = Math.min(best, Math.hypot(x / S - b.x, y / S - b.y)); if (best > 12) errs.push('bump not on outline'); }
  { const p = at(a.splinter.x, a.splinter.y); if (line[p] || lab[p] === bg) errs.push('splinter not inside'); }
  const seen = new Map();
  a.colors.forEach((cp) => { const p = at(cp.x, cp.y); if (line[p]) { errs.push(`color ${cp.x},${cp.y} on line`); return; } const L = lab[p]; if (L === bg) errs.push(`color ${cp.x},${cp.y} on bg`); if (seen.has(L)) errs.push(`color dup region ${cp.x},${cp.y}`); seen.set(L, cp.c); });
  const missing = [];
  for (let L = 0; L < n; L++) if (L !== bg && sizes[L] > 400 && !seen.has(L)) {
    const px = []; for (let i = 0; i < W * H; i++) if (lab[i] === L) px.push(i);
    const dist = new Map(); let fr = [];
    for (const p of px) { if (lab[p - 1] !== L || lab[p + 1] !== L || lab[p - W] !== L || lab[p + W] !== L) { dist.set(p, 0); fr.push(p); } }
    let last = fr[0], dd = 0;
    while (fr.length) { const nf = []; dd++; for (const p of fr) for (const q of [p - 1, p + 1, p - W, p + W]) if (lab[q] === L && !dist.has(q)) { dist.set(q, dd); nf.push(q); last = q; } if (nf.length) last = nf[0]; fr = nf; }
    const x = (last % W) / 2, y = ((last / W) | 0) / 2;
    missing.push([Math.round(x), Math.round(y)]);
    errs.push(`uncolored region size ${sizes[L]} at ${x},${y}`); }
  // compose colored
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const fillCol = new Map(); seen.forEach((cc, L) => fillCol.set(L, hex(cc)));
  const fig = document.createElement('canvas'); fig.width = W; fig.height = H; const fg = fig.getContext('2d');
  const id = fg.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const L = lab[i]; if (line[i]) continue; if (L === bg) continue; const cc = fillCol.get(L) || [255, 255, 255]; id.data[i * 4] = cc[0]; id.data[i * 4 + 1] = cc[1]; id.data[i * 4 + 2] = cc[2]; id.data[i * 4 + 3] = 255; }
  // dilate fills 2px under lines for no gaps
  fg.putImageData(id, 0, 0);
  const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d');
  const base = (ctx) => { ctx.fillStyle = '#cfe9fb'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.ellipse(800, 1150, 460, 56, 0, 0, 7); ctx.fill(); };
  base(o); o.drawImage(fig, 0, 0); o.drawImage(lineIm, 0, 0);
  // face
  o.save(); o.scale(S, S);
  a.cheeks.forEach(ch => { o.fillStyle = 'rgba(255,120,150,0.45)'; o.beginPath(); o.ellipse(ch.x, ch.y, 24, 14, 0, 0, 7); o.fill(); });
  a.eyes.forEach(e => { o.fillStyle = '#fff'; o.strokeStyle = '#222'; o.lineWidth = 6; o.beginPath(); o.arc(e.x, e.y, e.r, 0, 7); o.fill(); o.stroke();
    o.fillStyle = '#222'; o.beginPath(); o.arc(e.x + e.r * 0.08, e.y + e.r * 0.08, e.r * 0.68, 0, 7); o.fill(); o.fillStyle = '#fff';
    o.beginPath(); o.arc(e.x - e.r * 0.18, e.y - e.r * 0.2, e.r * 0.22, 0, 7); o.fill(); o.beginPath(); o.arc(e.x + e.r * 0.25, e.y + e.r * 0.25, e.r * 0.1, 0, 7); o.fill(); });
  { const m = a.mouth; o.fillStyle = '#7a2230'; o.strokeStyle = '#222'; o.lineWidth = 6; o.beginPath(); o.moveTo(m.x - m.w, m.y - 4); o.quadraticCurveTo(m.x, m.y + 2, m.x + m.w, m.y - 4); o.quadraticCurveTo(m.x, m.y + 36, m.x - m.w, m.y - 4); o.closePath(); o.fill(); o.stroke(); }
  o.restore();
  const dbg = document.createElement('canvas'); dbg.width = W; dbg.height = H; const q = dbg.getContext('2d');
  q.fillStyle = '#fff'; q.fillRect(0, 0, W, H); q.globalAlpha = 0.35; q.drawImage(fig, 0, 0); q.globalAlpha = 1; q.drawImage(lineIm, 0, 0);
  q.save(); q.scale(S, S);
  a.wraps.forEach(w => { q.strokeStyle = 'rgba(120,60,200,0.35)'; q.lineWidth = 40; q.lineCap = 'butt'; q.beginPath(); q.moveTo(w.a.x, w.a.y); q.lineTo(w.b.x, w.b.y); q.stroke(); });
  a.spots.forEach(s => { q.strokeStyle = 'red'; q.lineWidth = 4; q.beginPath(); q.arc(s.x, s.y, s.r, 0, 7); q.stroke(); });
  q.strokeStyle = 'orange'; q.lineWidth = 5; q.beginPath(); q.arc(a.bump.x, a.bump.y, a.bump.r, 0, 7); q.stroke();
  a.eyes.forEach(e => { q.strokeStyle = '#09f'; q.lineWidth = 3; q.beginPath(); q.arc(e.x, e.y, e.r, 0, 7); q.stroke(); });
  { const m = a.mouth; q.strokeStyle = '#09f'; q.strokeRect(m.x - m.w - 10, m.y - 20, 2 * m.w + 20, 60); }
  a.cheeks.forEach(c => { q.fillStyle = 'magenta'; q.beginPath(); q.arc(c.x, c.y, 6, 0, 7); q.fill(); });
  q.fillStyle = 'blue'; q.beginPath(); q.arc(a.nose.x, a.nose.y, 7, 0, 7); q.fill();
  { const s = a.splinter, r = s.angle * Math.PI / 180; q.strokeStyle = 'green'; q.lineWidth = 6; q.beginPath(); q.moveTo(s.x, s.y); q.lineTo(s.x + 50 * Math.cos(r), s.y + 50 * Math.sin(r)); q.stroke(); q.fillStyle = 'green'; q.beginPath(); q.arc(s.x, s.y, 6, 0, 7); q.fill(); }
  a.colors.forEach(cp => { q.fillStyle = '#000'; q.fillRect(cp.x - 2, cp.y - 2, 4, 4); });
  q.restore();
  return { errs, missing, regions: n - 1, col: out.toDataURL('image/png'), dbg: dbg.toDataURL('image/png') };
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  fs.mkdirSync(path.join(DIR, 'out'), { recursive: true });
  const res = [];
  const missingAll = {};
  for (const a of animals) {
    if (only.length && !only.includes(a.id)) continue;
    const r = await page.evaluate(pageFn, a);
    fs.writeFileSync(path.join(DIR, 'out', a.id + '_col.png'), Buffer.from(r.col.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(DIR, 'out', a.id + '_dbg.png'), Buffer.from(r.dbg.split(',')[1], 'base64'));
    console.log(`${a.id}: ${r.regions} regions, ${a.colors.length} colors, ${r.errs.length} errors`);
    r.errs.slice(0, 25).forEach(e => console.log('   ' + e));
    res.push(a.id);
    missingAll[a.id] = r.missing;
  }
  if (!only.length) fs.writeFileSync(path.join(DIR, 'missing.json'), JSON.stringify(missingAll));
  // contact sheets
  for (const kind of ['col', 'dbg']) {
    const imgs = res.map(id => 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, 'out', `${id}_${kind}.png`)).toString('base64'));
    const url = await page.evaluate(async (imgs) => {
      const cols = 4, tw = 600, th = 450; const rows = Math.ceil(imgs.length / cols);
      const c = document.createElement('canvas'); c.width = cols * tw; c.height = rows * th; const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < imgs.length; i++) { const im = new Image(); im.src = imgs[i]; await im.decode(); g.drawImage(im, (i % cols) * tw + 2, Math.floor(i / cols) * th + 2, tw - 4, th - 4); }
      return c.toDataURL('image/png');
    }, imgs);
    fs.writeFileSync(path.join(DIR, `sheet_${kind}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await browser.close();
})();
