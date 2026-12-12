console.log("Игра v12.1 (Attack Popup Fix) загружается...");

const HEX_SIZE = 35;
const MAP_W = 25;
const MAP_H = 25;
const SHIP_PARTS_NEEDED = 5;
const MAX_SELECTION_RADIUS = 10;

const MAX_OXY = 50;
const MAX_EN = 100;
const COST_OXY = 2;
const COST_EN = 5;
const REC_OXY = 15;
const REC_EN = 25;

const MS_PER_STEP = 160;
const MS_PER_HOP = 300;

const TILE_COORDS = {
    GRASS: { r: 2, c: 0 },
    WATER: { r: 2, c: 4 },
    DIRT:  { r: 1, c: 1 },
    ROCK:  { r: 1, c: 4 }
};

const TILES = {
    GRASS: { pass: true, key: 'GRASS' },
    WATER: { pass: true, costMult: 1, key: 'WATER' },
    DIRT:  { pass: true, key: 'DIRT' },
    ROCK:  { pass: false, key: 'ROCK' }
};

const TOOLS = { SHOVEL: { name: 'Лопата', spd: 1 }, DRILL: { name: 'Бур', spd: 3 } };

const ENEMY_NAMES = {
    crawler: 'Ползучий инопланетный гад',
    sentinel: 'Страж'
};

const ARTIFACT_DESCRIPTIONS = {
    drill: { icon: '🔩', title: 'Плазменный бур', desc: 'Скорость раскопок x3!' },
    battery: { icon: '🔋', title: 'Аккумулятор O₂', desc: '+20 кислорода.' },
    snack: { icon: '🍫', title: 'Энерго-батончик', desc: '+30 силы.' },
    fruit: { icon: '🍱', title: 'Инопланетный фрукт', desc: 'Полная сила!' },
    oxygen: { icon: '💨', title: 'Баллон O₂', desc: '+20 кислорода.' },
    shield: { icon: '🛡️', title: 'Энергетический щит', desc: 'Урон снижен на 50%.' },
    boots: { icon: '👢', title: 'Грави-ботинки', desc: 'Вода не замедляет!' },
    scanner: { icon: '📡', title: 'Сканер', desc: 'Открывает большую область карты.' },
    small_oxy: { icon: '🫧', title: 'Малый баллон O₂', desc: '+10 кислорода.' },
    xenonite: { icon: '💎', title: 'Ксенонит', desc: 'Редкий минерал. (+10 O₂)' },
    plasma_ore: { icon: '🔷', title: 'Плазменная руда', desc: 'Источник энергии. (+15 EN)' },
    quantum_quartz: { icon: '💠', title: 'Квантовый кварц', desc: 'Сверхпроводник. (+5/+5)' },
    engine: { icon: '⚙️', title: 'Двигатель', desc: 'Основной движитель корабля.' },
    fuel_tank: { icon: '🔋', title: 'Топливный бак', desc: 'Запас реактивного топлива.' },
    nav_computer: { icon: '🖥️', title: 'Навигационный компьютер', desc: 'Система управления полётом.' },
    hull: { icon: '🛡️', title: 'Защитный корпус', desc: 'Обшивка от метеоритов.' },
    antenna: { icon: '📡', title: 'Антенна связи', desc: 'Координация с базой.' }
};

const SHIP_PART_KEYS = ['engine', 'fuel_tank', 'nav_computer', 'hull', 'antenna'];

let player = { q: Math.floor(MAP_W/2), r: Math.floor(MAP_H/2), oxy: MAX_OXY, en: MAX_EN, tool: TOOLS.SHOVEL, shipParts: 0, shield: false, boots: false };
let playerAnim = { active: false, path: [], progress: 0, currentStepIndex: 0 };
let enemyAnims = {};
let enemyIdCounter = 0;
let cam = { x: 0, y: 0, zoom: 1, drag: false, lx: 0, ly: 0 };
let map = []; seen = []; beacons = []; enemies = []; digProg = {};
let gameOver = false, gameWon = false, level = 1, totalCrystals = 0, pendingLevelComplete = false;
let selectionMode = false, reachableCells = new Map(), hoveredCell = null;
let audioCtx = null, soundOn = true, terrainImg = null, isAssetsLoaded = false;
let collectedParts = [];
let tileCache = {};
let lastTs = 0;

// Окно атаки: список полученных ударов за ход
let attackReport = null;

const cvs = document.getElementById('gameCanvas');
const ctx = cvs.getContext('2d');
const restartOverlay = document.getElementById('restart-overlay');
const endTitle = document.getElementById('end-game-title');
const endSubtitle = document.getElementById('end-game-subtitle');
const endStats = document.getElementById('end-game-stats');
const restartBtn = document.getElementById('restart-btn');
const artifactModal = document.getElementById('artifact-modal');
const digPopup = document.getElementById('dig-popup');
const attackPopup = document.getElementById('attack-popup');
const attackText = document.getElementById('attack-text');
const soundBtn = document.getElementById('sound-btn');

