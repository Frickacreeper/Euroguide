// Draws a postcard as one picture in the size of a phone story, to share or save. Loaded only when it is needed.
const NAVY = '#17304f';
const load = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
const iconPicture = inner => load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24" fill="currentColor" color="#fff">${inner}</svg>`));
const canvas = (w, t) => Object.assign(document.createElement('canvas'), { width: w, height: t });
const font = (size, weight = 600) => `${weight} ${size}px Jost`;

// White paper with a perforated edge; w and t are multiples of `step`.
function stamp(w, t, step, color, img) {
  const c = canvas(w, t), g = c.getContext('2d'), r = step * .3, pad = step * .95;
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, t);
  g.globalCompositeOperation = 'destination-out';
  for (let x = step / 2; x < w; x += step) for (const y of [0, t]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (let y = step / 2; y < t; y += step) for (const x of [0, w]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const iw = w - 2 * pad, it = t - 2 * pad, cap = t * .19;
  g.fillStyle = color; g.fillRect(pad, pad, iw, it);
  g.fillStyle = '#ffffff30'; for (let y = pad + cap; y < t - pad; y += 9) g.fillRect(pad, y, iw, 3);
  const s = iw * .48; g.drawImage(img, w / 2 - s / 2, pad + cap + (it - cap) * .31 - s / 2, s, s);
  g.fillStyle = '#fff'; g.font = font(38); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('Wishpost', w / 2, pad + cap / 2 + 3);
  return c;
}
function postmark(g, x, y, k, town, date) { // same drawing as in the app; k = scale
  g.save(); g.translate(x, y); g.rotate(-.24); g.scale(k, k);
  g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fillStyle = '#ffffffc8'; g.fill();
  g.strokeStyle = g.fillStyle = NAVY; g.lineWidth = 2.2;
  for (const r of [38, 25]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.beginPath(); for (const q of [-18, -6, 6, 18]) { g.moveTo(40, q); g.quadraticCurveTo(50, q - 6, 59, q); g.quadraticCurveTo(69, q + 6, 78, q); } g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const [a, b] = date; g.font = font(11, 700); g.fillText(a, 0, -2); g.fillText(b, 0, 10);
  const size = Math.min(10.5, 124 / town.length); g.font = font(size, 700);
  const chars = [...town.toUpperCase()], widths = chars.map(c => g.measureText(c).width + .4), total = widths.reduce((p, q) => p + q); let at = -total / 2;
  chars.forEach((c, i) => { g.save(); g.rotate((at + widths[i] / 2) / 28); g.fillText(c, 0, -28); g.restore(); at += widths[i]; });
  g.restore();
}
function lines(g, text, width, max) {
  const out = [''];
  for (const w of text.split(' ')) {
    const t = `${out.at(-1)} ${w}`.trim();
    if (g.measureText(t).width <= width || !out.at(-1)) out[out.length - 1] = t; else out.push(w);
  }
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/.{2}$/, '…'); }
  return out;
}
async function postcard({ photo, color, icon, name, town, country, date }) {
  const where = [town, country].filter(Boolean).join(', ');
  await Promise.all([400, 600, 700].map(weight => document.fonts.load(font(20, weight), `Wishpost ${name} ${where}`))); // the letters decide which font files are needed
  const W = 1200, pad = 44, img = await load(photo), pw = W - 2 * pad, pt = Math.round(pw * img.height / img.width);
  const cv = canvas(W, 10), g0 = cv.getContext('2d'); let size = 62, title;
  do { g0.font = font(size); title = lines(g0, name, 690, 9); } while (title.length > 2 && (size -= 4) >= 42);
  if (title.length > 2) title = lines(g0, name, 690, 2);
  const row = size * 1.07, strip = 200 + (title.length - 1) * row;
  cv.height = pad + pt + strip; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, cv.height); g.drawImage(img, pad, pad, pw, pt);
  const top = pad + pt; g.fillStyle = NAVY; g.font = font(size); g.textBaseline = 'alphabetic'; title.forEach((l, i) => g.fillText(l, pad + 4, top + 82 + i * row, 690));
  const y = top + 82 + (title.length - 1) * row + 60; g.font = font(36, 400); g.fillStyle = '#4c6076'; g.fillText(where, pad + 4, y, 690);
  const s = stamp(234, 286, 26, color, await iconPicture(icon)), sx = W - pad - 234 - 26, sy = top + strip - 286 - 34;
  g.save(); g.translate(sx + 117, sy + 143); g.rotate(.05); g.shadowColor = '#17304f66'; g.shadowBlur = 16; g.shadowOffsetY = 5; g.drawImage(s, -117, -143); g.restore();
  postmark(g, sx + 2, sy + 226, 2.05, town ?? 'Wishpost', date);
  return cv;
}
// The photo fills the background out of focus. It is made tiny and enlarged in steps, because Safari cannot blur a canvas.
function blurred(img, W, T) {
  let c = img, w = img.width, t = img.height;
  const resize = (nw, nt, draw) => { const next = canvas(nw, nt), g = next.getContext('2d'); g.imageSmoothingQuality = 'high'; draw(g); c = next; w = nw; t = nt; };
  const k = Math.max(W / w, T / t), cw = W / k, ct = T / k;
  resize(288, 512, g => g.drawImage(img, (img.width - cw) / 2, (img.height - ct) / 2, cw, ct, 0, 0, 288, 512));
  while (w > 18) resize(w / 2, t / 2, g => g.drawImage(c, 0, 0, w / 2, t / 2));
  while (w < W / 2) resize(w * 2, t * 2, g => g.drawImage(c, 0, 0, w * 2, t * 2));
  return c;
}
// photo: address of the picture; icon: the inside of an SVG; date: ['14 Mar', '2027']
export async function storyPicture(p) {
  const card = await postcard(p), W = 1080, T = 1920, cv = canvas(W, T), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(blurred(await load(p.photo), W, T), 0, 0, W, T);
  g.fillStyle = '#17304f4d'; g.fillRect(0, 0, W, T); // a little darker, so that the postcard and the logo stand out
  const edge = 30; g.save(); g.beginPath(); g.rect(0, 0, W, T); g.rect(edge, edge, W - 2 * edge, T - 2 * edge); g.clip('evenodd'); // airmail border
  for (let i = -T, n = 0; i < W + T; i += 60, n++) { g.fillStyle = ['#b8302a', '#fff', '#234f8c', '#fff'][n % 4]; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 60, 0); g.lineTo(i + 60 - T, T); g.lineTo(i - T, T); g.fill(); } g.restore();
  const k = Math.min(955 / card.width, 1600 / card.height), w = card.width * k, t = card.height * k;
  g.save(); g.translate(W / 2, 915); g.rotate(-.025); g.shadowColor = '#0b122090'; g.shadowBlur = 50; g.shadowOffsetY = 18; g.imageSmoothingQuality = 'high'; g.drawImage(card, -w / 2, -t / 2, w, t); g.restore();
  const logo = await load('icon-pin-192.png'); g.font = font(34); g.textBaseline = 'middle';
  const x = W - edge - 28 - g.measureText('Wishpost').width, y = T - edge - 53;
  g.shadowColor = '#0b1220c0'; g.shadowBlur = 14;
  g.fillStyle = NAVY; g.beginPath(); g.roundRect(x - 62, y - 25, 50, 50, 11); g.fill();
  g.fillStyle = '#fff'; g.fillText('Wishpost', x, y + 2);
  g.shadowBlur = 0; g.beginPath(); g.roundRect(x - 62, y - 25, 50, 50, 11); g.clip(); g.drawImage(logo, x - 62, y - 25, 50, 50);
  return new Promise((done, failed) => cv.toBlob(blob => blob ? done(blob) : failed(new Error('no picture')), 'image/jpeg', .9));
}
