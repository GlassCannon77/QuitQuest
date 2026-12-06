const SAVE_KEY = 'quitquest';
const ONE_HOUR = 60 * 60 * 1000;

// Gets an element from the page by its id
function el(id) {
  return document.getElementById(id);
}

// Starting data for a brand new player
function newGame() {
  return {
    start: null,
    coins: 0,
    feed: [],
    quests: [],
    done: [],
    day: '',
    claimed: [],
    slots: 3,
    owned: ['blue'],
    skin: 'blue',
    stats: { breath: 0, gaming: 0, move: 0, grounding: 0, milestones: 0 }
  };
}

// Loads the saved game, or starts a new one if nothing is saved
function loadGame() {
  const game = newGame();
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) {
    Object.assign(game, JSON.parse(saved));
  }
  return game;
}

let game = loadGame();

function saveGame() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(game));
}

// How many hours since the timer started
function hoursFree() {
  if (!game.start) return 0;
  return (Date.now() - game.start) / ONE_HOUR;
}


let toastTimer;

// Shows a short message at the bottom of the screen for 2.5 seconds
function toast(message) {
  el('toast').textContent = message;
  el('toast').classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    el('toast').classList.remove('show');
  }, 2500);
}


// Adds or removes coins and logs it in the feed (keeps the 3 newest)
function changeCoins(amount, reason) {
  game.coins += amount;

  game.feed.unshift({ reason: reason, amount: amount });
  game.feed = game.feed.slice(0, 3);

  if (amount > 0) {
    toast('+' + amount + ' QUIT COINS');
  }
  render();
}

// Counts each time a cravings helper is used (quests check these numbers)
function did(activity) {
  game.stats[activity]++;
  render();
}


// Switches to a page and highlights its tab
function showPage(name) {
  document.querySelectorAll('.page').forEach(function (page) {
    page.classList.toggle('on', page.id === name);
  });

  document.querySelectorAll('.top button').forEach(function (button) {
    button.classList.toggle('on', button.dataset.page === name);
  });

  if (name === 'home') {
    el('title').textContent = '';
  } else {
    el('title').textContent = name.toUpperCase();
  }
}

document.querySelectorAll('.top button').forEach(function (button) {
  button.onclick = function () {
    showPage(button.dataset.page);
  };
});


const HELPERS = ['breath', 'gaming', 'move', 'grounding'];

const QUESTS = [
  { id: 'r1', required: true, at: 0, reward: 150, title: 'Try the Breathing helper',
    check: function () { return game.stats.breath > 0; } },
  { id: 'r2', required: true, at: 0, reward: 250, title: 'Stay vape-free for 24 hours',
    check: function () { return hoursFree() >= 24; } },
  { id: 'r3', required: true, at: 8, reward: 200, title: 'Claim your first milestone',
    check: function () { return game.stats.milestones > 0; } },
  { id: 'r4', required: true, at: 24, reward: 300, title: 'Try every cravings helper',
    check: function () { return HELPERS.every(function (h) { return game.stats[h] > 0; }); } },

  { id: 'd1', reward: 40, stat: 'breath',    title: 'Do a breathing exercise' },
  { id: 'd2', reward: 40, stat: 'gaming',    title: 'Solve a puzzle' },
  { id: 'd3', reward: 40, stat: 'grounding', title: 'Finish a grounding exercise' },
  { id: 'd4', reward: 30, stat: 'move',      title: 'Open the Move helper' },

  { id: 'd5', reward: 50, title: 'Take a 10-minute walk' },
  { id: 'd6', reward: 25, title: 'Drink a full glass of water' },
  { id: 'd7', reward: 35, title: 'Text a friend who supports your quit' },
  { id: 'd8', reward: 35, title: 'Write down 3 reasons you are quitting' }
];

// Finds the full quest details for a quest on the player's list
function questInfo(quest) {
  return QUESTS.find(function (q) { return q.id === quest.id; });
}

function questIsOnList(id) {
  return game.quests.some(function (q) { return q.id === id; });
}

// Checks if a quest can be completed yet. Required quests run their own check,
// helper quests need the helper used since the quest was given,
// and honor-system quests are always ready.
function isReady(quest) {
  const info = questInfo(quest);

  if (info.check) {
    return info.check();
  }
  if (info.stat) {
    return game.stats[info.stat] > quest.base;
  }
  return true;
}

