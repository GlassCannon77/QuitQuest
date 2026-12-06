/* ===== SAVED DATA (kept in localStorage so it survives a refresh) ===== */
const $ = id => document.getElementById(id);
const KEY = 'quitquest', HOUR = 3600000;
const fresh = () => ({ start: null, coins: 0, feed: [], quests: [], done: [], day: '', claimed: [], slots: 3,
  owned: ['blue'], skin: 'blue', stats: { breath: 0, gaming: 0, move: 0, grounding: 0, milestones: 0 } });
let S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const hours = () => S.start ? (Date.now() - S.start) / HOUR : 0;

function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $('toast').classList.remove('show'), 2500);
}

function changeCoins(amount, reason) {
  S.coins += amount;
  S.feed = [{ reason, amount }, ...S.feed].slice(0, 3); // keep the 3 newest
  if (amount > 0) toast('+' + amount + ' QUIT COINS');
  render();
}

function did(activity) { S.stats[activity]++; render(); } // counts helper use for quests

/* ===== NAVIGATION ===== */
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === name));
  document.querySelectorAll('.top button').forEach(b => b.classList.toggle('on', b.dataset.page === name));
  $('title').textContent = name === 'home' ? '' : name.toUpperCase();
}
document.querySelectorAll('.top button').forEach(b => b.onclick = () => showPage(b.dataset.page));

/* ===== QUESTS =====
   Required quests (req): fixed, can't be cleared, unlock at "at" hours, bigger rewards.
   Daily quests: random, can be cleared. "stat" = in-app quest (tracked); no stat = honor system. */
const HELPERS = ['breath', 'gaming', 'move', 'grounding'];
const QUESTS = [
  { id: 'r1', req: true, at: 0,  reward: 150, title: 'Try the Breathing helper',    check: () => S.stats.breath > 0 },
  { id: 'r2', req: true, at: 0,  reward: 250, title: 'Stay vape-free for 24 hours', check: () => hours() >= 24 },
  { id: 'r3', req: true, at: 8,  reward: 200, title: 'Claim your first milestone',  check: () => S.stats.milestones > 0 },
  { id: 'r4', req: true, at: 24, reward: 300, title: 'Try every cravings helper',   check: () => HELPERS.every(h => S.stats[h]) },
  { id: 'd1', reward: 40, stat: 'breath',    title: 'Do a breathing exercise' },
  { id: 'd2', reward: 40, stat: 'gaming',    title: 'Solve a puzzle' },
  { id: 'd3', reward: 40, stat: 'grounding', title: 'Finish a grounding exercise' },
  { id: 'd4', reward: 30, stat: 'move',      title: 'Open the Move helper' },
  { id: 'd5', reward: 50, title: 'Take a 10-minute walk' },
  { id: 'd6', reward: 25, title: 'Drink a full glass of water' },
  { id: 'd7', reward: 35, title: 'Text a friend who supports your quit' },
  { id: 'd8', reward: 35, title: 'Write down 3 reasons you are quitting' }
];
const info = q => QUESTS.find(t => t.id === q.id);

function isReady(q) {
  const t = info(q);
  if (t.check) return t.check();
  if (t.stat) return S.stats[t.stat] > q.base; // helper used since the quest was given
  return true;                                // honor system
}

function addDaily() {
  const options = QUESTS.filter(t => !t.req && !S.quests.some(q => q.id === t.id));
  if (S.quests.length >= S.slots || !options.length) return;
  const t = options[Math.floor(Math.random() * options.length)];
  S.quests.push({ id: t.id, base: S.stats[t.stat] || 0 });
  render();
}

function assignQuests() {
  QUESTS.filter(t => t.req && hours() >= t.at && !S.done.includes(t.id) && !S.quests.some(q => q.id === t.id))
    .forEach(t => S.quests.unshift({ id: t.id }));
  const today = new Date().toDateString();
  if (S.day !== today) { // new day: swap in fresh daily quests
    S.day = today;
    S.quests = S.quests.filter(q => info(q).req);
    while (S.quests.length < S.slots) addDaily();
  }
}

function completeQuest(i) {
  const t = info(S.quests[i]);
  if (!isReady(S.quests[i])) return;
  if (t.req) S.done.push(t.id);
  S.quests.splice(i, 1);
  changeCoins(t.reward, 'Quest: ' + t.title);
}

