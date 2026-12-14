console.log("Игра v24.0 (terrain.png restored) загружается...");

const HEX_SIZE = 35;
const MAP_W = 25, MAP_H = 25;
const SHIP_PARTS_NEEDED = 5, MAX_SELECTION_RADIUS = 10;
const MAX_OXY = 50, MAX_EN = 100, COST_OXY = 2, COST_EN = 5, REC_OXY = 15, REC_EN = 25;
const MS_PER_STEP = 160, MS_PER_HOP = 300;
const BONUS_DURATION = 10, DRILL_MAX_USES = 10;
const SAVE_KEY = 'spaceExplorer_save_v1';
const BAR_H = 160;

const ICONS_SHEET = 'icons.png', ICONS_COLS = 6, ICONS_ROWS = 4;
let ICON_CELL_W = 0, ICON_CELL_H = 0;

const TERRAIN_COLS = 6, TERRAIN_ROWS = 3;
let TW = 128, TH = 144;

// Трава = 1-й гекс 3-го ряда, грунт = 3-й гекс 2-го ряда, лава = 5-й гекс 2-го ряда,
// вода = 5-й гекс 3-го ряда, лёд = 5-й гекс 1-го ряда
const TILE_COORDS = {
    GRASS: [2,0],
    DIRT:  [1,2],
    LAVA:  [1,4],
    WATER: [2,4],
    ICE:   [0,4]
};

const ICON_COORDS = {
    drill:[0,0], battery:[0,1], snack:[0,2], fruit:[0,3], oxygen:[0,4], small_oxy:[0,5],
    shield:[1,0], boots:[1,1], scanner:[1,2], xenonite:[1,3], plasma_ore:[1,4], quantum_quartz:[1,5],
    engine:[2,0], fuel_tank:[2,1], nav_computer:[2,2], hull:[2,3], antenna:[2,4], level_icon:[2,5],
    astronaut_left:[3,0], astronaut_right:[3,1], crawler:[3,2], sentinel:[3,3], plant:[3,4], drone:[3,5]
};

// Непроходима только лава
const TILES = {
    GRASS: { pass:true,  key:'GRASS' },
    DIRT:  { pass:true,  key:'DIRT' },
    LAVA:  { pass:false, key:'LAVA' },
    WATER: { pass:true,  costMult:2, key:'WATER' },
    ICE:   { pass:true,  key:'ICE' }
};

const BIOMES = [
    { name:"Зелёная Планета", tiles:[
        {tile:TILES.GRASS,weight:.50},{tile:TILES.DIRT,weight:.24},
        {tile:TILES.WATER,weight:.16},{tile:TILES.LAVA,weight:.10}]},
    { name:"Пустыня Засухи", tiles:[
        {tile:TILES.DIRT,weight:.54},{tile:TILES.GRASS,weight:.20},
        {tile:TILES.WATER,weight:.12},{tile:TILES.LAVA,weight:.14}]},
    { name:"Ледяной Мир", tiles:[
        {tile:TILES.ICE,weight:.48},{tile:TILES.DIRT,weight:.20},
        {tile:TILES.WATER,weight:.18},{tile:TILES.LAVA,weight:.14}]},
    { name:"Вулканические Пустоши", tiles:[
        {tile:TILES.DIRT,weight:.44},{tile:TILES.LAVA,weight:.24},
        {tile:TILES.GRASS,weight:.20},{tile:TILES.WATER,weight:.12}]}
];

const TOOLS = { SHOVEL:{name:'Лопата',spd:1}, DRILL:{name:'Бур',spd:3} };
const ENEMY_NAMES = { crawler:'Ползучий инопланетный гад', sentinel:'Страж' };

const ARTIFACT_DESCRIPTIONS = {
    drill:{title:'Плазменный бур',desc:'Скорость раскопок x3! Хватит на 10 раскопок.'},
    battery:{title:'Аккумулятор O₂',desc:'+20 кислорода.'},
    snack:{title:'Энерго-батончик',desc:'+30 силы.'},
    fruit:{title:'Инопланетный фрукт',desc:'Полная сила!'},
    oxygen:{title:'Баллон O₂',desc:'+20 кислорода.'},
    shield:{title:'Энергетический щит',desc:'Урон снижен на 50%. Держится 10 ходов.'},
    boots:{title:'Грави-ботинки',desc:'Вода не замедляет. Держатся 10 ходов.'},
    scanner:{title:'Сканер',desc:'Открывает большую область карты.'},
    small_oxy:{title:'Малый баллон O₂',desc:'+10 кислорода.'},
    xenonite:{title:'Ксенонит',desc:'Редкий минерал. (+10 O₂)'},
    plasma_ore:{title:'Плазменная руда',desc:'Источник энергии. (+15 EN)'},
    quantum_quartz:{title:'Квантовый кварц',desc:'Сверхпроводник. (+5/+5)'},
    engine:{title:'Двигатель',desc:'Основной движитель корабля.'},
    fuel_tank:{title:'Топливный бак',desc:'Запас реактивного топлива.'},
    nav_computer:{title:'Навигационный компьютер',desc:'Система управления полётом.'},
    hull:{title:'Защитный корпус',desc:'Обшивка от метеоритов.'},
    antenna:{title:'Антенна связи',desc:'Координация с базой.'}
};
const SHIP_PART_KEYS = ['engine','fuel_tank','nav_computer','hull','antenna'];

let player = { q:12, r:12, oxy:MAX_OXY, en:MAX_EN, tool:TOOLS.SHOVEL, shipParts:0, shield:false, boots:false, facing:'left' };
let playerAnim = { active:false, path:[], progress:0, currentStepIndex:0 };
let enemyAnims = {}, enemyIdCounter = 0;
let cam = { x:0, y:0, zoom:1, drag:false, lx:0, ly:0 };
let map = [], seen = [], beacons = [], enemies = [], digProg = {};
let gameOver=false, gameWon=false, level=1, totalCrystals=0, pendingLevelComplete=false;
let selectionMode=false, reachableCells=new Map(), hoveredCell=null;
let audioCtx=null, soundOn=true, terrainImg=null, iconsImg=null;
let collectedParts = [], tileCache = {}, lastTs = 0, attackReport = null, currentBiome = null;
let shieldTurns=0, drillUses=0, bootsTurns=0, difficulty='normal', menuOpen=false;