// Adds a random daily quest that isn't already on the list
function addDaily() {
  if (game.quests.length >= game.slots) return;

  const options = QUESTS.filter(function (q) {
    return !q.required && !questIsOnList(q.id);
  });
  if (options.length === 0) return;

  const pick = options[Math.floor(Math.random() * options.length)];

  game.quests.push({ id: pick.id, base: game.stats[pick.stat] || 0 });
  render();
}

// Adds required quests once they unlock, and swaps in new daily quests each new day
function assignQuests() {
  QUESTS.forEach(function (q) {
    const unlocked = q.required && hoursFree() >= q.at;
    if (unlocked && !game.done.includes(q.id) && !questIsOnList(q.id)) {
      game.quests.unshift({ id: q.id });
    }
  });

  const today = new Date().toDateString();
  if (game.day !== today) {
    game.day = today;
    game.quests = game.quests.filter(function (q) { return questInfo(q).required; });

    while (game.quests.length < game.slots) {
      addDaily();
    }
  }
}

// Pays out a finished quest and removes it from the list
function completeQuest(index) {
  const quest = game.quests[index];
  const info = questInfo(quest);

  if (!isReady(quest)) return;

  if (info.required) {
    game.done.push(info.id);
  }
  game.quests.splice(index, 1);
  changeCoins(info.reward, 'Quest: ' + info.title);
}

function clearQuest(index) {
  game.quests.splice(index, 1);
  render();
}


const MILESTONE_HOURS = [8, 16, 24, 48, 72, 120, 168, 336, 504, 720, 1440, 2160];

const MILESTONES = MILESTONE_HOURS.map(function (h, i) {
  return { h: h, reward: Math.min(50 * (i + 1), 500) };
});

// Claims a milestone's coins
function claim(h, reward) {
  game.claimed.push(h);
  game.stats.milestones++;
  changeCoins(reward, 'Milestone: ' + h + ' hrs');
}

// Turns hours into something friendly like "2 days"
function milestoneLabel(h) {
  if (h < 24) return 'less than a day';
  if (h === 24) return '1 day';
  return (h / 24) + ' days';
}


const ITEMS = [
  { id: 'slot',   name: 'Extra Quest Slot', price: 300 },
  { id: 'blue',   name: 'Blue Timer',   price: 0,   color: '#1aa3e8' },
  { id: 'gold',   name: 'Gold Timer',   price: 200, color: '#d4a017' },
  { id: 'purple', name: 'Purple Timer', price: 200, color: '#9b10e6' },
  { id: 'green',  name: 'Green Timer',  price: 200, color: '#12820a' }
];

// Buys a store item. Timer colors get equipped right away.
function buy(id) {
  const item = ITEMS.find(function (i) { return i.id === id; });
  if (game.coins < item.price) return;

  game.owned.push(id);

  if (id === 'slot') {
    game.slots = 4;
  } else {
    game.skin = id;
  }
  changeCoins(-item.price, 'Bought: ' + item.name);
}

function equip(id) {
  game.skin = id;
  render();
}


// Saves the game and redraws every page. Call this after anything changes.
function render() {
  saveGame();

  const skin = ITEMS.find(function (i) { return i.id === game.skin; });
  document.documentElement.style.setProperty('--ring', skin.color);

  renderQuests();
  renderCoins();
  renderMilestones();
  renderStore();
}

function renderQuests() {
  let html = '';

  game.quests.forEach(function (quest, i) {
    const info = questInfo(quest);
    const ready = isReady(quest);
    const inApp = info.required || info.stat;

    html += `
      <li class="quest">
        <div>
          <h3>${info.title}</h3>
          <span class="tag ${info.required ? 'req' : ''}">${info.required ? 'REQUIRED' : 'DAILY'}</span>
          <span class="tag">${inApp ? 'IN-APP' : 'HONOR SYSTEM'}</span>
          <span class="tag qc">+${info.reward} QC</span>
          ${inApp && !ready ? '<p>🔒 Do this in the app to unlock.</p>' : ''}
        </div>
        <button class="done-btn" onclick="completeQuest(${i})" ${ready ? '' : 'disabled'}>COMPLETE</button>
        <button class="x" onclick="clearQuest(${i})" ${info.required ? 'disabled' : ''}>✕</button>
      </li>`;
  });

  el('quests').innerHTML = html;

  const listFull = game.quests.length >= game.slots;
  el('addQuest').disabled = listFull;
  el('addQuest').textContent = listFull ? 'QUEST LIST FULL' : '+ ADD A NEW QUEST';
}