function clearQuest(i) { S.quests.splice(i, 1); render(); }

/* ===== MILESTONES: rewards go up 50 each, capped at 500 ===== */
const MILESTONES = [8, 16, 24, 48, 72, 120, 168, 336, 504, 720, 1440, 2160]
  .map((h, i) => ({ h, reward: Math.min(50 * (i + 1), 500) }));

function claim(h, reward) {
  S.claimed.push(h);
  S.stats.milestones++;
  changeCoins(reward, 'Milestone: ' + h + ' hrs');
}

/* ===== STORE ===== */
const ITEMS = [
  { id: 'slot', name: 'Extra Quest Slot', price: 300 },
  { id: 'blue', name: 'Blue Timer', price: 0, color: '#1aa3e8' },
  { id: 'gold', name: 'Gold Timer', price: 200, color: '#d4a017' },
  { id: 'purple', name: 'Purple Timer', price: 200, color: '#9b10e6' },
  { id: 'green', name: 'Green Timer', price: 200, color: '#12820a' }
];

function buy(id) {
  const item = ITEMS.find(i => i.id === id);
  if (S.coins < item.price) return;
  S.owned.push(id);
  if (id === 'slot') S.slots = 4; else S.skin = id;
  changeCoins(-item.price, 'Bought: ' + item.name);
}

/* ===== DRAW EVERYTHING (called after any change) ===== */
function render() {
  save();
  document.documentElement.style.setProperty('--ring', ITEMS.find(i => i.id === S.skin).color);

  $('quests').innerHTML = S.quests.map((q, i) => {
    const t = info(q), ready = isReady(q), inApp = t.req || t.stat;
    return `<li class="quest"><div><h3>${t.title}</h3>
      <span class="tag ${t.req ? 'req' : ''}">${t.req ? 'REQUIRED' : 'DAILY'}</span><span class="tag">${inApp ? 'IN-APP' : 'HONOR SYSTEM'}</span><span class="tag qc">+${t.reward} QC</span>
      ${inApp && !ready ? '<p>🔒 Do this in the app to unlock.</p>' : ''}</div>
      <button class="done-btn" onclick="completeQuest(${i})" ${ready ? '' : 'disabled'}>COMPLETE</button>
      <button class="x" onclick="clearQuest(${i})" ${t.req ? 'disabled' : ''}>✕</button></li>`;
  }).join('');
  const full = S.quests.length >= S.slots;
  $('addQuest').disabled = full;
  $('addQuest').textContent = full ? 'QUEST LIST FULL' : '+ ADD A NEW QUEST';

  $('coinCount').textContent = S.coins;
  $('feed').innerHTML = S.feed.map(f => `<li class="${f.amount < 0 ? 'minus' : ''}">${f.reason}<b class="px">${f.amount > 0 ? '+' : ''}${f.amount}</b></li>`).join('')
    || '<li>No coins yet. Finish a quest!</li>';

  $('milestoneGrid').innerHTML = MILESTONES.map(m => {
    const state = hours() < m.h ? 'locked' : S.claimed.includes(m.h) ? 'claimed' : 'green';
    return `<div class="card ${state}"><span class="badge"></span><b class="px">${m.h} HRS</b>
      <span>${m.h < 24 ? 'less than a day' : m.h / 24 + (m.h > 24 ? ' days' : ' day')}</span><span class="px gold">${m.reward} QC</span>
      ${state === 'green' ? `<button onclick="claim(${m.h}, ${m.reward})">CLAIM</button>` : `<b class="px">${state === 'locked' ? '🔒 LOCKED' : 'CLAIMED'}</b>`}</div>`;
  }).join('');

  $('storeGrid').innerHTML = ITEMS.map(item => {
    const owned = S.owned.includes(item.id);
    const button = !owned ? `<button onclick="buy('${item.id}')" ${S.coins < item.price ? 'disabled' : ''}>BUY</button>`
      : item.color && S.skin !== item.id ? `<button onclick="S.skin='${item.id}'; render()">EQUIP</button>`
      : `<button disabled>${item.color ? 'EQUIPPED' : 'OWNED'}</button>`;
    return `<div class="card">${item.color ? `<span class="badge" style="background:${item.color};border-radius:50%;border:4px solid #fff;width:80px;height:80px"></span>` : '<span class="badge"></span>'}
      <b class="px">${item.name}</b><span class="px gold">${owned ? '✔ OWNED' : item.price + ' QC'}</span>${button}</div>`;
  }).join('');
}