const cvs = document.getElementById('gameCanvas');
const ctx = cvs.getContext('2d');
const restartOverlay = document.getElementById('restart-overlay');
const endTitle = document.getElementById('end-game-title');
const endSubtitle = document.getElementById('end-game-subtitle');
const endSubtitle2 = document.getElementById('end-game-subtitle-2');
const endStats = document.getElementById('end-game-stats');
const restartBtn = document.getElementById('restart-btn');
const artifactModal = document.getElementById('artifact-modal');
const digPopup = document.getElementById('dig-popup');
const attackPopup = document.getElementById('attack-popup');
const attackText = document.getElementById('attack-text');
const soundBtn = document.getElementById('sound-btn');
const launchOverlay = document.getElementById('launch-overlay');

function loadImage(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error(src));i.src=src;});}

async function loadAssets(){
    try{ terrainImg = await loadImage('terrain.png'); }catch(e){ console.warn('terrain.png не загружен'); }
    if(terrainImg){ TW = terrainImg.width/TERRAIN_COLS; TH = terrainImg.height/TERRAIN_ROWS; buildTileCache(); }
    try{ iconsImg = await loadImage(ICONS_SHEET); }catch(e){ console.warn('icons.png не загружен'); }
    if(iconsImg){ ICON_CELL_W = iconsImg.width/ICONS_COLS; ICON_CELL_H = iconsImg.height/ICONS_ROWS; }
}

function buildTileCache(){
    const S = 80;
    for(const key in TILE_COORDS){
        const co = TILE_COORDS[key];
        const w = Math.ceil(Math.sqrt(3)*S)+8, h = Math.ceil(2*S)+8;
        const c = document.createElement('canvas'); c.width=w; c.height=h;
        const g = c.getContext('2d'); const cx=w/2, cy=h/2;
        g.beginPath();
        for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-30);const hx=cx+S*Math.cos(a),hy=cy+S*Math.sin(a);i?g.lineTo(hx,hy):g.moveTo(hx,hy);}
        g.closePath(); g.save(); g.clip();
        const side = S*2.6;
        g.drawImage(terrainImg, co[1]*TW, co[0]*TH, TW, TH, cx-side/2, cy-side/2, side, side);
        const grad = g.createRadialGradient(cx,cy,S*0.1,cx,cy,S);
        grad.addColorStop(0,'rgba(255,255,255,0.15)'); grad.addColorStop(0.7,'rgba(0,0,0,0)'); grad.addColorStop(1,'rgba(0,0,0,0.5)');
        g.fillStyle=grad; g.fillRect(0,0,w,h); g.restore();
        g.strokeStyle='rgba(0,0,0,0.4)'; g.lineWidth=2; g.stroke();
        tileCache[key]={canvas:c,w,h,base:S};
    }
}

function initAudio(){if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();}
function playSound(type){
    if(!audioCtx||!soundOn)return; const now=audioCtx.currentTime;
    const osc=(f,t,v,d)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=t;o.frequency.setValueAtTime(f,now);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(0.001,now+d);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+d);};
    if(type==='step')osc(200,'triangle',0.05,0.1);
    else if(type==='attack'){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.setValueAtTime(400,now);o.frequency.exponentialRampToValueAtTime(100,now+0.15);g.gain.setValueAtTime(0.1,now);g.gain.linearRampToValueAtTime(0,now+0.15);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+0.15);}
    else if(type==='damage')osc(100,'sawtooth',0.1,0.3);
    else if(type==='loot'){osc(800,'sine',0.1,0.1);setTimeout(()=>osc(1200,'sine',0.1,0.2),50);}
    else if(type==='win')[523.25,659.25,783.99].forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(0.1,now+0.1+i*0.1);g.gain.exponentialRampToValueAtTime(0.001,now+2);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+2);});
    else if(type==='lose'){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(300,now);o.frequency.linearRampToValueAtTime(50,now+1.5);g.gain.setValueAtTime(0.2,now);g.gain.linearRampToValueAtTime(0.001,now+1.5);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+1.5);}
    else if(type==='select')osc(600,'sine',0.08,0.08);
    else if(type==='launch'){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(80,now);o.frequency.exponentialRampToValueAtTime(400,now+2.5);g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(0.15,now+0.5);g.gain.linearRampToValueAtTime(0,now+3);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+3);}
}

function hexPath(x,y,s){ctx.beginPath();for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-30);const px=x+s*Math.cos(a),py=y+s*Math.sin(a);i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();}
function h2p(q,r){return {x:HEX_SIZE*Math.sqrt(3)*(q+0.5*(r&1)), y:HEX_SIZE*1.5*r};}
function p2h(px,py){px=(px-cam.x)/cam.zoom;py=(py-cam.y)/cam.zoom;const qf=(Math.sqrt(3)/3*px-1/3*py)/HEX_SIZE;const rf=(2/3*py)/HEX_SIZE;const ax=hRound(qf,rf);return {q:ax.q+((ax.r-(ax.r&1))/2), r:ax.r};}
function hRound(q,r){let s=-q-r;let rq=Math.round(q),rr=Math.round(r),rs=Math.round(s);const dq=Math.abs(rq-q),dr=Math.abs(rr-r),ds=Math.abs(rs-s);if(dq>dr&&dq>ds)rq=-rr-rs;else if(dr>ds)rr=-rq-rs;return {q:rq,r:rr};}
function toAxial(q,r){return {q:q-((r-(r&1))/2), r:r};}
function dist(q1,r1,q2,r2){const a=toAxial(q1,r1),b=toAxial(q2,r2);return (Math.abs(a.q-b.q)+Math.abs(a.q+a.r-b.q-b.r)+Math.abs(a.r-b.r))/2;}
function neighbors(q,r){const dirs=(r&1)===0?[[1,0],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1]]:[[1,0],[1,-1],[0,-1],[-1,0],[0,1],[1,1]];return dirs.map(d=>({q:q+d[0],r:r+d[1]})).filter(n=>n.q>=0&&n.q<MAP_W&&n.r>=0&&n.r<MAP_H);}
function stepMult(n){const t=map[n.q][n.r];return (player.boots&&t===TILES.WATER)?1:(t.costMult||1);}