function loadAssets() {
    return new Promise((resolve) => {
        const img = new Image(); img.src = 'terrain.png';
        img.onload = () => {
            terrainImg = img; isAssetsLoaded = true;
            buildTileCache();
            console.log("Текстуры загружены и закэшированы!");
            resolve();
        };
        img.onerror = () => { console.warn("terrain.png не найден."); isAssetsLoaded = false; resolve(); };
    });
}

function buildTileCache() {
    const S = 80;
    for (const key in TILE_COORDS) {
        const co = TILE_COORDS[key];
        const w = Math.ceil(Math.sqrt(3) * S) + 8;
        const h = Math.ceil(2 * S) + 8;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        const cx = w / 2, cy = h / 2;

        g.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = Math.PI / 180 * (60 * i - 30);
            const hx = cx + S * Math.cos(a), hy = cy + S * Math.sin(a);
            if (i === 0) g.moveTo(hx, hy); else g.lineTo(hx, hy);
        }
        g.closePath();

        g.save();
        g.clip();
        const tw = 128, th = 144;
        const side = S * 2.6;
        g.drawImage(terrainImg, co.c * tw, co.r * th, tw, th, cx - side / 2, cy - side / 2, side, side);
        const grad = g.createRadialGradient(cx, cy, S * 0.1, cx, cy, S);
        grad.addColorStop(0, 'rgba(255,255,255,0.15)');
        grad.addColorStop(0.7, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.5)');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        g.restore();

        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.lineWidth = 2;
        g.stroke();

        tileCache[key] = { canvas: c, w: w, h: h, base: S };
    }
}

function initAudio() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); }

function playSound(type) {
    if (!audioCtx || !soundOn) return;
    const now = audioCtx.currentTime;
    const osc = (f,t,v,d) => { const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type=t; o.frequency.setValueAtTime(f,now); g.gain.setValueAtTime(v,now); g.gain.exponentialRampToValueAtTime(0.001,now+d); o.connect(g); g.connect(audioCtx.destination); o.start(now); o.stop(now+d); };
    if(type==='step') osc(200,'triangle',0.05,0.1);
    else if(type==='attack'){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.setValueAtTime(400,now);o.frequency.exponentialRampToValueAtTime(100,now+0.15);g.gain.setValueAtTime(0.1,now);g.gain.linearRampToValueAtTime(0,now+0.15);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+0.15);}
    else if(type==='damage') osc(100,'sawtooth',0.1,0.3);
    else if(type==='loot'){osc(800,'sine',0.1,0.1);setTimeout(()=>osc(1200,'sine',0.1,0.2),50);}
    else if(type==='win')[523.25,659.25,783.99].forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(0.1,now+0.1+i*0.1);g.gain.exponentialRampToValueAtTime(0.001,now+2);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+2);});
    else if(type==='lose'){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(300,now);o.frequency.linearRampToValueAtTime(50,now+1.5);g.gain.setValueAtTime(0.2,now);g.gain.linearRampToValueAtTime(0.001,now+1.5);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+1.5);}
    else if(type==='select') osc(600,'sine',0.08,0.08);
}

function h2p(q, r) { return { x: HEX_SIZE * Math.sqrt(3) * (q + 0.5 * (r & 1)), y: HEX_SIZE * 1.5 * r }; }
function p2h(px, py) {
    px = (px - cam.x) / cam.zoom; py = (py - cam.y) / cam.zoom;
    const qf = (Math.sqrt(3)/3 * px - 1/3 * py) / HEX_SIZE;
    const rf = (2/3 * py) / HEX_SIZE;
    const ax = hRound(qf, rf);
    return { q: ax.q + ((ax.r - (ax.r & 1)) / 2), r: ax.r };
}
function hRound(q, r) {
    let s = -q - r;
    let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
    const dq = Math.abs(rq-q), dr = Math.abs(rr-r), ds = Math.abs(rs-s);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    return { q: rq, r: rr };
}
function toAxial(q, r) { return { q: q - ((r - (r & 1)) / 2), r: r }; }
function dist(q1, r1, q2, r2) {
    const a = toAxial(q1, r1), b = toAxial(q2, r2);
    return (Math.abs(a.q-b.q) + Math.abs(a.q+a.r-b.q-b.r) + Math.abs(a.r-b.r)) / 2;
}
function neighbors(q, r) {
    const dirs = (r & 1) === 0
        ? [[1,0],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1]]
        : [[1,0],[1,-1],[0,-1],[-1,0],[0,1],[1,1]];
    return dirs.map(d => ({q: q+d[0], r: r+d[1]}))
               .filter(n => n.q>=0 && n.q<MAP_W && n.r>=0 && n.r<MAP_H);
}
function stepMult(n) {
    const t = map[n.q][n.r];
    return (player.boots && t === TILES.WATER) ? 1 : (t.costMult || 1);
}