/* ===== TIMER ===== */
let reached = -1;
function tick() {
  const secs = S.start ? Math.floor((Date.now() - S.start) / 1000) : 0;
  const pad = n => String(n).padStart(2, '0');
  $('days').textContent = Math.floor(secs / 86400) + 'd';
  $('clock').textContent = pad(Math.floor(secs % 86400 / 3600)) + ':' + pad(Math.floor(secs % 3600 / 60)) + ':' + pad(secs % 60);
  $('startBtn').style.display = S.start ? 'none' : 'block';

  // Fill the ring toward the next milestone
  const h = hours(), next = MILESTONES.find(m => m.h > h), prev = [...MILESTONES].reverse().find(m => m.h <= h);
  const progress = !S.start ? 0 : next ? (h - (prev ? prev.h : 0)) / (next.h - (prev ? prev.h : 0)) : 1;
  $('next').textContent = !S.start ? 'PRESS START TO BEGIN' : next ? 'NEXT MILESTONE: ' + next.h + ' HRS' : 'ALL MILESTONES REACHED!';
  $('ring').style.strokeDashoffset = 553 * (1 - progress);

  // A new milestone was reached: hand out quests and redraw
  const count = MILESTONES.filter(m => m.h <= h).length;
  if (count !== reached) {
    if (reached !== -1 && count > reached) toast('NEW MILESTONE UNLOCKED!');
    reached = count;
    assignQuests();
    render();
  }
}

function startTimer() { S.start = Date.now(); toast('TIMER STARTED. YOU GOT THIS!'); render(); tick(); }
function resetTimer() { S.start = null; S.claimed = []; closeModal('resetModal'); toast('TIMER RESET. PRESS START WHEN READY.'); render(); tick(); }
function skip(h) { S.start = (S.start || Date.now()) - h * HOUR; save(); tick(); } // demo only

/* ===== POP-UPS ===== */
let breathTimer, puzzleTimer, groundTimer, gpsId = null;
function openModal(id) { $(id).classList.add('open'); }
function closeModal(id) {
  $(id).classList.remove('open');
  clearInterval(breathTimer); clearTimeout(puzzleTimer); clearTimeout(groundTimer);
  if (gpsId !== null) navigator.geolocation.clearWatch(gpsId), gpsId = null;
}

/* Breathing: 4-7-8, repeats until closed */
const PHASES = [['BREATHE IN', 4, 200], ['HOLD', 7, 200], ['BREATHE OUT', 8, 80]];
function startBreath() {
  let phase = 0, left = 0, cycles = 0;
  const show = () => {
    const [label, secs, size] = PHASES[phase];
    left = secs;
    $('breathText').textContent = label;
    $('breathCount').textContent = left;
    Object.assign($('circle').style, { transitionDuration: secs + 's', width: size + 'px', height: size + 'px', margin: (240 - size) / 2 + 'px auto' });
  };
  $('cycles').textContent = 0;
  Object.assign($('circle').style, { transitionDuration: '0s', width: '80px', height: '80px', margin: '80px auto' });
  $('circle').offsetWidth; // reset the circle before animating again
  show();
  openModal('breathModal');
  breathTimer = setInterval(() => {
    if (--left > 0) return $('breathCount').textContent = left;
    if (++phase === PHASES.length) {
      phase = 0;
      $('cycles').textContent = ++cycles;
      if (cycles === 1) did('breath');
    }
    show();
  }, 1000);
}

/* Gaming: 3x3 tile-swap puzzle. The picture is drawn in code (no image copyright issues). */
let order = [], picked = null, picture;
function drawPicture() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 300;
  const sky = x.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#1b1f5e'); sky.addColorStop(.55, '#9b10e6'); sky.addColorStop(1, '#f59e42');
  const shape = (color, draw) => { x.fillStyle = color; x.beginPath(); draw(); x.fill(); };
  shape(sky, () => x.rect(0, 0, 300, 300));
  shape('#f5c84c', () => x.arc(205, 150, 42, 0, 7));                                  // sun
  shape('#3a1460', () => [[0, 230], [70, 125], [140, 215], [200, 120], [300, 235], [300, 300], [0, 300]].forEach(p => x.lineTo(...p))); // mountains
  shape('#12820a', () => x.rect(0, 235, 300, 65));                                     // grass
  shape('#c9a26b', () => [[130, 300], [170, 300], [155, 235], [148, 235]].forEach(p => x.lineTo(...p))); // path
  shape('#5b3a1a', () => x.rect(48, 200, 12, 50));                                     // tree trunk
  shape('#0b5e06', () => x.arc(54, 192, 28, 0, 7));                                    // tree top
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(3, 3, 294, 294);
  return c.toDataURL();
}
const solved = () => order.every((piece, spot) => piece === spot);

