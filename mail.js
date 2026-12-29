// Pictures and postcards: kept on the phone, and sent to friends through the small server in server/setup.sql.
import { MAIL } from './config.js';
import { cleanPlace, cleanCard, mayPost } from './lib.js';

export const online = !!(MAIL.url && MAIL.key);
const ACCOUNT = 'euro-guide-account', BOX = 'euro-guide-mailbox';
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

// ---------- On this phone ----------
let base;
const database = () => base ??= new Promise((done, failed) => {
  const open = indexedDB.open('euro-guide', 1);
  open.onupgradeneeded = () => { open.result.createObjectStore('cards', { keyPath: 'id' }); open.result.createObjectStore('photos'); };
  open.onsuccess = () => done(open.result);
  open.onerror = () => { base = null; failed(open.error); };
});
// Runs one step on the stores and waits until it is really on the disk.
async function disk(mode, step) {
  const tx = (await database()).transaction(['cards', 'photos'], mode);
  const request = step(tx.objectStore('cards'), tx.objectStore('photos'));
  return new Promise((done, failed) => { tx.oncomplete = () => done(request?.result); tx.onabort = tx.onerror = () => failed(tx.error); });
}

// Your own postcards. state: 'album' (only here), 'waiting' (to be sent) or 'sent'. A deleted one stays as `gone`, so its 30 days still count.
export const cards = new Map();
export const mine = () => [...cards.values()].filter(c => !c.gone).sort((a, b) => b.at.localeCompare(a.at));
export async function loadCards() { for (const c of await disk('readonly', store => store.getAll())) cards.set(c.id, c); }
export async function saveCard(card, photo) {
  await disk('readwrite', (store, photos) => { if (photo) photos.put(photo, card.id); store.put(card); });
  cards.set(card.id, card);
}
// Removes the photo; `card` is what stays of a postcard of your own.
async function forget(id, card) {
  await disk('readwrite', (store, photos) => { photos.delete(id); if (card) store.put(card); });
  if (card) cards.set(id, card);
  URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
}

const urls = new Map();
export async function photoUrl(id) {
  if (urls.has(id)) return urls.get(id);
  let blob = await disk('readonly', (store, photos) => photos.get(id));
  if (!blob) {
    const text = online && account && await rpc('photo', { p_id: id });
    if (!text) throw new Error('no photo');
    blob = toBlob(text);
    disk('readwrite', (store, photos) => { photos.put(blob, id); }).catch(() => {}); // for offline
  }
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob));
  return urls.get(id);
}
const toBlob = base64 => new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
const toBase64 = blob => new Promise((done, failed) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result.split(',')[1]);
  reader.onerror = () => failed(reader.error);
  reader.readAsDataURL(blob);
});

// Redrawing the picture makes it small, and drops the hidden data in it, such as the exact position.
export async function shrink(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [.8, .65, .5, .35, .2]) {
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', quality));
      if (blob && blob.size < 300000 || quality === .2) return blob;
    }
  } finally { URL.revokeObjectURL(url); }
}

// ---------- Backup ----------
export async function cardsForBackup() {
  const out = [];
  for (const c of cards.values()) {
    const photo = await disk('readonly', (store, photos) => photos.get(c.id));
    out.push({ ...c, photo: photo && await toBase64(photo) });
  }
  return out;
}
export async function importCards(list, categories) {
  let added = 0;
  for (const raw of Array.isArray(list) ? list : []) {
    const card = cleanCard(raw, categories);
    if (!card || cards.has(card.id)) continue;
    let photo;
    try { photo = raw.photo && toBlob(raw.photo); } catch { continue; }
    if (!photo && !card.gone && card.state !== 'sent') continue;
    await saveCard(card, photo);
    added++;
  }
  return added;
}

// ---------- Friends ----------
export let account = read(ACCOUNT);
export let box = { friends: [], got: [], sent: [], ...read(BOX) };
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => [...crypto.getRandomValues(new Uint8Array(16))].map(n => alphabet[n % 32]).join('');
export const cleanSecret = text => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