function calculateReachable() {
    reachableCells.clear();
    const maxSteps = Math.min(Math.floor(player.oxy/COST_OXY), Math.floor(player.en/COST_EN), MAX_SELECTION_RADIUS);
    if (maxSteps <= 0) return;
    let queue = [{q: player.q, r: player.r, costOxy: 0, costEn: 0, path: []}];
    let visited = new Map(); visited.set(`${player.q},${player.r}`, {costOxy: 0, costEn: 0, path: []});
    while (queue.length > 0) {
        let cur = queue.shift();
        for (let n of neighbors(cur.q, cur.r)) {
            let key = `${n.q},${n.r}`;
            if (!seen[n.q]?.[n.r] || !map[n.q][n.r].pass) continue;
            const mult = stepMult(n);
            const nOxy = cur.costOxy + COST_OXY*mult, nEn = cur.costEn + COST_EN*mult;
            if (nOxy > player.oxy || nEn > player.en) continue;
            if (cur.path.length + 1 > maxSteps) continue;
            if (!visited.has(key) || visited.get(key).costOxy > nOxy) {
                const np = {costOxy: nOxy, costEn: nEn, path: [...cur.path, {q: n.q, r: n.r}]};
                visited.set(key, np); reachableCells.set(key, np);
                queue.push({q: n.q, r: n.r, costOxy: nOxy, costEn: nEn, path: np.path});
            }
        }
    }
}

function toggleSelectionMode() {
    selectionMode = !selectionMode;
    if (selectionMode) { calculateReachable(); playSound('select'); }
    else { reachableCells.clear(); hoveredCell = null; }
}

async function init() {
    await loadAssets(); resize();
    generateMap(); spawnBeacons(); spawnEnemies(); updateFog();
    const start = h2p(player.q, player.r);
    cam.x = cvs.width/2 - start.x*cam.zoom; cam.y = cvs.height/2 - start.y*cam.zoom;
    setupInput(); updateUI(); requestAnimationFrame(loop);
        // Кнопка начала игры
    document.getElementById('start-btn').onclick = () => {
        document.getElementById('welcome-screen').classList.add('hidden');
        initAudio();
    };
}

function generateMap() {
    for (let q=0; q<MAP_W; q++) {
        map[q] = []; seen[q] = [];
        for (let r=0; r<MAP_H; r++) {
            const rnd = Math.random(); let t;
            if (rnd < 0.5) t = TILES.GRASS;
            else if (rnd < 0.7) t = TILES.WATER;
            else if (rnd < 0.9) t = TILES.DIRT;
            else t = TILES.ROCK;
            map[q][r] = t; seen[q][r] = false;
        }
    }
    map[player.q][player.r] = TILES.GRASS;
}

function spawnBeacons() {
    if (gameOver || gameWon || beacons.length >= 3) return;
    let att = 0;
    while (beacons.length < 3 && att < 1000) {
        const q = Math.floor(Math.random()*MAP_W), r = Math.floor(Math.random()*MAP_H);
        if (map[q][r].pass && !(q==player.q && r==player.r) && !beacons.some(b=>b.q==q && b.r==r)) {
            if (dist(player.q, player.r, q, r) > 5) beacons.push({q, r, dug: false, timer: 15 + Math.floor(Math.random()*10)});
        } att++;
    }
}

function spawnEnemies() {
    enemies = []; enemyAnims = {};
    const diff = 1 + Math.floor((level-1)/5)*0.5;
    const count = Math.floor((4 + Math.floor(Math.random()*3))*diff);
    let att = 0;
    while (enemies.length < count && att < 1000) {
        const q = Math.floor(Math.random()*MAP_W), r = Math.floor(Math.random()*MAP_H);
        if (map[q][r].pass && !(q==player.q && r==player.r) && dist(player.q, player.r, q, r) > 7) {
            const e = {id: enemyIdCounter++, q, r, type: Math.random() > 0.4 ? 'crawler' : 'sentinel'};
            enemies.push(e);
            const pos = h2p(q, r);
            enemyAnims[e.id] = {x: pos.x, y: pos.y, tx: pos.x, ty: pos.y, prog: 1, queue: []};
        } att++;
    }
}

function updateFog(isScanner=false) {
    const rad = isScanner ? 6 : 2;
    for (let dq=-rad; dq<=rad; dq++) for (let dr=-rad; dr<=rad; dr++) {
        const nq = player.q+dq, nr = player.r+dr;
        if (nq>=0 && nq<MAP_W && nr>=0 && nr<MAP_H && dist(player.q, player.r, nq, nr) <= rad) seen[nq][nr] = true;
    }
}

function tryMoveToCell(tq, tr) {
    const md = reachableCells.get(`${tq},${tr}`);
    if (!md) { showToast("Нельзя туда!", "error"); return; }
    player.oxy -= md.costOxy; player.en -= md.costEn;
    playerAnim.active = true; playerAnim.path = md.path; playerAnim.progress = 0; playerAnim.currentStepIndex = 0;
    selectionMode = false; reachableCells.clear(); hoveredCell = null;
    clearAttackReport(); // окно атаки скрывается при начале движения
    playSound('step'); updateUI();
}

function finishMoveAnimation() {
    const last = playerAnim.path[playerAnim.path.length-1];
    player.q = last.q; player.r = last.r; playerAnim.active = false; playerAnim.path = [];
    updateFog(); updateUI();
}