function startPuzzle() {
  picture = picture || drawPicture();
  do order = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - .5); while (solved());
  picked = null;
  $('puzzleMsg').textContent = '';
  drawPuzzle();
  openModal('puzzleModal');
}

function drawPuzzle() {
  $('puzzle').innerHTML = order.map((piece, spot) =>
    `<div class="${spot === picked ? 'sel' : ''}" onclick="tapTile(${spot})" style="background-image:url(${picture});background-position:${piece % 3 * 50}% ${Math.floor(piece / 3) * 50}%"></div>`).join('');
}

function tapTile(spot) {
  if (solved()) return;
  if (picked === null) picked = spot;
  else { [order[picked], order[spot]] = [order[spot], order[picked]]; picked = null; }
  drawPuzzle();
  if (solved()) {
    $('puzzleMsg').textContent = 'SOLVED! NICE WORK!';
    did('gaming');
    puzzleTimer = setTimeout(() => closeModal('puzzleModal'), 1800);
  }
}

/* Move: walking tips + GPS (works on localhost/https). 10 coins per 0.2 km. */
let km = 0, paid = 0, lastSpot = null;
function startMove() { km = paid = 0; lastSpot = null; addKm(0); $('gpsBtn').disabled = false; did('move'); openModal('moveModal'); }

function addKm(d) {
  km += d;
  $('km').textContent = km.toFixed(2) + ' km';
  while (paid < Math.floor(km / 0.2 + 1e-9)) { paid++; changeCoins(10, 'Walked 0.2 km'); }
}

function startGPS() {
  if (!navigator.geolocation) return $('gpsStatus').textContent = 'GPS is not supported here.';
  $('gpsBtn').disabled = true;
  $('gpsStatus').textContent = 'Looking for GPS signal...';
  gpsId = navigator.geolocation.watchPosition(pos => {
    const { latitude: lat, longitude: lon, accuracy } = pos.coords;
    if (accuracy > 50) return; // ignore fuzzy readings
    if (lastSpot) {             // distance between two points (Haversine formula)
      const r = d => d * Math.PI / 180, dLat = r(lat - lastSpot.lat), dLon = r(lon - lastSpot.lon);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(r(lat)) * Math.cos(r(lastSpot.lat)) * Math.sin(dLon / 2) ** 2;
      const step = 12742 * Math.asin(Math.sqrt(a));
      if (step > 0.005) addKm(step); // skip GPS jitter under 5 m
    }
    lastSpot = { lat, lon };
    $('gpsStatus').textContent = 'Tracking your walk. Keep going!';
  }, () => { $('gpsStatus').textContent = 'Could not get your location.'; $('gpsBtn').disabled = false; }, { enableHighAccuracy: true });
}

/* Grounding: 5 things for each sense */
const SENSES = ['SEE', 'HEAR', 'FEEL', 'SMELL', 'TASTE'];
function startGrounding(step = 0) {
  if (step === SENSES.length) { did('grounding'); closeModal('groundModal'); return toast('GROUNDING COMPLETE. WELL DONE!'); }
  $('groundStep').textContent = `Step ${step + 1}/5: Name 5 things you can ${SENSES[step]}`;
  $('dots').innerHTML = [1, 2, 3, 4, 5].map(n => `<button class="dot">${n}</button>`).join('');
  $('dots').querySelectorAll('.dot').forEach(dot => dot.onclick = () => {
    dot.classList.add('on');
    if ($('dots').querySelectorAll('.on').length === 5) groundTimer = setTimeout(() => startGrounding(step + 1), 600);
  });
  openModal('groundModal');
}

/* ===== START THE APP ===== */
showPage('home');
tick();
setInterval(tick, 1000);