async function call(path, body) {
  const res = await fetch(MAIL.url + path, { method: 'POST', signal: AbortSignal.timeout(40000), headers: { apikey: MAIL.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await res.text(), data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message ?? `HTTP ${res.status}`);
  return data;
}
export const rpc = (name, args, secret = account?.secret) => call(`/rest/v1/rpc/mail_${name}`, { p_secret: secret, ...args });
export async function join(name, secret = newSecret()) {
  await rpc('join', { p_name: name }, secret);
  remember({ name, secret });
}
export async function signIn(secret) {
  const { name } = await rpc('box', {}, secret); // fails when the code is unknown
  remember({ name, secret });
}
export function remember(next) {
  if (!write(ACCOUNT, next)) throw new Error('storage');
  account = next;
}

// Fetches the mailbox and sends what is waiting. Returns whether anything changed.
let syncing = Promise.resolve();
export const sync = categories => syncing = syncing.catch(() => {}).then(() => syncOnce(categories)); // one after the other, so a new postcard is never skipped
async function syncOnce(categories) {
  if (!online || !account) return false;
  const before = JSON.stringify([box, [...cards.values()]]);
  let problem;
  for (const card of [...cards.values()].filter(c => c.state === 'waiting' && !c.gone)) problem = await deliver(card) ?? problem;
  for (const card of [...cards.values()].filter(c => c.gone === 'waiting')) await rpc('delete', { p_id: card.id }).then(() => saveCard({ ...card, gone: true }));
  const fresh = await rpc('box');
  for (const c of [...fresh.got, ...fresh.sent]) c.place = cleanPlace(c.place?.id, c.place, categories); // written by somebody else's phone
  box = { ...fresh, got: fresh.got.filter(c => c.place), sent: fresh.sent.filter(c => c.place) };
  write(BOX, box);
  for (const c of box.sent) { // postcards sent or deleted with this account on another phone
    const here = cards.get(c.id);
    if (!here) await saveCard({ id: c.id, place: c.place, town: c.town ?? undefined, message: c.message, at: c.at, state: 'sent', gone: c.gone });
    else if (c.gone && !here.gone) await forget(c.id, { ...here, gone: true });
  }
  if (problem) throw problem;
  return JSON.stringify([box, [...cards.values()]]) !== before;
}

// Without a connection a postcard keeps waiting. When the server refuses it, it stays in the album.
async function deliver(card) {
  try {
    const photo = await disk('readonly', (store, photos) => photos.get(card.id));
    await rpc('send', { p_id: card.id, p_place: card.place, p_town: card.town ?? null, p_message: card.message, p_photo: await toBase64(photo) });
    if (cards.get(card.id).gone) return;
    await saveCard({ ...card, state: 'sent' });
    call('/functions/v1/notify', { secret: account.secret, id: card.id }).catch(() => {}); // only the notification; it may not be set up
  } catch (e) {
    if (!/^(too soon|too many|no friends|bad photo|bad postcard)$/.test(e.message)) return;
    if (!cards.get(card.id).gone) await saveCard({ ...card, state: 'album' });
    return e;
  }
}
export async function removeCard(id) {
  const own = cards.get(id);
  if (own) {
    await forget(id, { ...own, message: '', gone: own.state === 'album' ? true : 'waiting' });
  } else {
    await rpc('delete', { p_id: id });
    box.got = box.got.filter(c => c.id !== id);
    write(BOX, box);
    await forget(id);
  }
}
export const nextPost = place => mayPost([...cards.values()].filter(c => c.place.id === place.id && c.state !== 'album').map(c => c.at));

// Notifications: on an iPhone they only work from the home screen icon.
export const canNotify = () => !!box.pushKey && 'PushManager' in window && 'Notification' in window && Notification.permission === 'default';
export async function notifyMe() {
  if (await Notification.requestPermission() !== 'granted') return false;
  const key = Uint8Array.from(atob(box.pushKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const worker = await navigator.serviceWorker.ready;
  const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await rpc('push', { p_endpoint: subscription.endpoint });
  return true;
}