function updateDigPopup() {
    const b = beacons.find(x => x.q===player.q && x.r===player.r && !x.dug);
    const ok = b && !playerAnim.active && !gameOver && !gameWon &&
               artifactModal.style.display !== 'flex' && player.oxy >= 1 && player.en >= 5;
    if (!ok) { digPopup.style.display = 'none'; return; }
    const p = h2p(player.q, player.r);
    const x = p.x*cam.zoom + cam.x;
    const y = p.y*cam.zoom + cam.y;
    digPopup.style.display = 'block';
    digPopup.style.left = x + 'px';
    digPopup.style.top = (y - HEX_SIZE*cam.zoom*1.05) + 'px';
}

// === ОКНО АТАКИ ===
function clearAttackReport() {
    attackReport = null;
    attackPopup.style.display = 'none';
}

function buildAttackText() {
    if (!attackReport || attackReport.hits.length === 0) return '';
    const lines = [];
    
    // Заголовок уже есть в HTML, здесь только содержимое
    attackReport.hits.forEach(h => {
        const parts = [];
        if (h.en > 0) parts.push(`−${h.en} силы`);
        if (h.oxy > 0) parts.push(`−${h.oxy} O₂`);
        const dmg = parts.length ? parts.join(', ') : 'без урона';
        lines.push(`<div class="attack-line">${h.name}</div>`);
        lines.push(`<div class="dmg-line">Урон: <span class="dmg">${dmg}</span></div>`);
    });
    
    if (attackReport.shielded) lines.push('<div class="shield-note">🛡️ Щит поглотил часть урона</div>');
    if (attackReport.digBroken) lines.push('<div class="dig-note">💥 Раскопки сбиты!</div>');
    
    return lines.join('');
}

function updateAttackPopup() {
    // Окно скрывается если включено выделение (клик на космонавта) или начато движение
    if (!attackReport || attackReport.hits.length === 0 || playerAnim.active ||
        gameOver || gameWon || artifactModal.style.display === 'flex' || selectionMode) {
        attackPopup.style.display = 'none';
        return;
    }
    attackText.innerHTML = buildAttackText();
    const p = h2p(player.q, player.r);
    const x = p.x*cam.zoom + cam.x;
    const y = p.y*cam.zoom + cam.y;
    attackPopup.style.display = 'block';
    attackPopup.style.left = x + 'px';
    attackPopup.style.top = (y - HEX_SIZE*cam.zoom*1.15) + 'px';
}

function dig() {
    if (gameOver || gameWon || playerAnim.active) return; initAudio();
    const b = beacons.find(x => x.q===player.q && x.r===player.r && !x.dug);
    if (!b) { showToast("Пусто!", "error"); return; }
    const key = player.q+","+player.r; if (!digProg[key]) digProg[key] = 0;
    const need = Math.ceil(3 / player.tool.spd);
    if (player.oxy < 1 || player.en < 5) { showToast("Нет сил!", "error"); return; }
    player.oxy--; player.en -= 5; digProg[key]++;
    showToast(`Раскопки: ${digProg[key]}/${need}`, "success");
    if (digProg[key] >= need) {
        b.dug = true; delete digProg[key]; playSound('loot');
        const art = getRandomArtifact(); applyArtifact(art);
        beacons = beacons.filter(x => x !== b); showArtifactModal(art);
        if (art.isShipPart) { player.shipParts++; collectedParts.push(art.key); if (player.shipParts >= SHIP_PARTS_NEEDED) pendingLevelComplete = true; }
        if (!gameWon) spawnBeacons();
    }
    updateUI();
}

function getRandomArtifact() {
    const r = Math.random();
    const uncollectedParts = SHIP_PART_KEYS.filter(p => !collectedParts.includes(p));
    if (r < 0.15 && uncollectedParts.length > 0) return {key: uncollectedParts[Math.floor(Math.random()*uncollectedParts.length)], isShipPart: true};
    if (r < 0.35) { const c = Math.random(); if (c < 0.33) return {key:'xenonite', isCrystal:true, oxy:10, en:0}; else if (c < 0.66) return {key:'plasma_ore', isCrystal:true, oxy:0, en:15}; else return {key:'quantum_quartz', isCrystal:true, oxy:5, en:5}; }
    if (r < 0.50) return {key:'drill', isTool:true};
    else if (r < 0.60) return {key:'snack', isFood:true, amount:30};
    else if (r < 0.68) return {key:'fruit', isFoodFull:true};
    else if (r < 0.78) return {key:'battery', isOxygen:true, amount:20};
    else if (r < 0.85 && !player.shield) return {key:'shield', isShield:true};
    else if (r < 0.90 && !player.boots) return {key:'boots', isBoots:true};
    else if (r < 0.95) return {key:'scanner', isScanner:true};
    else return {key:'small_oxy', isOxygen:true, amount:10};
}