function renderCoins() {
  el('coinCount').textContent = game.coins;

  if (game.feed.length === 0) {
    el('feed').innerHTML = '<li>No coins yet. Finish a quest!</li>';
    return;
  }

  let html = '';
  game.feed.forEach(function (entry) {
    const sign = entry.amount > 0 ? '+' : '';
    const lostCoins = entry.amount < 0 ? 'minus' : '';
    html += `<li class="${lostCoins}">${entry.reason}<b class="px">${sign}${entry.amount}</b></li>`;
  });
  el('feed').innerHTML = html;
}

function renderMilestones() {
  let html = '';

  MILESTONES.forEach(function (m) {
    let state;
    if (hoursFree() < m.h) state = 'locked';
    else if (game.claimed.includes(m.h)) state = 'claimed';
    else state = 'green';

    let bottom;
    if (state === 'green') bottom = `<button onclick="claim(${m.h}, ${m.reward})">CLAIM</button>`;
    else if (state === 'locked') bottom = '<b class="px">🔒 LOCKED</b>';
    else bottom = '<b class="px">CLAIMED</b>';

    html += `
      <div class="card ${state}">
        <span class="badge"></span>
        <b class="px">${m.h} HRS</b>
        <span>${milestoneLabel(m.h)}</span>
        <span class="px gold">${m.reward} QC</span>
        ${bottom}
      </div>`;
  });

  el('milestoneGrid').innerHTML = html;
}

function renderStore() {
  let html = '';

  ITEMS.forEach(function (item) {
    const owned = game.owned.includes(item.id);

    let button;
    if (!owned) {
      const tooPoor = game.coins < item.price ? 'disabled' : '';
      button = `<button onclick="buy('${item.id}')" ${tooPoor}>BUY</button>`;
    } else if (item.color && game.skin !== item.id) {
      button = `<button onclick="equip('${item.id}')">EQUIP</button>`;
    } else {
      button = `<button disabled>${item.color ? 'EQUIPPED' : 'OWNED'}</button>`;
    }

    let badge = '<span class="badge"></span>';
    if (item.color) {
      badge = `<span class="badge" style="background:${item.color};border-radius:50%;border:4px solid #fff;width:80px;height:80px"></span>`;
    }

    html += `
      <div class="card">
        ${badge}
        <b class="px">${item.name}</b>
        <span class="px gold">${owned ? '✔ OWNED' : item.price + ' QC'}</span>
        ${button}
      </div>`;
  });

  el('storeGrid').innerHTML = html;
}


const RING_LENGTH = 553;
let milestonesReached = -1;

// Adds a 0 in front of single digits: 5 -> "05"
function twoDigits(n) {
  return String(n).padStart(2, '0');
}

// Runs every second: updates the clock, fills the ring toward the next milestone,
// and hands out new quests when a milestone is reached
function tick() {
  let seconds = 0;
  if (game.start) {
    seconds = Math.floor((Date.now() - game.start) / 1000);
  }

  const days = Math.floor(seconds / 86400);
  const hrs = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  el('days').textContent = days + 'd';
  el('clock').textContent = twoDigits(hrs) + ':' + twoDigits(mins) + ':' + twoDigits(secs);
  el('startBtn').style.display = game.start ? 'none' : 'block';

  const h = hoursFree();
  const next = MILESTONES.find(function (m) { return m.h > h; });
  const passed = MILESTONES.filter(function (m) { return m.h <= h; });
  const lastHit = passed.length > 0 ? passed[passed.length - 1].h : 0;

  let progress;
  if (!game.start) progress = 0;
  else if (next) progress = (h - lastHit) / (next.h - lastHit);
  else progress = 1;

  if (!game.start) el('next').textContent = 'PRESS START TO BEGIN';
  else if (next) el('next').textContent = 'NEXT MILESTONE: ' + next.h + ' HRS';
  else el('next').textContent = 'ALL MILESTONES REACHED!';

  el('ring').style.strokeDashoffset = RING_LENGTH * (1 - progress);

  if (passed.length !== milestonesReached) {
    if (milestonesReached !== -1 && passed.length > milestonesReached) {
      toast('NEW MILESTONE UNLOCKED!');
    }
    milestonesReached = passed.length;
    assignQuests();
    render();
  }
}