function calculateReachable(){
    reachableCells.clear();
    const maxSteps=Math.min(Math.floor(player.oxy/COST_OXY),Math.floor(player.en/COST_EN),MAX_SELECTION_RADIUS);
    if(maxSteps<=0)return;
    const sk=`${player.q},${player.r}`;
    let queue=[{q:player.q,r:player.r,costOxy:0,costEn:0,path:[]}];
    let visited=new Map(); visited.set(sk,{costOxy:0,costEn:0,path:[]}); reachableCells.set(sk,{costOxy:0,costEn:0,path:[]});
    while(queue.length){
        const cur=queue.shift();
        if(cur.path.length>=maxSteps)continue;
        for(const n of neighbors(cur.q,cur.r)){
            const key=`${n.q},${n.r}`;
            if(!seen[n.q]||!seen[n.q][n.r])continue;
            if(!map[n.q][n.r].pass)continue;
            const mult=stepMult(n);
            const nOxy=cur.costOxy+COST_OXY*mult, nEn=cur.costEn+COST_EN*mult;
            if(nOxy>player.oxy||nEn>player.en)continue;
            if(visited.has(key))continue;
            const np={costOxy:nOxy,costEn:nEn,path:[...cur.path,{q:n.q,r:n.r}]};
            visited.set(key,np); reachableCells.set(key,np);
            queue.push({q:n.q,r:n.r,costOxy:nOxy,costEn:nEn,path:np.path});
        }
    }
}
function toggleSelectionMode(){selectionMode=!selectionMode;if(selectionMode){calculateReachable();playSound('select');}else{reachableCells.clear();hoveredCell=null;}}

async function init(){
    await loadAssets(); resize();
    generateMap(); spawnBeacons(); spawnEnemies(); updateFog();
    const s=h2p(player.q,player.r);
    cam.x=cvs.width/2-s.x*cam.zoom; cam.y=cvs.height/2-s.y*cam.zoom;
    setupInput(); updateUI(); requestAnimationFrame(loop);
}