function applyArtifact(a) {
    if (a.isCrystal) {
        totalCrystals++;
        player.oxy = Math.min(MAX_OXY, player.oxy + (a.oxy||0));
        player.en = Math.min(MAX_EN, player.en + (a.en||0));
        return;
    }
    if (a.isShipPart) return;
    if (a.isTool) player.tool = TOOLS.DRILL;
    else if (a.isFood) {
        const before = player.en;
        player.en = Math.min(MAX_EN, player.en + a.amount);
        const gained = player.en - before;
        showToast(gained > 0 ? `🍫 +${gained} силы (${player.en}/${MAX_EN})` : '🍫 Сила уже полная!', 'success');
    }
    else if (a.isFoodFull) { player.en = MAX_EN; showToast('🍱 Сила восстановлена полностью!', 'success'); }
    else if (a.isOxygen) {
        const before = player.oxy;
        player.oxy = Math.min(MAX_OXY, player.oxy + a.amount);
        const gained = player.oxy - before;
        showToast(gained > 0 ? `💨 +${gained} O₂ (${player.oxy}/${MAX_OXY})` : '💨 Кислород уже полный!', 'success');
    }
    else if (a.isShield) player.shield = true;
    else if (a.isBoots) player.boots = true;
    else if (a.isScanner) updateFog(true);
}

function showArtifactModal(a) {
    const info = ARTIFACT_DESCRIPTIONS[a.key]; if (!info) return;
    document.getElementById('modal-icon').textContent = info.icon;
    document.getElementById('modal-title').textContent = info.title;
    document.getElementById('modal-desc').textContent = info.desc;
    artifactModal.style.display = 'flex';
}

function closeArtifactModal() { artifactModal.style.display = 'none'; if (pendingLevelComplete) { pendingLevelComplete = false; triggerWin(); } }
function showToast(text, type) { const t = document.getElementById('toast'); t.textContent = text; t.className = 'toast show ' + type; setTimeout(() => t.className = 'toast', 2500); }

function endTurn() {
    if (gameOver || gameWon || playerAnim.active) return; initAudio();
    player.oxy = Math.min(MAX_OXY, player.oxy + REC_OXY); player.en = Math.min(MAX_EN, player.en + REC_EN);
    let lost = 0; beacons.forEach(b => { b.timer--; if (b.timer <= 0) lost++; });
    beacons = beacons.filter(b => b.timer > 0); if (lost > 0) showToast(`⚠️ ${lost} маячков исчезли!`, "error");
    spawnBeacons();
    clearAttackReport();
    moveEnemies();
    if (player.oxy <= 0 || player.en <= 0) triggerLose();
    if (!gameOver && !gameWon) {
        if (!attackReport || attackReport.hits.length === 0) showToast("Ход завершен.", "success");
        updateUI();
    }
}

function triggerLose() { gameOver = true; playSound('lose'); showEndScreen(false); }
function triggerWin() { gameWon = true; playSound('win'); showEndScreen(true); }

function showEndScreen(win) {
    restartOverlay.style.display = 'flex';
    if (win) { endTitle.innerText = "РЕМОНТ ЗАВЕРШЁН!"; endTitle.style.color = "#00ff88"; endSubtitle.innerText = "Все части найдены! Летим на следующую планету!"; endStats.innerText = `Уровень ${level} | Кристаллов: ${totalCrystals}`; restartBtn.innerText = "🚀 ВЗЛЁТ"; }
    else { endTitle.innerText = "ВАС ОКРУЖИЛИ!"; endTitle.style.color = "#ff4444"; endSubtitle.innerText = "Инопланетяне победили..."; endStats.innerText = `Уровень ${level} | Кристаллов: ${totalCrystals}`; restartBtn.innerText = "ПОПРОБОВАТЬ ЕЩЕ РАЗ"; }
}

function nextLevel() {
    level++; gameOver = false; gameWon = false;
    player.q = Math.floor(MAP_W/2); player.r = Math.floor(MAP_H/2);
    player.oxy = MAX_OXY; player.en = MAX_EN; player.shipParts = 0;
    collectedParts = [];
    clearAttackReport();
    const d = Math.floor((level-1)/5); player.oxy = Math.max(20, MAX_OXY - d*5); player.en = Math.max(50, MAX_EN - d*10);
    generateMap();
    digProg = {}; beacons = []; enemies = []; enemyAnims = {};
    spawnBeacons(); spawnEnemies(); updateFog();
    const s = h2p(player.q, player.r);
    cam.x = cvs.width/2 - s.x*cam.zoom; cam.y = cvs.height/2 - s.y*cam.zoom;
    restartOverlay.style.display = 'none'; showToast(`Уровень ${level}!`, "success"); updateUI();
}

function moveEnemies() {
    enemies.forEach(e => {
        const d = dist(e.q, e.r, player.q, player.r);
        if (e.type === 'crawler') {
            let steps = (d <= 5) ? 2 : 1;
            for (let i=0; i<steps; i++) {
                if (dist(e.q, e.r, player.q, player.r) > 1) {
                    let best = null, minD = 999;
                    neighbors(e.q, e.r).forEach(n => { if (map[n.q][n.r].pass) { const dd = dist(n.q, n.r, player.q, player.r); if (dd < minD) { minD = dd; best = n; } } });
                    if (best) { startEnemyAnim(e, best.q, best.r); e.q = best.q; e.r = best.r; }
                }
            }
            if (dist(e.q, e.r, player.q, player.r) <= 1) attackPlayer(e, 10, 5);
        } else if (e.type === 'sentinel') {
            if (d <= 1.5) attackPlayer(e, 15, 10);
        }
    });
}