function startTimer() {
  game.start = Date.now();
  toast('TIMER STARTED. YOU GOT THIS!');
  render();
  tick();
}

function resetTimer() {
  game.start = null;
  game.claimed = [];
  closeModal('resetModal');
  toast('TIMER RESET. PRESS START WHEN READY.');
  render();
  tick();
}

// For demos only: jumps the timer forward a few hours
function skip(hours) {
  if (!game.start) game.start = Date.now();
  game.start -= hours * ONE_HOUR;
  saveGame();
  tick();
}


let breathTimer;
let puzzleTimer;
let groundTimer;
let gpsWatch = null;

function openModal(id) {
  el(id).classList.add('open');
}

// Closes a pop-up and stops anything still running in it
function closeModal(id) {
  el(id).classList.remove('open');

  clearInterval(breathTimer);
  clearTimeout(puzzleTimer);
  clearTimeout(groundTimer);

  if (gpsWatch !== null) {
    navigator.geolocation.clearWatch(gpsWatch);
    gpsWatch = null;
  }
}


const BREATH_PHASES = [
  { label: 'BREATHE IN',  seconds: 4, size: 200 },
  { label: 'HOLD',        seconds: 7, size: 200 },
  { label: 'BREATHE OUT', seconds: 8, size: 80 }
];

// Runs the 4-7-8 breathing exercise on a loop until the player closes it
function startBreath() {
  let phase = 0;
  let secondsLeft = 0;
  let cycles = 0;
  const circle = el('circle');

  // Shows the current phase and grows or shrinks the circle to match
  function showPhase() {
    const current = BREATH_PHASES[phase];
    secondsLeft = current.seconds;

    el('breathText').textContent = current.label;
    el('breathCount').textContent = secondsLeft;

    circle.style.transitionDuration = current.seconds + 's';
    circle.style.width = current.size + 'px';
    circle.style.height = current.size + 'px';
    circle.style.margin = (240 - current.size) / 2 + 'px auto';
  }

  el('cycles').textContent = 0;
  circle.style.transitionDuration = '0s';
  circle.style.width = '80px';
  circle.style.height = '80px';
  circle.style.margin = '80px auto';
  circle.offsetWidth; // forces the browser to apply the reset before animating

  showPhase();
  openModal('breathModal');

  breathTimer = setInterval(function () {
    secondsLeft--;

    if (secondsLeft > 0) {
      el('breathCount').textContent = secondsLeft;
      return;
    }

    phase++;
    if (phase === BREATH_PHASES.length) {
      phase = 0;
      cycles++;
      el('cycles').textContent = cycles;
      if (cycles === 1) did('breath');
    }
    showPhase();
  }, 1000);
}


let order = [];
let picked = null;
let picture;

// Draws the sunset puzzle picture with code and returns it as an image
function drawPicture() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 300;
  canvas.height = 300;

  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#1b1f5e');
  sky.addColorStop(0.55, '#9b10e6');
  sky.addColorStop(1, '#f59e42');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 300, 300);

  ctx.fillStyle = '#f5c84c';
  ctx.beginPath();
  ctx.arc(205, 150, 42, 0, Math.PI * 2);
  ctx.fill();

  drawShape(ctx, '#3a1460', [[0, 230], [70, 125], [140, 215], [200, 120], [300, 235], [300, 300], [0, 300]]);

  ctx.fillStyle = '#12820a';
  ctx.fillRect(0, 235, 300, 65);

  drawShape(ctx, '#c9a26b', [[130, 300], [170, 300], [155, 235], [148, 235]]);

  ctx.fillStyle = '#5b3a1a';
  ctx.fillRect(48, 200, 12, 50);
  ctx.fillStyle = '#0b5e06';
  ctx.beginPath();
  ctx.arc(54, 192, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 294, 294);

  return canvas.toDataURL();
}

// Fills in a shape by connecting a list of [x, y] points
function drawShape(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(function (p) {
    ctx.lineTo(p[0], p[1]);
  });
  ctx.fill();
}

// Solved when every piece is back in its own spot
function isSolved() {
  return order.every(function (piece, spot) {
    return piece === spot;
  });
}

// Shuffles the pieces (never already solved) and opens the puzzle
function startPuzzle() {
  if (!picture) picture = drawPicture();

  do {
    order = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(function () { return Math.random() - 0.5; });
  } while (isSolved());

  picked = null;
  el('puzzleMsg').textContent = '';
  drawPuzzle();
  openModal('puzzleModal');
}