function pickRandomTile(b){const r=Math.random();let c=0;for(const e of b.tiles){c+=e.weight;if(r<c)return e.tile;}return b.tiles[b.tiles.length-1].tile;}
function generateMap(){
    currentBiome=BIOMES[Math.floor(Math.random()*BIOMES.length)];
    for(let q=0;q<MAP_W;q++){map[q]=[];seen[q]=[];for(let r=0;r<MAP_H;r++){map[q][r]=pickRandomTile(currentBiome);seen[q][r]=false;}}
    map[player.q][player.r]=currentBiome.tiles[0].tile;
}
function getEnemyLimits(){
    if(level<=2)return {crawler:2,sentinel:2};
    if(level<=4)return {crawler:3,sentinel:4};
    const e=level-5;
    return e%2===0?{crawler:5+Math.ceil(e/2),sentinel:5+Math.floor(e/2)}:{crawler:5+Math.floor(e/2),sentinel:5+Math.ceil(e/2)};
}
function spawnBeacons(){
    if(gameOver||gameWon||beacons.length>=3)return;
    let att=0;
    while(beacons.length<3&&att<1000){
        const q=Math.floor(Math.random()*MAP_W),r=Math.floor(Math.random()*MAP_H);
        if(map[q][r].pass&&!(q===player.q&&r===player.r)&&!beacons.some(b=>b.q===q&&b.r===r)){
            const onSentinel=enemies.some(e=>e.q===q&&e.r===r&&e.type==='sentinel');
            if(!onSentinel&&dist(player.q,player.r,q,r)>5)beacons.push({q,r,dug:false,timer:15+Math.floor(Math.random()*10)});
        }
        att++;
    }
}
function spawnEnemies(){
    enemies=[];enemyAnims={};
    const lim=getEnemyLimits();
    let att=0;
    while(enemies.filter(e=>e.type==='crawler').length<lim.crawler&&att<1000){
        const q=Math.floor(Math.random()*MAP_W),r=Math.floor(Math.random()*MAP_H);
        if(map[q][r].pass&&!(q===player.q&&r===player.r)&&dist(player.q,player.r,q,r)>7){
            const e={id:enemyIdCounter++,q,r,type:'crawler'};enemies.push(e);
            const p=h2p(q,r);enemyAnims[e.id]={x:p.x,y:p.y,tx:p.x,ty:p.y,prog:1,queue:[]};
        }
        att++;
    }
    att=0;
    while(enemies.filter(e=>e.type==='sentinel').length<lim.sentinel&&att<1000){
        const q=Math.floor(Math.random()*MAP_W),r=Math.floor(Math.random()*MAP_H);
        if(map[q][r].pass&&!(q===player.q&&r===player.r)&&dist(player.q,player.r,q,r)>7){
            const e={id:enemyIdCounter++,q,r,type:'sentinel'};enemies.push(e);
            const p=h2p(q,r);enemyAnims[e.id]={x:p.x,y:p.y,tx:p.x,ty:p.y,prog:1,queue:[]};
        }
        att++;
    }
}
function updateFog(isScanner=false){
    const rad=isScanner?6:2;
    for(let dq=-rad;dq<=rad;dq++)for(let dr=-rad;dr<=rad;dr++){
        const nq=player.q+dq,nr=player.r+dr;
        if(nq>=0&&nq<MAP_W&&nr>=0&&nr<MAP_H&&dist(player.q,player.r,nq,nr)<=rad)seen[nq][nr]=true;
    }
}
function tryMoveToCell(tq,tr){
    const md=reachableCells.get(`${tq},${tr}`);
    if(!md){showToast("Нельзя туда!","error");return;}
    player.oxy-=md.costOxy;player.en-=md.costEn;
    playerAnim.active=true;playerAnim.path=md.path;playerAnim.progress=0;playerAnim.currentStepIndex=0;
    selectionMode=false;reachableCells.clear();hoveredCell=null;
    clearAttackReport();playSound('step');updateUI();
}
function finishMoveAnimation(){
    const last=playerAnim.path[playerAnim.path.length-1];
    player.q=last.q;player.r=last.r;playerAnim.active=false;playerAnim.path=[];
    updateFog();updateUI();
}
function updateDigPopup(){
    const b=beacons.find(x=>x.q===player.q&&x.r===player.r&&!x.dug);
    const ok=b&&!playerAnim.active&&!gameOver&&!gameWon&&artifactModal.style.display!=='flex'&&player.oxy>=1&&player.en>=5;
    if(!ok){digPopup.style.display='none';return;}
    const p=h2p(player.q,player.r);
    digPopup.style.display='block';
    digPopup.style.left=(p.x*cam.zoom+cam.x)+'px';
    digPopup.style.top=(p.y*cam.zoom+cam.y-HEX_SIZE*cam.zoom*1.05)+'px';
}
function clearAttackReport(){attackReport=null;attackPopup.style.display='none';}
function buildAttackText(){
    if(!attackReport||!attackReport.hits.length)return '';
    const lines=[];
    attackReport.hits.forEach(h=>{
        const parts=[];
        if(h.en>0)parts.push(`−${h.en} силы`);
        if(h.oxy>0)parts.push(`−${h.oxy} O₂`);
        const dmg=parts.length?parts.join(', '):'без урона';
        lines.push(`<div class="attack-line">${h.name}</div>`);
        lines.push(`<div class="dmg-line">Урон: <span class="dmg">${dmg}</span></div>`);
    });
    if(attackReport.shielded)lines.push('<div class="shield-note">🛡️ Щит поглотил часть урона</div>');
    if(attackReport.digBroken)lines.push('<div class="dig-note">💥 Раскопки сбиты!</div>');
    return lines.join('');
}
function updateAttackPopup(){
    if(!attackReport||!attackReport.hits.length||playerAnim.active||gameOver||gameWon||artifactModal.style.display==='flex'||selectionMode){attackPopup.style.display='none';return;}
    attackText.innerHTML=buildAttackText();
    const p=h2p(player.q,player.r);
    attackPopup.style.display='block';
    attackPopup.style.left=(p.x*cam.zoom+cam.x)+'px';
    attackPopup.style.top=(p.y*cam.zoom+cam.y-HEX_SIZE*cam.zoom*1.15)+'px';
}
function dig(){
    if(gameOver||gameWon||playerAnim.active)return;
    initAudio();
    const b=beacons.find(x=>x.q===player.q&&x.r===player.r&&!x.dug);
    if(!b){showToast("Пусто!","error");return;}
    const key=player.q+","+player.r;
    if(!digProg[key])digProg[key]=0;
    const need=Math.ceil(3/player.tool.spd);
    if(player.oxy<1||player.en<5){showToast("Нет сил!","error");return;}
    player.oxy--;player.en-=5;digProg[key]++;
    if(player.tool===TOOLS.DRILL&&drillUses>0){drillUses--;if(drillUses===0){player.tool=TOOLS.SHOVEL;showToast('🔩 Бур сломался!','error');}}
    showToast(`Раскопки: ${digProg[key]}/${need}`,"success");
    if(digProg[key]>=need){
        b.dug=true;delete digProg[key];playSound('loot');
        const art=getRandomArtifact();applyArtifact(art);
        beacons=beacons.filter(x=>x!==b);showArtifactModal(art);
        if(art.isShipPart){player.shipParts++;collectedParts.push(art.key);if(player.shipParts>=SHIP_PARTS_NEEDED)pendingLevelComplete=true;}
        if(!gameWon)spawnBeacons();
    }
    updateUI();
}
function getRandomArtifact(){
    const r=Math.random();
    const un=SHIP_PART_KEYS.filter(p=>!collectedParts.includes(p));
    const hard=level>=5||difficulty==='hard', easy=difficulty==='easy';
    let pShip=un.length?0.15:0, pCrystal=easy?0.30:(hard?0.15:0.20);
    let pFood=hard?0.18:0.10, pOxy=hard?0.18:0.10, pShield=hard?0.12:0.07;
    let pBoots=0.05,pDrill=0.10,pScan=0.05,c=0;
    const ranges=[
        {max:c+=pShip,make:()=>({key:un[Math.floor(Math.random()*un.length)],isShipPart:true})},
        {max:c+=pCrystal,make:()=>{const t=Math.random();return t<0.33?{key:'xenonite',isCrystal:true,oxy:10,en:0}:t<0.66?{key:'plasma_ore',isCrystal:true,oxy:0,en:15}:{key:'quantum_quartz',isCrystal:true,oxy:5,en:5};}},
        {max:c+=pFood,make:()=>Math.random()<0.6?{key:'snack',isFood:true,amount:30}:{key:'fruit',isFoodFull:true}},
        {max:c+=pOxy,make:()=>Math.random()<0.6?{key:'battery',isOxygen:true,amount:20}:{key:'small_oxy',isOxygen:true,amount:10}},
        {max:c+=pShield,make:()=>({key:'shield',isShield:true})},
        {max:c+=pBoots,make:()=>({key:'boots',isBoots:true})},
        {max:c+=pDrill,make:()=>({key:'drill',isTool:true})},
        {max:c+=pScan,make:()=>({key:'scanner',isScanner:true})},
        {max:1.0,make:()=>({key:'small_oxy',isOxygen:true,amount:10})}
    ];
    for(const rg of ranges)if(r<rg.max)return rg.make();
    return {key:'small_oxy',isOxygen:true,amount:10};
}
function applyArtifact(a){
    if(a.isCrystal){totalCrystals++;player.oxy=Math.min(MAX_OXY,player.oxy+(a.oxy||0));player.en=Math.min(MAX_EN,player.en+(a.en||0));return;}
    if(a.isShipPart)return;
    if(a.isTool){player.tool=TOOLS.DRILL;drillUses=DRILL_MAX_USES;showToast(`🔩 Бур активен! Хватит на ${DRILL_MAX_USES} раскопок.`,'success');}
    else if(a.isFood){const b=player.en;player.en=Math.min(MAX_EN,player.en+a.amount);const g=player.en-b;showToast(g>0?`🍫 +${g} силы (${player.en}/${MAX_EN})`:'🍫 Сила уже полная!','success');}
    else if(a.isFoodFull){player.en=MAX_EN;showToast('🍱 Сила восстановлена полностью!','success');}
    else if(a.isOxygen){const b=player.oxy;player.oxy=Math.min(MAX_OXY,player.oxy+a.amount);const g=player.oxy-b;showToast(g>0?`💨 +${g} O₂ (${player.oxy}/${MAX_OXY})`:'💨 Кислород уже полный!','success');}
    else if(a.isShield){player.shield=true;shieldTurns=BONUS_DURATION;showToast(`🛡️ Щит активен на ${BONUS_DURATION} ходов!`,'success');}
    else if(a.isBoots){player.boots=true;bootsTurns=BONUS_DURATION;showToast(`👢 Ботинки активны на ${BONUS_DURATION} ходов!`,'success');}
    else if(a.isScanner)updateFog(true);
}
function showArtifactModal(a){
    const info=ARTIFACT_DESCRIPTIONS[a.key];if(!info)return;
    const el=document.getElementById('modal-icon-img');
    if(iconsImg&&ICON_COORDS[a.key]){
        const [row,col]=ICON_COORDS[a.key];const cw=96,ch=96;
        el.style.backgroundImage=`url('${ICONS_SHEET}')`;
        el.style.backgroundSize=`${cw*ICONS_COLS}px ${ch*ICONS_ROWS}px`;
        el.style.backgroundPosition=`-${col*cw}px -${row*ch}px`;
        el.style.display='block';
    }else el.style.display='none';
    document.getElementById('modal-title').textContent=info.title;
    document.getElementById('modal-desc').textContent=info.desc;
    artifactModal.style.display='flex';
}
function closeArtifactModal(){artifactModal.style.display='none';if(pendingLevelComplete){pendingLevelComplete=false;triggerWin();}}
function showToast(text,type){const t=document.getElementById('toast');t.textContent=text;t.className='toast show '+type;setTimeout(()=>t.className='toast',2500);}
function tickBonusTurns(){
    if(shieldTurns>0){shieldTurns--;if(shieldTurns===0){player.shield=false;showToast('🛡️ Щит разрядился','error');}}
    if(bootsTurns>0){bootsTurns--;if(bootsTurns===0){player.boots=false;showToast('👢 Ботинки изношены','error');}}
}
function endTurn(){
    if(gameOver||gameWon||playerAnim.active)return;
    initAudio();
    player.oxy=Math.min(MAX_OXY,player.oxy+REC_OXY);player.en=Math.min(MAX_EN,player.en+REC_EN);
    let lost=0;beacons.forEach(b=>{b.timer--;if(b.timer<=0)lost++;});
    beacons=beacons.filter(b=>b.timer>0);
    if(lost>0)showToast(`⚠️ ${lost} маячков исчезли!`,"error");
    spawnBeacons();tickBonusTurns();clearAttackReport();moveEnemies();
    if(player.oxy<=0||player.en<=0)triggerLose();
    if(!gameOver&&!gameWon){if(!attackReport||!attackReport.hits.length)showToast("Ход завершен.","success");updateUI();}
}
function triggerLose(){gameOver=true;playSound('lose');showEndScreen(false);}
function triggerWin(){gameWon=true;playSound('win');showEndScreen(true);}
function showEndScreen(win){
    restartOverlay.classList.add('show');
    if(win){
        endTitle.innerText="МИССИЯ ЗАВЕРШЕНА";endTitle.style.color="#00ff88";
        endSubtitle.innerText="Все запчасти для ремонта найдены!";
        endSubtitle2.innerText="Корабль готов к взлёту!";
        endStats.innerText=`Уровень ${level} пройден | Кристаллов: ${totalCrystals}`;
        restartBtn.innerText="🚀 ВЗЛЁТ";
    }else{
        endTitle.innerText="ВАС ОКРУЖИЛИ";endTitle.style.color="#ff4444";
        endSubtitle.innerText="Инопланетяне победили...";endSubtitle2.innerText="";
        endStats.innerText=`Достигнут уровень ${level} | Кристаллов: ${totalCrystals}`;
        restartBtn.innerText="ПОПРОБОВАТЬ ЕЩЁ РАЗ";
    }
}
function playLaunchAnimation(){
    const sc=document.getElementById('launch-stars');sc.innerHTML='';
    for(let i=0;i<80;i++){const s=document.createElement('div');s.className='star';s.style.left=Math.random()*100+'%';s.style.top=Math.random()*100+'%';s.style.animationDelay=(Math.random()*2)+'s';s.style.width=s.style.height=(Math.random()*2+1)+'px';sc.appendChild(s);}
    launchOverlay.classList.add('active');playSound('launch');
    setTimeout(()=>{launchOverlay.classList.remove('active');nextLevel();},4000);
}
function nextLevel(){
    level++;gameOver=false;gameWon=false;
    player.q=12;player.r=12;player.oxy=MAX_OXY;player.en=MAX_EN;player.shipParts=0;collectedParts=[];
    const d=Math.floor((level-1)/5);
    player.oxy=Math.max(20,MAX_OXY-d*5);player.en=Math.max(50,MAX_EN-d*10);
    generateMap();digProg={};beacons=[];enemies=[];enemyAnims={};
    spawnBeacons();spawnEnemies();updateFog();
    const s=h2p(player.q,player.r);
    cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
    restartOverlay.classList.remove('show');
    showToast(`Уровень ${level}!`,"success");updateUI();saveGame();
}
function moveEnemies(){
    enemies.forEach(e=>{
        const d=dist(e.q,e.r,player.q,player.r);
        if(e.type==='crawler'){
            const steps=(d<=5)?2:1;
            for(let i=0;i<steps;i++){
                if(dist(e.q,e.r,player.q,player.r)>1){
                    let best=null,minD=999;
                    neighbors(e.q,e.r).forEach(n=>{if(map[n.q][n.r].pass){const dd=dist(n.q,n.r,player.q,player.r);if(dd<minD){minD=dd;best=n;}}});
                    if(best){startEnemyAnim(e,best.q,best.r);e.q=best.q;e.r=best.r;}
                }
            }
            if(dist(e.q,e.r,player.q,player.r)<=1)attackPlayer(e,10,5);
        }else if(e.type==='sentinel'){if(d<=1.5)attackPlayer(e,15,10);}
    });
}
function startEnemyAnim(e,tq,tr){
    const a=enemyAnims[e.id];if(!a)return;
    const tp=h2p(tq,tr);
    if(a.prog>=1&&a.queue.length===0){a.tx=tp.x;a.ty=tp.y;a.prog=0;}else a.queue.push({x:tp.x,y:tp.y});
}
function attackPlayer(enemy,de,do_){
    playSound('attack');setTimeout(()=>playSound('damage'),100);
    let fe=de,fo=do_;const shielded=player.shield;
    if(shielded){fe=Math.floor(de/2);fo=Math.floor(do_/2);}
    player.en=Math.max(0,player.en-fe);player.oxy=Math.max(0,player.oxy-fo);
    if(!attackReport)attackReport={hits:[],shielded:false,digBroken:false};
    attackReport.hits.push({name:ENEMY_NAMES[enemy.type]||'Враг',en:fe,oxy:fo});
    if(shielded)attackReport.shielded=true;
    const k=player.q+","+player.r;
    if(digProg[k]){digProg[k]=Math.max(0,digProg[k]-1);attackReport.digBroken=true;}
    updateUI();
}
function saveGame(){
    const data={level,totalCrystals,shield:player.shield,shieldTurns,boots:player.boots,bootsTurns,drillUses,tool:player.tool===TOOLS.DRILL?'DRILL':'SHOVEL',difficulty,timestamp:Date.now()};
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));showToast('💾 Прогресс сохранён!','success');}catch(e){showToast('❌ Ошибка сохранения','error');}
}
function loadGame(){
    try{
        const raw=localStorage.getItem(SAVE_KEY);
        if(!raw){showToast('📂 Сохранение не найдено','error');return false;}
        const d=JSON.parse(raw);
        level=d.level||1;totalCrystals=d.totalCrystals||0;
        player.shield=!!d.shield;shieldTurns=d.shieldTurns||(player.shield?BONUS_DURATION:0);
        player.boots=!!d.boots;bootsTurns=d.bootsTurns||(player.boots?BONUS_DURATION:0);
        drillUses=d.drillUses||0;
        player.tool=(d.tool==='DRILL'&&drillUses>0)?TOOLS.DRILL:TOOLS.SHOVEL;
        difficulty=d.difficulty||'normal';
        showToast(`📂 Загружен уровень ${level}, 💎${totalCrystals}`,'success');
        return true;
    }catch(e){showToast('❌ Ошибка загрузки','error');return false;}
}