function startEnemyAnim(e, tq, tr) {
    const a = enemyAnims[e.id];
    if (!a) return;
    const tp = h2p(tq, tr);
    if (a.prog >= 1 && a.queue.length === 0) { a.tx = tp.x; a.ty = tp.y; a.prog = 0; }
    else a.queue.push({x: tp.x, y: tp.y});
}

function attackPlayer(enemy, de, do_) {
    playSound('attack'); setTimeout(() => playSound('damage'), 100);
    let fe = de, fo = do_;
    const shielded = player.shield;
    if (shielded) { fe = Math.floor(de/2); fo = Math.floor(do_/2); }
    player.en = Math.max(0, player.en - fe); player.oxy = Math.max(0, player.oxy - fo);

    if (!attackReport) attackReport = { hits: [], shielded: false, digBroken: false };
    attackReport.hits.push({ name: ENEMY_NAMES[enemy.type] || 'Враг', en: fe, oxy: fo });
    if (shielded) attackReport.shielded = true;

    const k = player.q+","+player.r;
    if (digProg[k]) { digProg[k] = Math.max(0, digProg[k]-1); attackReport.digBroken = true; }
    updateUI();
}

function drawHexTexture(q, r, tile, hl=false) {
    const p = h2p(q, r); const x = p.x*cam.zoom + cam.x; const y = p.y*cam.zoom + cam.y; const sz = HEX_SIZE*cam.zoom;

    const cache = tileCache[tile.key];
    if (cache) {
        const scale = sz / cache.base;
        const dw = cache.w * scale, dh = cache.h * scale;
        ctx.drawImage(cache.canvas, x - dw/2, y - dh/2, dw, dh);
    } else {
        ctx.save();
        ctx.beginPath();
        for (let i=0; i<6; i++) { const a = Math.PI/180*(60*i-30); const hx = x + sz*Math.cos(a); const hy = y + sz*Math.sin(a); if (i===0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy); }
        ctx.closePath();
        let c = '#333'; if (tile === TILES.GRASS) c = '#22c55e'; else if (tile === TILES.WATER) c = '#1d4ed8'; else if (tile === TILES.DIRT) c = '#78350f'; else c = '#334155';
        ctx.fillStyle = c; ctx.fill();
        ctx.restore();
    }

    if (hl) {
        ctx.save();
        ctx.beginPath();
        for (let i=0; i<6; i++) { const a = Math.PI/180*(60*i-30); const hx = x + sz*Math.cos(a); const hy = y + sz*Math.sin(a); if (i===0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy); }
        ctx.closePath();
        const pulse = 0.3 + Math.sin(Date.now()/300)*0.12;
        ctx.fillStyle = `rgba(0,212,255,${pulse})`; ctx.fill();
        ctx.strokeStyle = 'rgba(0,212,255,0.9)'; ctx.lineWidth = 3*cam.zoom; ctx.stroke();
        ctx.shadowColor = '#00d4ff'; ctx.shadowBlur = 10*cam.zoom; ctx.stroke(); ctx.shadowBlur = 0;
        ctx.restore();
    }
}

function drawSelectionPath() {
    if (!hoveredCell || !selectionMode) return;
    const md = reachableCells.get(`${hoveredCell.q},${hoveredCell.r}`); if (!md) return;
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3*cam.zoom;
    ctx.setLineDash([8*cam.zoom, 6*cam.zoom]); ctx.lineCap = 'round';
    ctx.beginPath(); const sp = h2p(player.q, player.r);
    ctx.moveTo(sp.x*cam.zoom + cam.x, sp.y*cam.zoom + cam.y);
    for (const s of md.path) { const p = h2p(s.q, s.r); ctx.lineTo(p.x*cam.zoom + cam.x, p.y*cam.zoom + cam.y); }
    ctx.stroke(); ctx.restore();
}

function getPlayerPos() {
    if (playerAnim.active && playerAnim.path.length > 0) {
        const i = playerAnim.currentStepIndex;
        const pq = i===0 ? player.q : playerAnim.path[i-1].q;
        const pr = i===0 ? player.r : playerAnim.path[i-1].r;
        const nx = playerAnim.path[i];
        const p1 = h2p(pq, pr); const p2 = h2p(nx.q, nx.r);
        return { x: (p1.x + (p2.x-p1.x)*playerAnim.progress)*cam.zoom + cam.x, y: (p1.y + (p2.y-p1.y)*playerAnim.progress)*cam.zoom + cam.y };
    }
    const p = h2p(player.q, player.r);
    return { x: p.x*cam.zoom + cam.x, y: p.y*cam.zoom + cam.y };
}

function drawPlayer() {
    const pos = getPlayerPos(); const x = pos.x; const y = pos.y; const s = HEX_SIZE*cam.zoom;
    const breath = Math.sin(Date.now()/300)*0.05 + 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(breath, breath);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, s*0.6, s*0.4, s*0.15, 0, 0, Math.PI*2); ctx.fill();
    if (player.shield) { ctx.strokeStyle = 'rgba(0,212,255,0.7)'; ctx.lineWidth = 3; ctx.shadowColor = '#00d4ff'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(0, 0, s*0.7, 0, Math.PI*2); ctx.stroke(); ctx.shadowBlur = 0; }
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-s*0.3, -s*0.4, s*0.6, s*0.5);
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.roundRect(-s*0.35, -s*0.5, s*0.7, s*0.8, s*0.2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -s*0.5, s*0.35, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -s*0.5, s*0.25, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-s*0.1, -s*0.6, s*0.08, 0, Math.PI*2); ctx.fill();
    ctx.restore();
}