// Draws each tile showing its slice of the picture
function drawPuzzle() {
  let html = '';

  order.forEach(function (piece, spot) {
    const col = piece % 3;
    const row = Math.floor(piece / 3);
    const selected = spot === picked ? 'sel' : '';

    html += `<div class="${selected}" onclick="tapTile(${spot})"
      style="background-image:url(${picture});background-position:${col * 50}% ${row * 50}%"></div>`;
  });

  el('puzzle').innerHTML = html;
}

// First tap selects a tile, second tap swaps the two
function tapTile(spot) {
  if (isSolved()) return;

  if (picked === null) {
    picked = spot;
  } else {
    const temp = order[picked];
    order[picked] = order[spot];
    order[spot] = temp;
    picked = null;
  }

  drawPuzzle();

  if (isSolved()) {
    el('puzzleMsg').textContent = 'SOLVED! NICE WORK!';
    did('gaming');
    puzzleTimer = setTimeout(function () {
      closeModal('puzzleModal');
    }, 1800);
  }
}


const EARTH_RADIUS_KM = 6371;
let km = 0;
let chunksPaid = 0;
let lastSpot = null;

// Opens the walking helper and resets the distance
function startMove() {
  km = 0;
  chunksPaid = 0;
  lastSpot = null;
  addKm(0);
  el('gpsBtn').disabled = false;
  did('move');
  openModal('moveModal');
}

// Adds walked distance and pays 10 coins for every 0.2 km
function addKm(distance) {
  km += distance;
  el('km').textContent = km.toFixed(2) + ' km';

  const chunksWalked = Math.floor(km / 0.2 + 0.000001); // tiny extra fixes rounding like 2.9999...

  while (chunksPaid < chunksWalked) {
    chunksPaid++;
    changeCoins(10, 'Walked 0.2 km');
  }
}

function toRadians(degrees) {
  return degrees * Math.PI / 180;
}

// Distance in km between two GPS points (Haversine formula)
function distanceKm(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

// Starts tracking the player's location (only works on localhost or https)
function startGPS() {
  if (!navigator.geolocation) {
    el('gpsStatus').textContent = 'GPS is not supported here.';
    return;
  }

  el('gpsBtn').disabled = true;
  el('gpsStatus').textContent = 'Looking for GPS signal...';

  gpsWatch = navigator.geolocation.watchPosition(onPosition, onGpsError, { enableHighAccuracy: true });
}

// Adds the distance from each new GPS reading.
// Skips readings off by more than 50 m and jumps under 5 m (GPS wobble).
function onPosition(pos) {
  const lat = pos.coords.latitude;
  const lon = pos.coords.longitude;

  if (pos.coords.accuracy > 50) return;

  if (lastSpot) {
    const step = distanceKm(lastSpot.lat, lastSpot.lon, lat, lon);
    if (step > 0.005) addKm(step);
  }

  lastSpot = { lat: lat, lon: lon };
  el('gpsStatus').textContent = 'Tracking your walk. Keep going!';
}

function onGpsError() {
  el('gpsStatus').textContent = 'Could not get your location.';
  el('gpsBtn').disabled = false;
}


const SENSES = ['SEE', 'HEAR', 'FEEL', 'SMELL', 'TASTE'];

// Walks through the 5 senses. Tapping all 5 dots moves to the next sense.
function startGrounding(step = 0) {
  if (step === SENSES.length) {
    did('grounding');
    closeModal('groundModal');
    toast('GROUNDING COMPLETE. WELL DONE!');
    return;
  }

  el('groundStep').textContent = `Step ${step + 1}/5: Name 5 things you can ${SENSES[step]}`;

  let html = '';
  for (let n = 1; n <= 5; n++) {
    html += `<button class="dot">${n}</button>`;
  }
  el('dots').innerHTML = html;

  el('dots').querySelectorAll('.dot').forEach(function (dot) {
    dot.onclick = function () {
      dot.classList.add('on');

      const tapped = el('dots').querySelectorAll('.on').length;
      if (tapped === 5) {
        groundTimer = setTimeout(function () {
          startGrounding(step + 1);
        }, 600);
      }
    };
  });

  openModal('groundModal');
}


showPage('home');
tick();
setInterval(tick, 1000);