function drawHexTile(q,r,tile,hl=false){
    const p=h2p(q,r);const x=p.x*cam.zoom+cam.x,y=p.y*cam.zoom+cam.y;const sz=HEX_SIZE*cam.zoom;
    const cache=tileCache[tile.key];
    if(cache){
        const scale=sz/cache.base;const dw=cache.w*scale,dh=cache.h*scale;
        ctx.drawImage(cache.canvas,x-dw/2,y-dh/2,dw,dh);
    }else{
        ctx.save();hexPath(x,y,sz);ctx.fillStyle='#3a4a5a';ctx.fill();ctx.restore();
    }
    if(hl){
        ctx.save();hexPath(x,y,sz);
        const pulse=0.30+Math.sin(Date.now()/300)*0.12;
        ctx.fillStyle=`rgba(0,212,255,${pulse})`;ctx.fill();
        ctx.strokeStyle='rgba(0,212,255,0.9)';ctx.lineWidth=3*cam.zoom;
        ctx.shadowColor='#00d4ff';ctx.shadowBlur=10*cam.zoom;ctx.stroke();ctx.shadowBlur=0;
        ctx.restore();
    }
}
function drawSelectionPath(){
    if(!hoveredCell||!selectionMode)return;
    const md=reachableCells.get(`${hoveredCell.q},${hoveredCell.r}`);if(!md)return;
    ctx.save();ctx.strokeStyle='rgba(255,255,255,0.8)';ctx.lineWidth=3*cam.zoom;
    ctx.setLineDash([8*cam.zoom,6*cam.zoom]);ctx.lineCap='round';
    ctx.beginPath();const sp=h2p(player.q,player.r);
    ctx.moveTo(sp.x*cam.zoom+cam.x,sp.y*cam.zoom+cam.y);
    for(const s of md.path){const p=h2p(s.q,s.r);ctx.lineTo(p.x*cam.zoom+cam.x,p.y*cam.zoom+cam.y);}
    ctx.stroke();ctx.restore();
}
function getPlayerPos(){
    if(playerAnim.active&&playerAnim.path.length>0){
        const i=playerAnim.currentStepIndex;
        const pq=i===0?player.q:playerAnim.path[i-1].q;
        const pr=i===0?player.r:playerAnim.path[i-1].r;
        const nx=playerAnim.path[i];
        const p1=h2p(pq,pr),p2=h2p(nx.q,nx.r);
        return {x:(p1.x+(p2.x-p1.x)*playerAnim.progress)*cam.zoom+cam.x,y:(p1.y+(p2.y-p1.y)*playerAnim.progress)*cam.zoom+cam.y};
    }
    const p=h2p(player.q,player.r);return {x:p.x*cam.zoom+cam.x,y:p.y*cam.zoom+cam.y};
}
// Спрайт целиком: срезаем только 2px служебной рамки ячейки, без clip
function drawIcon(key,x,y,size){
    if(!iconsImg||!ICON_COORDS[key])return false;
    const [row,col]=ICON_COORDS[key];
    const pad=2;
    const sx=col*ICON_CELL_W+pad, sy=row*ICON_CELL_H+pad;
    const sw=ICON_CELL_W-pad*2, sh=ICON_CELL_H-pad*2;
    ctx.drawImage(iconsImg, sx, sy, sw, sh, x-size/2, y-size/2, size, size);
    return true;
}
// Только плавное парение вверх-вниз
function drawPlayer(){
    const pos=getPlayerPos();const x=pos.x,y=pos.y;const s=HEX_SIZE*cam.zoom;
    const bob=Math.sin(Date.now()/650)*s*0.06;
    ctx.fillStyle='rgba(0,0,0,0.4)';
    ctx.beginPath();ctx.ellipse(x,y+s*0.55,s*0.35,s*0.12,0,0,Math.PI*2);ctx.fill();
    if(player.shield){
        ctx.strokeStyle='rgba(0,212,255,0.7)';ctx.lineWidth=3;
        ctx.shadowColor='#00d4ff';ctx.shadowBlur=10;
        ctx.beginPath();ctx.arc(x,y+bob-s*0.1,s*0.7,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
    }
    drawIcon(player.facing==='right'?'astronaut_right':'astronaut_left',x,y+bob-s*0.1,s*1.3);
}
function drawBeacon(b){
    const p=h2p(b.q,b.r);const x=p.x*cam.zoom+cam.x,y=p.y*cam.zoom+cam.y;const s=HEX_SIZE*cam.zoom;
    const pulse=1+Math.sin(Date.now()/300)*0.12;
    ctx.save();ctx.translate(x,y);ctx.scale(pulse,pulse);
    ctx.fillStyle='rgba(0,0,0,0.5)';ctx.beginPath();ctx.ellipse(0,s*0.55,s*0.5,s*0.15,0,0,Math.PI*2);ctx.fill();
    ctx.shadowColor='#00d4ff';ctx.shadowBlur=20;
    hexPath(0,0,s);
    const grad=ctx.createRadialGradient(0,-s*0.2,0,0,0,s);
    grad.addColorStop(0,'#aaf0ff');grad.addColorStop(0.5,'#00d4ff');grad.addColorStop(1,'#005577');
    ctx.fillStyle=grad;ctx.fill();
    ctx.strokeStyle='#ffffff';ctx.lineWidth=2.5;ctx.stroke();
    ctx.shadowBlur=0;
    ctx.fillStyle='rgba(255,255,255,0.3)';ctx.beginPath();ctx.arc(0,-s*0.15,s*0.25,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffffff';ctx.font=`bold ${Math.floor(15*cam.zoom)}px Arial`;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='rgba(0,0,0,0.9)';ctx.shadowBlur=4;
    ctx.fillText(b.timer,0,2);ctx.shadowBlur=0;
    ctx.restore();
}
function drawEnemy(e){
    if(!seen[e.q][e.r])return;
    let anim=enemyAnims[e.id];
    if(!anim){const p=h2p(e.q,e.r);anim={x:p.x,y:p.y,tx:p.x,ty:p.y,prog:1,queue:[]};enemyAnims[e.id]=anim;}
    const cx=anim.x+(anim.tx-anim.x)*anim.prog,cy=anim.y+(anim.ty-anim.y)*anim.prog;
    const x=cx*cam.zoom+cam.x,y=cy*cam.zoom+cam.y;const s=HEX_SIZE*cam.zoom;
    const bob=Math.sin(Date.now()/700+e.id*1.3)*s*0.05;
    ctx.fillStyle='rgba(0,0,0,0.5)';
    ctx.beginPath();ctx.ellipse(x,y+s*0.55,s*0.4,s*0.12,0,0,Math.PI*2);ctx.fill();
    drawIcon(e.type==='crawler'?'crawler':'sentinel',x,y+bob-s*0.1,s*1.3);
}
function render(){
    ctx.fillStyle='#0a0e1a';ctx.fillRect(0,0,cvs.width,cvs.height);
    for(let r=0;r<MAP_H;r++)for(let q=0;q<MAP_W;q++){
        if(seen[q][r]){
            const hl=selectionMode&&reachableCells.has(`${q},${r}`);
            const hv=hoveredCell&&hoveredCell.q===q&&hoveredCell.r===r;
            drawHexTile(q,r,map[q][r],hl||hv);
        }
    }
    drawSelectionPath();
    beacons.forEach(drawBeacon);
    enemies.forEach(drawEnemy);
    drawPlayer();
}
function loop(ts){
    if(!lastTs)lastTs=ts;
    const dt=Math.min(64,ts-lastTs);lastTs=ts;
    if(playerAnim.active){
        playerAnim.progress+=dt/MS_PER_STEP;
        if(playerAnim.progress>=1){
            playerAnim.progress=0;playerAnim.currentStepIndex++;playSound('step');
            if(playerAnim.currentStepIndex>=playerAnim.path.length)finishMoveAnimation();
        }
    }
    for(const k in enemyAnims){
        const a=enemyAnims[k];
        if(a.prog<1){a.prog+=dt/MS_PER_HOP;if(a.prog>=1){a.x=a.tx;a.y=a.ty;if(a.queue.length){const n=a.queue.shift();a.tx=n.x;a.ty=n.y;a.prog=0;}else a.prog=1;}}
    }
    render();updateDigPopup();updateAttackPopup();
    requestAnimationFrame(loop);
}
function updateMenuDifficulty(){
    const labels={easy:'Лёгкий',normal:'Нормальный',hard:'Сложный'};
    document.getElementById('diff-label').textContent=labels[difficulty];
}
function setupInput(){
    window.addEventListener('resize',()=>{cvs.width=window.innerWidth;cvs.height=window.innerHeight-BAR_H;});
    cvs.addEventListener('wheel',e=>{
        e.preventDefault();
        const d=e.deltaY>0?-0.1:0.1;
        const nz=Math.max(0.5,Math.min(3,cam.zoom+d));
        const rect=cvs.getBoundingClientRect();
        const mx=e.clientX-rect.left,my=e.clientY-rect.top;
        cam.x=mx-(mx-cam.x)*(nz/cam.zoom);cam.y=my-(my-cam.y)*(nz/cam.zoom);cam.zoom=nz;
    },{passive:false});
    cvs.addEventListener('mousedown',e=>{initAudio();cam.drag=true;cam.lx=e.clientX;cam.ly=e.clientY;});
    cvs.addEventListener('mousemove',e=>{
        if(cam.drag){cam.x+=e.clientX-cam.lx;cam.y+=e.clientY-cam.ly;cam.lx=e.clientX;cam.ly=e.clientY;}
        if(selectionMode&&!cam.drag){const rect=cvs.getBoundingClientRect();const h=p2h(e.clientX-rect.left,e.clientY-rect.top);hoveredCell=reachableCells.has(`${h.q},${h.r}`)?h:null;}
    });
    const stop=()=>cam.drag=false;
    cvs.addEventListener('mouseup',stop);cvs.addEventListener('mouseleave',stop);
    cvs.addEventListener('click',e=>{
        if(menuOpen||artifactModal.style.display==='flex'||gameOver||gameWon||playerAnim.active)return;
        const rect=cvs.getBoundingClientRect();
        const h=p2h(e.clientX-rect.left,e.clientY-rect.top);
        if(h.q===player.q&&h.r===player.r){toggleSelectionMode();return;}
        if(selectionMode){
            if(reachableCells.has(`${h.q},${h.r}`))tryMoveToCell(h.q,h.r);
            else{selectionMode=false;reachableCells.clear();hoveredCell=null;}
        }
    });
    document.getElementById('endTurnBtn').onclick=endTurn;
    document.getElementById('dig-popup-btn').onclick=dig;
    document.getElementById('modal-close-btn').onclick=closeArtifactModal;
    artifactModal.addEventListener('click',e=>{if(e.target===artifactModal)closeArtifactModal();});
    soundBtn.onclick=()=>{soundOn=!soundOn;soundBtn.textContent=soundOn?'🔊':'🔇';soundBtn.classList.toggle('muted',!soundOn);if(soundOn)initAudio();};
    document.getElementById('start-btn').onclick=()=>{document.getElementById('welcome').classList.add('hidden');initAudio();};
    const menuOverlay=document.getElementById('menu-overlay');
    document.getElementById('menuBtn').onclick=()=>{menuOpen=true;menuOverlay.classList.add('active');updateMenuDifficulty();};
    document.getElementById('menu-close').onclick=()=>{menuOpen=false;menuOverlay.classList.remove('active');};
    menuOverlay.addEventListener('click',e=>{if(e.target===menuOverlay){menuOpen=false;menuOverlay.classList.remove('active');}});
    document.getElementById('menu-save').onclick=()=>{saveGame();menuOverlay.classList.remove('active');menuOpen=false;};
    document.getElementById('menu-load').onclick=()=>{
        if(loadGame()){
            generateMap();digProg={};beacons=[];enemies=[];enemyAnims={};
            spawnBeacons();spawnEnemies();updateFog();
            const s=h2p(player.q,player.r);cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
            updateUI();
        }
        menuOverlay.classList.remove('active');menuOpen=false;
    };
    document.getElementById('menu-difficulty').onclick=()=>{
        const diffs=['easy','normal','hard'];
        difficulty=diffs[(diffs.indexOf(difficulty)+1)%3];
        updateMenuDifficulty();
        const labels={easy:'Лёгкий',normal:'Нормальный',hard:'Сложный'};
        showToast(`Сложность: ${labels[difficulty]}`,'success');
    };
    restartBtn.onclick=()=>{if(gameWon){restartOverlay.classList.remove('show');playLaunchAnimation();}else location.reload();};
}
function setIconBg(elementId,iconKey,targetW,targetH){
    const el=document.getElementById(elementId);
    if(!el||!iconsImg||!ICON_COORDS[iconKey])return;
    const [row,col]=ICON_COORDS[iconKey];
    el.style.backgroundImage=`url('${ICONS_SHEET}')`;
    el.style.backgroundRepeat='no-repeat';
    el.style.backgroundSize=`${targetW*ICONS_COLS}px ${targetH*ICONS_ROWS}px`;
    el.style.backgroundPosition=`-${col*targetW}px -${row*targetH}px`;
}
function updateUI(){
    document.getElementById('oxy-bar').style.width=(player.oxy/MAX_OXY*100)+'%';
    document.getElementById('oxy-text').textContent=player.oxy+'/'+MAX_OXY;
    document.getElementById('en-bar').style.width=(player.en/MAX_EN*100)+'%';
    document.getElementById('en-text').textContent=player.en+'/'+MAX_EN;
    document.getElementById('ship-parts').textContent=player.shipParts+' / '+SHIP_PARTS_NEEDED;
    document.getElementById('crystals').textContent=totalCrystals;
    document.getElementById('level-display').textContent='Уровень '+level;
    let cnt=0;for(let q=0;q<MAP_W;q++)for(let r=0;r<MAP_H;r++)if(seen[q][r])cnt++;
    document.getElementById('explored').textContent=Math.round(cnt/(MAP_W*MAP_H)*100)+'%';
    setIconBg('ui-shield','shield',40,40);
    setIconBg('ui-drill','drill',40,40);
    setIconBg('ui-boots','boots',40,40);
    document.getElementById('shield-bar').style.width=(shieldTurns/BONUS_DURATION*100)+'%';
    document.getElementById('drill-bar').style.width=(drillUses/DRILL_MAX_USES*100)+'%';
    document.getElementById('boots-bar').style.width=(bootsTurns/BONUS_DURATION*100)+'%';
    const si=document.getElementById('shield-icon'),di=document.getElementById('drill-icon'),bi=document.getElementById('boots-icon');
    si.className='tool-icon '+(player.shield&&shieldTurns>0?'active':'inactive');
    di.className='tool-icon '+(player.tool===TOOLS.DRILL&&drillUses>0?'active':'inactive');
    bi.className='tool-icon '+(player.boots&&bootsTurns>0?'active':'inactive');
    si.title=player.shield?`Щит: ${shieldTurns} ходов`:'Энергетический щит (не активен)';
    di.title=player.tool===TOOLS.DRILL?`Бур: ${drillUses} раскопок`:'Плазменный бур (не активен)';
    bi.title=player.boots?`Ботинки: ${bootsTurns} ходов`:'Грави-ботинки (не активны)';
    const passN=neighbors(player.q,player.r).filter(n=>map[n.q][n.r].pass);
    const enOk=passN.some(n=>player.en>=COST_EN*stepMult(n));
    const oxyOk=passN.some(n=>player.oxy>=COST_OXY*stepMult(n));
    const attention=passN.length>0&&(!enOk||!oxyOk);
    document.getElementById('endTurnBtn').classList.toggle('attention',attention);
    const hint=document.getElementById('end-turn-hint');
    if(attention){
        let txt;
        if(!enOk&&!oxyOk)txt='⚠️ Нет сил и кислорода';
        else if(!enOk)txt='⚠️ Недостаточно сил';
        else txt='⚠️ Недостаточно кислорода';
        hint.textContent=txt;hint.classList.add('show');
    }else hint.classList.remove('show');
}
function resize(){cvs.width=window.innerWidth;cvs.height=window.innerHeight-BAR_H;}
window.onload=init;