function drawBeacon(b) {
    const p = h2p(b.q, b.r); const x = p.x*cam.zoom + cam.x; const y = p.y*cam.zoom + cam.y; const s = HEX_SIZE*cam.zoom;
    const pulse = 1 + Math.sin(Date.now()/800)*0.15;
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#ff4466'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, s*0.5, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(0, 0, s*0.25, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `bold ${13*cam.zoom}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillText(b.timer, 0, 1);
    ctx.restore();
}

function drawEnemy(e) {
    if (!seen[e.q][e.r]) return;
    let anim = enemyAnims[e.id];
    if (!anim) { const p = h2p(e.q, e.r); anim = {x: p.x, y: p.y, tx: p.x, ty: p.y, prog: 1, queue: []}; enemyAnims[e.id] = anim; }
    const cx = anim.x + (anim.tx-anim.x)*anim.prog;
    const cy = anim.y + (anim.ty-anim.y)*anim.prog;
    const x = cx*cam.zoom + cam.x; const y = cy*cam.zoom + cam.y; const s = HEX_SIZE*cam.zoom;
    ctx.save(); ctx.translate(x, y);
    if (e.type === 'crawler') {
        const pulse = 1 + Math.sin(Date.now()/150)*0.1;
        ctx.scale(pulse, pulse);
        ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(0, 0, s*0.55, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        const wiggle = Math.sin(Date.now()/100)*0.2;
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-s*0.3, -s*0.2); ctx.lineTo(-s*0.6, -s*0.5 + wiggle*s);
        ctx.moveTo(s*0.3, -s*0.2); ctx.lineTo(s*0.6, -s*0.5 - wiggle*s); ctx.stroke();
        ctx.fillStyle = '#ff0000'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(-s*0.18, -s*0.1, s*0.1, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(s*0.18, -s*0.1, s*0.1, 0, Math.PI*2); ctx.fill();
        ctx.shadowBlur = 0;
    } else {
        const breathe = Math.sin(Date.now()/200)*0.05 + 1;
        ctx.scale(breathe, breathe);
        ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#cc2233';
        ctx.beginPath(); ctx.roundRect(-s*0.3, -s*0.35, s*0.6, s*0.7, s*0.15); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-s*0.15, -s*0.1, s*0.3, s*0.08);
        ctx.fillStyle = '#991122'; ctx.beginPath(); ctx.arc(0, -s*0.4, s*0.3, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#ff3344'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(-s*0.12, -s*0.42, s*0.07, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(s*0.12, -s*0.42, s*0.07, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#ff3344'; ctx.lineWidth = 2; ctx.shadowBlur = 6;
        ctx.beginPath(); ctx.moveTo(-s*0.1, -s*0.32); ctx.lineTo(s*0.1, -s*0.32); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#cc2233'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-s*0.3, -s*0.1); ctx.lineTo(-s*0.55, -s*0.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s*0.3, -s*0.1); ctx.lineTo(s*0.55, -s*0.25); ctx.stroke();
        const ringPulse = Math.sin(Date.now()/300)*0.1 + 1;
        ctx.strokeStyle = 'rgba(255,50,50,0.5)'; ctx.lineWidth = 2*cam.zoom;
        ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(0, 0, s*0.65*ringPulse, 0, Math.PI*2); ctx.stroke();
        ctx.shadowBlur = 0;
    }
    ctx.restore();
}

function render() {
    ctx.fillStyle = '#0a0e1a'; ctx.fillRect(0, 0, cvs.width, cvs.height);
    for (let r=0; r<MAP_H; r++) for (let q=0; q<MAP_W; q++) {
        if (seen[q][r]) {
            const hl = selectionMode && reachableCells.has(`${q},${r}`);
            const hv = hoveredCell && hoveredCell.q===q && hoveredCell.r===r;
            drawHexTexture(q, r, map[q][r], hl || hv);
        }
    }
    drawSelectionPath();
    beacons.forEach(drawBeacon);
    enemies.forEach(drawEnemy);
    drawPlayer();
}

function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(64, ts - lastTs);
    lastTs = ts;

    if (playerAnim.active) {
        playerAnim.progress += dt / MS_PER_STEP;
        if (playerAnim.progress >= 1) {
            playerAnim.progress = 0;
            playerAnim.currentStepIndex++;
            playSound('step');
            if (playerAnim.currentStepIndex >= playerAnim.path.length) finishMoveAnimation();
        }
    }

    for (const k in enemyAnims) {
        const a = enemyAnims[k];
        if (a.prog < 1) {
            a.prog += dt / MS_PER_HOP;
            if (a.prog >= 1) {
                a.x = a.tx; a.y = a.ty;
                if (a.queue.length > 0) { const n = a.queue.shift(); a.tx = n.x; a.ty = n.y; a.prog = 0; }
                else a.prog = 1;
            }
        }
    }

    render();
    updateDigPopup();
    updateAttackPopup();
    requestAnimationFrame(loop);
}

