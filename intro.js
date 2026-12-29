// The introduction: shown once on the first open, and again from the Album page. Loaded only when it is needed.
// All text and drawings here are fixed, so they can go in as HTML.
export function openIntro({ h, svg, ICONS, CATS, postmark }) {
  const icon = k => svg(ICONS[k] ?? CATS[k][3]).outerHTML;
  const stamp = (cat, name, place, size = '') => `<div class="at" style="${place};--c:${CATS[cat][2]}"><div class="stamp ${size}"><span class="thumb">${icon(cat)}</span><span class="cap"><b>${name}</b></span></div></div>`;
  const button = (cls, place, inner) => `<div class="at key ${cls}" style="${place}">${inner}</div>`;
  const view = '<svg viewBox="0 0 160 84" preserveAspectRatio="xMidYMax slice"><path d="M0 0h160v84H0z" fill="#bcd8e4"/><circle cx="128" cy="16" r="10" fill="#ffc53d"/><path d="M0 48 34 18l26 20 26-32 34 34 18-14 22 20v38H0z" fill="#8fb9cf"/><path d="M0 66q50-28 160-8v26H0z" fill="#2c7a3c"/><path d="M56 56V24h6v5h5v-5h6v14h14V24h6v5h5v-5h6v32z" fill="#fff"/><path d="M55 24l9-12 10 12zM86 24l9-12 10 12z" fill="#b8302a"/><path d="M76 56V47a4 4 0 0 1 8 0v9z" fill="#17304f"/><path d="M80 56q14 10-6 28h18q8-16-4-28z" fill="#ffc53d"/></svg>';
  const card = (place, width, text) => `<div class="at paper" style="${place};width:${width}px">${view}<div>${text}</div></div>`;
  const map = '<svg class="fill" viewBox="0 0 322 274" preserveAspectRatio="none"><path d="M0 0h322v274H0z" fill="#eaf0f1"/><path d="M0 60q80-30 110 20t110 10 102-40V0H0z" fill="#cfe0dc"/><path d="M-5 200q70-60 140-20t190-50" fill="none" stroke="#8fbbd1" stroke-width="20"/><path d="M40-5q20 120 90 150t70 140M-5 120q120 30 330 90M250-5q-30 120 20 290" fill="none" stroke="#fff" stroke-width="5"/></svg>';
  const eye = (x, y) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`; // a drawing of a QR code, not a real one
  const code = `<svg viewBox="0 0 21 21" shape-rendering="crispEdges"><path d="${eye(0, 0)}${eye(14, 0)}${eye(0, 14)}M8 0h2v1H8zM11 1h2v2h-2zM9 3h1v3H9zM8 8h3v1H8zM0 9h2v1H0zM3 8h2v2H3zM6 10h3v1H6zM12 5h1v4h-1zM14 8h2v2h-2zM17 9h3v1h-3zM10 11h4v1h-4zM15 12h2v2h-2zM19 11h2v3h-2zM8 13h2v3H8zM11 14h2v1h-2zM14 15h1v3h-1zM16 16h3v1h-3zM10 17h3v2h-3zM8 19h1v2H8zM17 18h1v3h-1zM19 19h2v1h-2zM12 20h3v1h-3z"/></svg>`;
  const rubber = (text, color, place) => `<span class="at rubber" style="--c:${color};${place}">${text}</span>`;

  // [title, background, drawing, steps, tip]
  const slides = [
    ['Find places around you', '#eaf0f1', map + stamp('castle', 'Castle', 'left:26px;top:28px', 'small') + stamp('lake', 'Lake', 'left:206px;top:44px', 'small') + stamp('church', 'Church', 'left:112px;top:112px', 'small') + button('', 'right:12px;bottom:14px', `${icon('go')}Near me`),
      ['Tap <b>Near me</b>, or tap anywhere on the map, to list the places within 25 km.', 'Use the buttons at the top to pick <b>castles, lakes, trails</b> and more.', 'Open a place for its story, opening hours and <b>Directions</b>.'],
      'Looking for a town? Search for it, then tap <b>Show … as a town, city or country</b> to see everything inside it.'],
    ['Collect your stamps', '#e4ebee', stamp('castle', 'Castle', 'left:24px;top:36px', 'large') + `<div class="at" style="left:16px;top:44px">${postmark({ on: '2027-03-14', town: 'Wierschem' }).outerHTML}</div>` + stamp('lake', 'Lake', 'right:18px;top:56px', 'medium') + `<div class="at been">${icon('check')}I’ve been here</div>`,
      ['Tap <b>Save</b> on places you want to see. They wait in your <b>Album</b>.', 'When you’ve been there, tap <b>I’ve been here</b>. The stamp gets a postmark with the town and date.', 'Open <b>Your year in stamps</b> to see how far you’ve travelled.'],
      'Your album is kept on this device. Save a backup now and then with the arrow at the top of the Album page.'],
    ['Send a postcard', '#cfe0e8', card('left:20px;top:18px;rotate:-3deg', 218, 'The view is worth the climb!') + button('red round-key', 'right:18px;top:20px', icon('camera')) + button('red', 'right:14px;bottom:18px', `${icon('send')}Send`),
      ['Open the place you are at and tap <b>Take a picture</b>.', 'Write on the back, then tap <b>Send</b>. It goes to <b>all your friends</b>.', 'Your picture also becomes the place’s stamp.'],
      '<b>You have to be there:</b> within 1 km, or 5 km for lakes. Further away, the picture is only saved in your album. Each place takes one postcard every 30 days.'],
    ['Add your friends', '#d9d3ec', `<div class="at phone" style="left:14px;top:46px;rotate:-4deg"><div>${code}<b>Your code</b></div></div><div class="at phone scans" style="right:14px;top:70px;rotate:4deg"><div>${code}<b>Scanning…</b></div></div>`,
      ['Go to <b>Mailbox</b>, then <b>Friends</b>, and enter your name.', 'Let a friend <b>scan your code</b>, or scan theirs. Far away? Tap <b>Send my code</b>.', 'Give them a <b>nickname</b> that only you see.'],
      'Each code works for one friend, then a new one appears. Friends only get postcards you send after you’ve added each other.'],
    ['Open your mailbox', '#cfe0e8', card('left:14px;top:16px;rotate:-4deg', 178, '<b>From Max</b>') + card('right:8px;top:62px;rotate:3deg', 178, '<b>From Lena</b>') + rubber('WOW', '#b8302a', 'left:26px;bottom:26px;rotate:-6deg') + rubber('LOVELY', '#234f8c', 'right:22px;bottom:14px;rotate:4deg'),
      ['Your friends’ postcards arrive in the <b>Mailbox</b>. New ones have a red label.', 'Open one to read it, <b>stamp a reply</b>, or tap <b>Want to go too</b> to save the place.', 'Tap <b>Tell me when a postcard arrives</b> to get notifications.'],
      'Want to read this again? Tap <b>How it works</b> at the bottom of your Album.'],
  ];

  let at = 0;
  const dots = h('div', { class: 'dots', role: 'img' }), page = h('div', { class: 'slide', 'aria-live': 'polite' });
  const before = h('button', { class: 'btn', type: 'button', onclick: () => go(at - 1) }, 'Back');
  const next = h('button', { class: 'btn primary', type: 'button', onclick: () => { if (at === slides.length - 1) dialog.close(); else go(at + 1); } });
  const dialog = h('dialog', { class: 'intro', tabindex: -1, 'aria-label': 'How Wishpost works', onclose: () => dialog.remove() },
    h('div', { class: 'intro-top' }, dots, h('button', { class: 'btn text', type: 'button', onclick: () => dialog.close() }, 'Skip')), page, h('div', { class: 'intro-keys' }, before, next));
  function go(n) {
    at = n;
    const [title, sky, drawing, steps, tip] = slides[n];
    dots.setAttribute('aria-label', `Page ${n + 1} of ${slides.length}`);
    dots.replaceChildren(...slides.map((_, i) => h('i', { class: i === n && 'on' })));
    page.innerHTML = `<div class="stamp drawing" aria-hidden="true"><div style="background:${sky}">${drawing}</div></div><h1>${title}</h1><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol><p class="tip">${tip}</p>`;
    page.scrollTop = 0;
    before.hidden = !n;
    next.textContent = n === slides.length - 1 ? 'Start exploring' : 'Next';
  }
  go(0);
  document.body.append(dialog);
  dialog.showModal();
  dialog.focus(); // otherwise Skip is outlined
}