function setupInput() {
    window.addEventListener('resize', () => { cvs.width = window.innerWidth; cvs.height = window.innerHeight - 140; });
    cvs.addEventListener('wheel', e => {
        e.preventDefault();
        const d = e.deltaY > 0 ? -0.1 : 0.1;
        const nz = Math.max(0.5, Math.min(3, cam.zoom + d));
        const rect = cvs.getBoundingClientRect();
        const mx = e.clientX - rect.left; const my = e.clientY - rect.top;
        cam.x = mx - (mx - cam.x)*(nz/cam.zoom); cam.y = my - (my - cam.y)*(nz/cam.zoom);
        cam.zoom = nz;
    }, {passive: false});
    cvs.addEventListener('mousedown', e => { initAudio(); cam.drag = true; cam.lx = e.clientX; cam.ly = e.clientY; });
    cvs.addEventListener('mousemove', e => {
        if (cam.drag) { cam.x += e.clientX - cam.lx; cam.y += e.clientY - cam.ly; cam.lx = e.clientX; cam.ly = e.clientY; }
        if (selectionMode && !cam.drag) {
            const rect = cvs.getBoundingClientRect();
            const h = p2h(e.clientX - rect.left, e.clientY - rect.top);
            hoveredCell = reachableCells.has(`${h.q},${h.r}`) ? h : null;
        }
    });
    const stop = () => cam.drag = false;
    cvs.addEventListener('mouseup', stop); cvs.addEventListener('mouseleave', stop);
    cvs.addEventListener('click', e => {
        if (artifactModal.style.display === 'flex' || gameOver || gameWon || playerAnim.active) return;
        const rect = cvs.getBoundingClientRect();
        const h = p2h(e.clientX - rect.left, e.clientY - rect.top);
        if (h.q === player.q && h.r === player.r) { toggleSelectionMode(); return; }
        if (selectionMode) {
            if (reachableCells.has(`${h.q},${h.r}`)) tryMoveToCell(h.q, h.r);
            else { selectionMode = false; reachableCells.clear(); hoveredCell = null; }
        }
    });
    document.getElementById('endTurnBtn').onclick = endTurn;
    document.getElementById('dig-popup-btn').onclick = dig;
    restartBtn.onclick = () => { if (gameWon) nextLevel(); else location.reload(); };
    document.getElementById('modal-close-btn').onclick = closeArtifactModal;
    artifactModal.addEventListener('click', e => { if (e.target === artifactModal) closeArtifactModal(); });
    soundBtn.onclick = () => {
        soundOn = !soundOn;
        soundBtn.textContent = soundOn ? '🔊' : '🔇';
        soundBtn.classList.toggle('muted', !soundOn);
        if (soundOn) initAudio();
    };
}

function updateUI() {
    document.getElementById('oxy-bar').style.width = (player.oxy/MAX_OXY*100) + '%';
    document.getElementById('oxy-text').textContent = player.oxy + '/' + MAX_OXY;
    document.getElementById('en-bar').style.width = (player.en/MAX_EN*100) + '%';
    document.getElementById('en-text').textContent = player.en + '/' + MAX_EN;
    document.getElementById('ship-parts').textContent = player.shipParts + ' / ' + SHIP_PARTS_NEEDED;
    document.getElementById('crystals').textContent = totalCrystals;
    document.getElementById('toolName').textContent = player.tool.name;
    document.getElementById('toolSpeed').textContent = player.tool.spd;
    document.getElementById('level-display').textContent = 'Уровень ' + level;
    let cnt = 0; for (let q=0; q<MAP_W; q++) for (let r=0; r<MAP_H; r++) if (seen[q][r]) cnt++;
    document.getElementById('explored').textContent = Math.round(cnt/(MAP_W*MAP_H)*100) + '%';
    document.getElementById('shield-indicator').classList.toggle('active', player.shield);
    document.getElementById('boots-indicator').classList.toggle('active', player.boots);

    const passNeighbors = neighbors(player.q, player.r).filter(n => map[n.q][n.r].pass);
    const enOk = passNeighbors.some(n => player.en >= COST_EN * stepMult(n));
    const oxyOk = passNeighbors.some(n => player.oxy >= COST_OXY * stepMult(n));
    const attention = passNeighbors.length > 0 && (!enOk || !oxyOk);

    document.getElementById('endTurnBtn').classList.toggle('attention', attention);

    const hint = document.getElementById('end-turn-hint');
    if (attention) {
        let txt;
        if (!enOk && !oxyOk) txt = '⚠️ Нет сил и кислорода';
        else if (!enOk) txt = '⚠️ Недостаточно сил';
        else txt = '⚠️ Недостаточно кислорода';
        hint.textContent = txt;
        hint.classList.add('show');
    } else {
        hint.classList.remove('show');
    }
}

function resize() { cvs.width = window.innerWidth; cvs.height = window.innerHeight - 140; }
window.onload = init;