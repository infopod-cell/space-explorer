console.log("Игра v57.1 (fit-to-screen layout only) загружается...");

const CELL=250, COLS=6, ROWS=5;
const G_W=.96, G_H=.664, G_X=.5, G_Y=.45;
const TW=96, TH=TW*G_H/G_W, TAU=Math.PI*2;
const MAP_W=25, MAP_H=25;
const SHIP_PARTS_NEEDED=5, MAX_SELECTION_RADIUS=10;
const MAX_HP=100, MAX_OXY=50, MAX_EN=100;
const COST_EN=5, DIG_EN=5, REC_OXY=10, REC_EN=25, HP_REGEN=5;
const O2_PER_TURN=2, SUFFOCATE_DMG=10;
const MS_PER_STEP=150, MS_PER_HOP=280;
const BONUS_DURATION=10, DRILL_MAX_USES=10;
const SAVE_KEY='spaceExplorer_save_v8';

const ICONS_SHEET='icons.png', ICONS_COLS=7, ICONS_ROWS=4;
let ICON_CELL_W=0, ICON_CELL_H=0;
const ISO_SHEET='terrain_iso.png';
let sheetImg=null;

const PASS_ROW=[1,1,1,2,0,0];
const TILES={};
for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    const v=PASS_ROW[c];
    TILES['T'+r+c]={pass:v>0,costMult:v===2?2:1,key:'T'+r+c,rc:[r,c]};
}

const ICON_COORDS={
    drill:[0,0], battery:[0,1], snack:[0,2], fruit:[0,3], oxygen:[0,4], small_oxy:[0,5],
    shield:[1,0], boots:[1,1], scanner:[1,2], xenonite:[1,3], plasma_ore:[1,4], quantum_quartz:[1,5],
    engine:[2,0], fuel_tank:[2,1], nav_computer:[2,2], hull:[2,3], antenna:[2,4], drone:[2,5],
    suit1:[3,0], suit2:[3,1], suit3:[3,2], crawler:[3,3], sentinel:[3,4], medkit:[3,5],
    weapon_blaster:[0,6], weapon_solaris:[1,6], weapon_morozko:[2,6], weapon_seraphim:[3,6]
};

const BIOMES=[
    {name:"Пустыня Засухи",row:0,weights:[.24,.22,.20,.16,.09,.09]},
    {name:"Ледяной Мир",row:1,weights:[.24,.22,.20,.16,.09,.09]},
    {name:"Вулканическая Планета",row:2,weights:[.24,.22,.20,.16,.09,.09]},
    {name:"Токсичная Планета",row:3,weights:[.24,.22,.20,.16,.09,.09]},
    {name:"Землеподобная Планета",row:4,weights:[.24,.22,.20,.16,.09,.09]}
];

const TOOLS={SHOVEL:{name:'Лопата',spd:1},DRILL:{name:'Бур',spd:3}};
const ENEMY_NAMES={crawler:'Ползучий инопланетный гад',sentinel:'Страж'};

const WEAPONS={
    blaster:{name:'Бластер «Надежда-Мк1»',name1:'Бластер',name2:'«Надежда-Мк1»',
        desc1:'Прожигает хитин. Не действует на стражей.',desc2:'Враг атакует с меньшей силой.',
        damage:35,reload:2,range:1,aoe:false,effect:'weak',price:50,color:'#ffaa00',
        cat:'plasma',type:'Плазменное',special:'Ослабляет врага',icon:'weapon_blaster'},
    solaris:{name:'Лазерная винтовка «Солярис»',name1:'Лазерная винтовка',name2:'«Солярис»',
        desc1:'Прицельно убивает выделенного врага.',desc2:'Один выстрел — один труп.',
        damage:100,reload:5,range:3,aoe:false,effect:'kill',price:200,color:'#00ff00',
        cat:'laser',type:'Лазерное',special:'Мгновенное убийство',icon:'weapon_solaris'},
    morozko:{name:'Крио-пушка «Морозко»',name1:'Крио-пушка',name2:'«Морозко»',
        desc1:'Замораживает всех врагов в радиусе.',desc2:'Они не двигаются и не атакуют 3 хода.',
        damage:20,reload:3,range:4,aoe:true,effect:'freeze',price:300,color:'#00d4ff',
        cat:'cryo',type:'Криогенное',special:'Заморозка 3 хода',icon:'weapon_morozko'},
    seraphim:{name:'Волновой излучатель «Серафим»',name1:'Волновой излучатель',name2:'«Серафим»',
        desc1:'Оглушает врагов. Все кроме стражей',desc2:'отлетают на 2 клетки. Напугай и беги.',
        damage:10,reload:4,range:5,aoe:true,effect:'stun',price:250,color:'#aa00ff',
        cat:'electro',type:'Электромагнитное',special:'Отталкивание 2 клетки',icon:'weapon_seraphim'}
};

const CONSUMABLES={
    medkit:{name1:'Аптечка',name2:'полевой набор',type:'Расходник',
        desc1:'Восстанавливает 50 здоровья.',desc2:'Применяется в любой момент.',
        price:40,color:'#ff5a5a',icon:'medkit',stat:'+50 HP'},
    bar:{name1:'Батончик',name2:'энергетический',type:'Расходник',
        desc1:'Восстанавливает 50 энергии.',desc2:'Мгновенный заряд для побега.',
        price:20,color:'#ffaa00',icon:'snack',stat:'+50 EN'}
};

const SUITS=[
    {id:1,name1:'Скафандр',name2:'«Легат КСИ-1»',type:'Скафандр',armor:0,price:0,level:1,
        desc1:'Стандартный скафандр исследователя.',desc2:'Выдан при старте миссии.',color:'#ffcc00',icon:'suit1'},
    {id:2,name1:'Скафандр',name2:'«Архангел Мк-2»',type:'Скафандр',armor:25,price:400,level:5,
        desc1:'Усиленная броня: −25% урона здоровью.',desc2:'Доступен с 5 уровня.',color:'#00d4ff',icon:'suit2'},
    {id:3,name1:'Скафандр',name2:'«Голиаф УБС-3»',type:'Скафандр',armor:40,price:500,level:10,
        desc1:'Тяжёлая броня: −40% урона здоровью.',desc2:'Доступен с 10 уровня.',color:'#ff8c00',icon:'suit3'}
];

const STAT_SVG={
    dmg:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 2l2 6 6-2-4 5 4 5-6-2-2 6-2-6-6 2 4-5-4-5 6 2z"/></svg>',
    reload:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg>',
    range:'<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" d="M12 1v6M12 17v6M1 12h6M17 12h6"/></svg>',
    shield:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/></svg>',
    heal:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>',
    lock:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M6 10V8a6 6 0 0 1 12 0v2h1v11H5V10zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>',
    gem:'<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M6 3h12l4 6-10 12L2 9z"/><path fill="rgba(255,255,255,.35)" d="M6 3h12l-3 6H9z"/></svg>'
};
const EFFECT_SVG={
    plasma:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 3-6 .5 2 2 2 2-4z"/></svg>',
    laser:'<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="4" fill="currentColor"/><g stroke="currentColor" stroke-width="2"><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4 4l3 3M17 17l3 3M20 4l-3 3M7 17l-3 3"/></g></svg>',
    cryo:'<svg viewBox="0 0 24 24" width="16" height="16"><g stroke="currentColor" stroke-width="2"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/></g></svg>',
    electro:'<svg viewBox="0 0 24 24" width="16" height="16"><path fill="none" stroke="currentColor" stroke-width="2" d="M2 12c3-6 5 6 8 0s5 6 8 0"/></svg>'
};
function plural(n,one,few,many){const a=n%10,b=n%100;if(a===1&&b!==11)return one;if(a>=2&&a<=4&&(b<12||b>14))return few;return many;}
const cellsWord=n=>plural(n,'клетка','клетки','клеток');
const turnsWord=n=>plural(n,'ход','хода','ходов');

const ARTIFACT_DESCRIPTIONS={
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
const PART_NAMES={engine:'Двигатель',fuel_tank:'Топливный бак',nav_computer:'Навигационный компьютер',hull:'Защитный корпус',antenna:'Антенна связи'};
const SHIP_PART_KEYS=['engine','fuel_tank','nav_computer','hull','antenna'];

let player={q:12,r:12,hp:MAX_HP,oxy:MAX_OXY,en:MAX_EN,tool:TOOLS.SHOVEL,shipParts:0,
    shield:false,boots:false,facing:'left',weapons:{},weaponCooldowns:{},
    cons:{medkit:0,bar:0},suits:{1:true},suit:1};
let playerAnim={active:false,path:[],progress:0,currentStepIndex:0};
let enemyAnims={}, enemyIdCounter=0;
let cam={x:0,y:0,zoom:1,drag:false,lx:0,ly:0,shake:0};
let map=[],seen=[],beacons=[],enemies=[],digProg={};
let connectedSet=new Set();
let gameOver=false,gameWon=false,level=1,totalCrystals=0,pendingLevelComplete=false,loseCause='hp';
let selectionMode=false,reachableCells=new Map(),hoveredCell=null;
let audioCtx=null,soundOn=true,iconsImg=null;
let collectedParts=[],tileCache={},lastTs=0,attackReport=null,currentBiome=null;
let shieldTurns=0,drillUses=0,bootsTurns=0,difficulty='normal',menuOpen=false;
let particles=[],shotAnimations=[],floatTexts=[],hurtT=0;
let devOpen=false,activeWeapon=null,lastBiomeIndex=-1;
let shopFilter=null,shopCart=new Map(),shopFromEnd=false,shopWelcomeShown=true;
let tutorialPage=0;
const fx={};

const cvs=document.getElementById('gameCanvas'), ctx=cvs.getContext('2d');
const restartOverlay=document.getElementById('restart-overlay');
const endTitle=document.getElementById('end-game-title'), endSubtitle=document.getElementById('end-game-subtitle');
const endSubtitle2=document.getElementById('end-game-subtitle-2'), endStats=document.getElementById('end-game-stats');
const restartBtn=document.getElementById('restart-btn'), shopBtn=document.getElementById('shop-btn');
const artifactModal=document.getElementById('artifact-modal'), digPopup=document.getElementById('dig-popup');
const attackPopup=document.getElementById('attack-popup'), attackText=document.getElementById('attack-text');
const soundBtn=document.getElementById('sound-btn'), launchOverlay=document.getElementById('launch-overlay');
const devOverlay=document.getElementById('dev-overlay'), shopOverlay=document.getElementById('shop-overlay');
const tutorialOverlay=document.getElementById('tutorial-overlay');
const newGameOverlay=document.getElementById('new-game-overlay');

function loadImage(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error(src));i.src=src;});}
function mulberry(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));return '#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');}
function hexA(hex,a){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`;}
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function armorPct(){return SUITS[player.suit-1].armor;}
function applyStartingResources(){
    if(difficulty==='hard'){
        const d=Math.floor((level-1)/5);
        player.oxy=Math.max(20,MAX_OXY-d*5);
        player.en=Math.max(50,MAX_EN-d*10);
    }else{
        player.oxy=MAX_OXY;player.en=MAX_EN;
    }
}

async function loadAssets(){
    try{ sheetImg=await loadImage(ISO_SHEET); }catch(e){ sheetImg=null; }
    try{ iconsImg=await loadImage(ICONS_SHEET); }catch(e){ iconsImg=null; }
    if(iconsImg){ ICON_CELL_W=iconsImg.width/ICONS_COLS; ICON_CELL_H=iconsImg.height/ICONS_ROWS; }
    buildTileCache(); buildFx();
}
function buildTileCache(){
    for(const key in TILES){
        const [r,c]=TILES[key].rc;
        const cv=mkCanvas(CELL,CELL), g=cv.getContext('2d');
        if(sheetImg)g.drawImage(sheetImg,c*CELL,r*CELL,CELL,CELL,0,0,CELL,CELL);
        else paintIso(g,CELL,r,c);
        tileCache[key]={canvas:cv};
    }
}
function buildFx(){
    fx.dot=mkCanvas(64,64);
    let g=fx.dot.getContext('2d'), gr=g.createRadialGradient(32,32,1,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(190,245,255,0.9)');gr.addColorStop(.6,'rgba(110,225,255,0.35)');gr.addColorStop(1,'rgba(110,225,255,0)');
    g.fillStyle=gr;g.fillRect(0,0,64,64);
    fx.ring=mkCanvas(512,512); g=fx.ring.getContext('2d');
    gr=g.createRadialGradient(256,256,40,256,256,200);
    gr.addColorStop(0,'rgba(60,180,255,0.04)');gr.addColorStop(.8,'rgba(90,210,255,0.07)');gr.addColorStop(1,'rgba(140,235,255,0.14)');
    g.fillStyle=gr;g.beginPath();g.arc(256,256,200,0,TAU);g.fill();
    g.shadowColor='rgba(110,225,255,0.9)';g.shadowBlur=44;g.strokeStyle='rgba(150,235,255,0.95)';g.lineWidth=13;
    g.beginPath();g.arc(256,256,200,0,TAU);g.stroke();g.shadowBlur=0;
    g.strokeStyle='rgba(190,245,255,0.6)';g.lineWidth=5;g.beginPath();g.arc(256,256,214,0,TAU);g.stroke();
    fx.halo=mkCanvas(256,256); g=fx.halo.getContext('2d');
    gr=g.createRadialGradient(128,128,4,128,128,128);
    gr.addColorStop(0,'rgba(126,243,255,0.35)');gr.addColorStop(1,'rgba(126,243,255,0)');
    g.fillStyle=gr;g.fillRect(0,0,256,256);
    fx.beaconGlow=mkCanvas(128,128); g=fx.beaconGlow.getContext('2d');
    gr=g.createRadialGradient(64,64,4,64,64,64);
    gr.addColorStop(0,'rgba(255,47,142,0.55)');gr.addColorStop(.6,'rgba(255,47,142,0.22)');gr.addColorStop(1,'rgba(255,47,142,0)');
    g.fillStyle=gr;g.fillRect(0,0,128,128);
    fx.suits=[makeSuitGlow('suit1'),makeSuitGlow('suit2'),makeSuitGlow('suit3')];
}
function drawIconTo(g,key,cx,cy,size){
    if(!iconsImg||!ICON_COORDS[key])return false;
    const [row,col]=ICON_COORDS[key], pad=2;
    g.drawImage(iconsImg,col*ICON_CELL_W+pad,row*ICON_CELL_H+pad,ICON_CELL_W-pad*2,ICON_CELL_H-pad*2,cx-size/2,cy-size/2,size,size);
    return true;
}
function makeSuitGlow(key){
    const cv=mkCanvas(256,256), g=cv.getContext('2d');
    g.shadowColor='rgba(126,243,255,0.9)';g.shadowBlur=48;
    if(!drawIconTo(g,key,128,128,160)){ g.fillStyle='#fbbf24';g.beginPath();g.arc(128,128,60,0,TAU);g.fill(); }
    g.shadowBlur=0; return cv;
}
function buildAtmosphere(){
    fx.neb=mkCanvas(cvs.width,cvs.height);
    let g=fx.neb.getContext('2d'), gr=g.createRadialGradient(cvs.width*.7,cvs.height*.2,50,cvs.width*.7,cvs.height*.2,cvs.width*.8);
    gr.addColorStop(0,'rgba(20,50,110,0.20)');gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.fillRect(0,0,cvs.width,cvs.height);
    fx.vig=mkCanvas(cvs.width,cvs.height); g=fx.vig.getContext('2d');
    gr=g.createRadialGradient(cvs.width/2,cvs.height/2,cvs.height*.35,cvs.width/2,cvs.height/2,cvs.height*.95);
    gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,0.45)');
    g.fillStyle=gr;g.fillRect(0,0,cvs.width,cvs.height);
}
function diamond(g,cx,cy,hw,hh){g.beginPath();g.moveTo(cx,cy-hh);g.lineTo(cx+hw,cy);g.lineTo(cx,cy+hh);g.lineTo(cx-hw,cy);g.closePath();}
function paintIso(g,S,r,c){
    const rnd=mulberry(r*131+c*17+7);
    const cx=G_X*S, cy=G_Y*S, hw=G_W*S/2, hh=G_H*S/2, depth=S*.07;
    const pal=[['#d9b36a','#c9a05a','#e0c07a','#cfa860','#b8905a','#caa25e'],['#cfe8f5','#bcdcee','#e2f2fa','#c4e0f0','#c8e4f2','#d0eaf8'],['#5a3a2a','#3a2a24','#4a3226','#44302a','#42302a','#3c2c26'],['#4a3a5a','#6a8a3a','#5a8a3a','#4a6a3a','#5a4470','#2a6a6a'],['#4a7a3a','#578a44','#3f6f33','#4f8040','#6a6a5a','#7a7a6a']][r];
    const base=pal[c];
    g.fillStyle=shade(base,-45);g.beginPath();g.moveTo(cx-hw,cy);g.lineTo(cx,cy+hh);g.lineTo(cx,cy+hh+depth);g.lineTo(cx-hw,cy+depth);g.closePath();g.fill();
    g.fillStyle=shade(base,-60);g.beginPath();g.moveTo(cx+hw,cy);g.lineTo(cx,cy+hh);g.lineTo(cx,cy+hh+depth);g.lineTo(cx+hw,cy+depth);g.closePath();g.fill();
    const grad=g.createLinearGradient(cx-hw,cy-hh,cx+hw,cy+hh);
    grad.addColorStop(0,shade(base,18));grad.addColorStop(1,shade(base,-14));
    g.fillStyle=grad;diamond(g,cx,cy,hw,hh);g.fill();
    g.save();diamond(g,cx,cy,hw,hh);g.clip();
    for(let i=0;i<60;i++){g.fillStyle=rnd()<.5?'rgba(255,255,255,'+(0.03+rnd()*.05)+')':'rgba(0,0,0,'+(0.04+rnd()*.06)+')';const s=1+rnd()*3;g.fillRect(cx-hw+rnd()*hw*2,cy-hh+rnd()*hh*2,s,s);}
    if(r===2){g.save();g.shadowColor='#ff5a00';g.shadowBlur=8;g.strokeStyle='#ff7a1a';g.lineWidth=2;for(let i=0;i<3;i++){g.beginPath();let x=cx-hw+rnd()*hw*2,y=cy-hh+rnd()*hh*2;g.moveTo(x,y);for(let k=0;k<3;k++){x+=(rnd()-.5)*40;y+=(rnd()-.5)*20;g.lineTo(x,y);}g.stroke();}g.restore();}
    if(r===3){for(let i=0;i<5;i++){const x=cx-hw*.6+rnd()*hw*1.2,y=cy-hh*.4+rnd()*hh*.8,h=10+rnd()*18,w=4+rnd()*6,hue=rnd()<.5?'#c86bff':'#7fff5f';g.save();g.shadowColor=hue;g.shadowBlur=8;const cg=g.createLinearGradient(x,y-h,x,y);cg.addColorStop(0,'#fff');cg.addColorStop(.3,hue);cg.addColorStop(1,shade(hue,-40));g.fillStyle=cg;g.beginPath();g.moveTo(x,y-h);g.lineTo(x+w,y);g.lineTo(x-w,y);g.closePath();g.fill();g.restore();}}
    if(r===4&&(c===1||c===2)){for(let i=0;i<5;i++){const x=cx-hw*.6+rnd()*hw*1.2,y=cy-hh*.4+rnd()*hh*.8;g.fillStyle='rgba(20,50,20,0.85)';g.beginPath();g.arc(x,y,5+rnd()*4,0,7);g.fill();g.beginPath();g.arc(x-4,y+2,3+rnd()*3,0,7);g.fill();g.beginPath();g.arc(x+4,y+2,3+rnd()*3,0,7);g.fill();}}
    if(r===1&&(c===4||c===5)){for(let i=0;i<5;i++){const x=cx-hw*.6+rnd()*hw*1.2,y=cy-hh*.4+rnd()*hh*.8,h=10+rnd()*20,w=4+rnd()*6;g.save();g.shadowColor='#bfe8ff';g.shadowBlur=8;const cg=g.createLinearGradient(x,y-h,x,y);cg.addColorStop(0,'#fff');cg.addColorStop(.3,'#bfe8ff');cg.addColorStop(1,'#7aa8cc');g.fillStyle=cg;g.beginPath();g.moveTo(x,y-h);g.lineTo(x+w,y);g.lineTo(x-w,y);g.closePath();g.fill();g.restore();}}
    if(PASS_ROW[c]===2){const pg=g.createRadialGradient(cx,cy,2,cx,cy,hw*.6);pg.addColorStop(0,'#bfefff');pg.addColorStop(.4,'#2f9fb8');pg.addColorStop(1,'#1a6a8a');g.fillStyle=pg;g.beginPath();g.ellipse(cx,cy,hw*.55,hh*.55,0,0,7);g.fill();}
    if(PASS_ROW[c]===0){g.fillStyle=shade(base,-25);g.beginPath();g.moveTo(cx-hw*.5,cy+hh*.2);g.lineTo(cx-hw*.1,cy-hh*.7);g.lineTo(cx+hw*.3,cy+hh*.2);g.closePath();g.fill();g.fillStyle=shade(base,10);g.beginPath();g.moveTo(cx-hw*.1,cy-hh*.7);g.lineTo(cx+hw*.3,cy+hh*.2);g.lineTo(cx+hw*.5,cy+hh*.1);g.closePath();g.fill();}
    g.restore();g.strokeStyle='rgba(0,0,0,0.35)';g.lineWidth=1.5;diamond(g,cx,cy,hw,hh);g.stroke();
}

function initAudio(){if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();}
function playSound(type){
    if(!audioCtx||!soundOn)return;const now=audioCtx.currentTime;
    const osc=(f,t,v,d)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=t;o.frequency.setValueAtTime(f,now);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.001,now+d);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+d);};
    const sweep=(f1,f2,t,v,d)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=t;o.frequency.setValueAtTime(f1,now);o.frequency.exponentialRampToValueAtTime(f2,now+d);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.001,now+d);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+d);};
    if(type==='step')osc(200,'triangle',.05,.1);
    else if(type==='attack')sweep(400,100,'sine',.1,.15);
    else if(type==='damage')osc(100,'sawtooth',.1,.3);
    else if(type==='loot'){osc(800,'sine',.1,.1);setTimeout(()=>osc(1200,'sine',.1,.2),50);}
    else if(type==='heal'){osc(520,'sine',.09,.12);setTimeout(()=>osc(780,'sine',.09,.18),90);}
    else if(type==='eat'){osc(300,'square',.06,.08);setTimeout(()=>osc(450,'square',.06,.1),70);}
    else if(type==='alarm'){osc(220,'square',.07,.18);setTimeout(()=>osc(180,'square',.07,.22),180);}
    else if(type==='win')[523.25,659.25,783.99].forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(.1,now+.1+i*.1);g.gain.exponentialRampToValueAtTime(.001,now+2);o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+2);});
    else if(type==='lose')sweep(300,50,'sawtooth',.2,1.5);
    else if(type==='select')osc(600,'sine',.08,.08);
    else if(type==='shield')sweep(300,900,'sine',.08,.5);
    else if(type==='blaster')sweep(800,200,'square',.1,.15);
    else if(type==='solaris')sweep(1200,100,'sawtooth',.15,.4);
    else if(type==='morozko')sweep(2000,500,'sine',.08,.6);
    else if(type==='seraphim')sweep(100,2000,'sawtooth',.12,.3);
    else if(type==='buy'){osc(700,'sine',.1,.1);setTimeout(()=>osc(1050,'sine',.1,.15),80);}
    else if(type==='launch')sweep(80,400,'sawtooth',.15,3);
}

function cellCenter(q,r){return {x:(q-r)*TW/2,y:(q+r)*TH/2};}
function p2c(px,py){const wx=(px-cam.x)/cam.zoom,wy=(py-cam.y)/cam.zoom,u=wx*2/TW,v=wy*2/TH;return {q:Math.round((u+v)/2),r:Math.round((v-u)/2)};}
function inMap(q,r){return q>=0&&q<MAP_W&&r>=0&&r<MAP_H;}
function dist(a,b,c,d){return Math.abs(a-c)+Math.abs(b-d);}
const DIRS4=[[1,0],[-1,0],[0,1],[0,-1]];
function neighbors(q,r){return DIRS4.map(d=>({q:q+d[0],r:r+d[1]})).filter(n=>inMap(n.q,n.r));}
function stepMult(n){const t=map[n.q][n.r];return (player.boots&&t.costMult===2)?1:(t.costMult||1);}
function spawnParticles(x,y,color,count,speed){for(let i=0;i<count;i++){const a=Math.random()*TAU,v=speed*(.4+Math.random()*.8);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-speed*.4,life:1,color,size:2+Math.random()*3});}}
function addFloat(x,y,txt,color){floatTexts.push({x,y,txt,color,life:1});}

function computeComponent(){
    const set=new Set(),stack=[[player.q,player.r]];set.add(player.q+','+player.r);
    while(stack.length){const cur=stack.pop();for(const n of neighbors(cur[0],cur[1])){const k=n.q+','+n.r;if(set.has(k)||!map[n.q][n.r].pass)continue;set.add(k);stack.push([n.q,n.r]);}}
    return set;
}
function buildDistanceField(){
    const dmap=Array.from({length:MAP_W},()=>new Array(MAP_H).fill(Infinity));
    const queue=[[player.q,player.r]];dmap[player.q][player.r]=0;let head=0;
    while(head<queue.length){const cur=queue[head++],cd=dmap[cur[0]][cur[1]];
        for(const n of neighbors(cur[0],cur[1])){if(!map[n.q][n.r].pass||dmap[n.q][n.r]!==Infinity)continue;dmap[n.q][n.r]=cd+1;queue.push([n.q,n.r]);}}
    return dmap;
}
function calculateReachable(){
    reachableCells.clear();
    const maxSteps=Math.min(Math.floor(player.en/COST_EN),MAX_SELECTION_RADIUS);
    if(maxSteps<=0)return;
    const sk=`${player.q},${player.r}`;
    let queue=[{q:player.q,r:player.r,costEn:0,path:[]}];
    let visited=new Map();visited.set(sk,{costEn:0,path:[]});reachableCells.set(sk,{costEn:0,path:[]});
    while(queue.length){
        const cur=queue.shift();
        if(cur.path.length>=maxSteps)continue;
        for(const n of neighbors(cur.q,cur.r)){
            const key=`${n.q},${n.r}`;
            if(!seen[n.q][n.r]||!map[n.q][n.r].pass||visited.has(key))continue;
            const nEn=cur.costEn+COST_EN*stepMult(n);
            if(nEn>player.en)continue;
            const np={costEn:nEn,path:[...cur.path,{q:n.q,r:n.r}]};
            visited.set(key,np);reachableCells.set(key,np);
            queue.push({q:n.q,r:n.r,costEn:nEn,path:np.path});
        }
    }
}
function toggleSelectionMode(){selectionMode=!selectionMode;if(selectionMode){calculateReachable();playSound('select');}else{reachableCells.clear();hoveredCell=null;}}

// ===== НОВАЯ ИГРА: полный сброс =====
function resetGameState(){
    level=1;totalCrystals=0;difficulty='normal';
    player={q:12,r:12,hp:MAX_HP,oxy:MAX_OXY,en:MAX_EN,tool:TOOLS.SHOVEL,shipParts:0,
        shield:false,boots:false,facing:'left',weapons:{},weaponCooldowns:{},
        cons:{medkit:0,bar:0},suits:{1:true},suit:1};
    collectedParts=[];
    playerAnim={active:false,path:[],progress:0,currentStepIndex:0};
    particles=[];floatTexts=[];digProg={};shotAnimations=[];activeWeapon=null;
    shieldTurns=0;drillUses=0;bootsTurns=0;
    gameOver=false;gameWon=false;pendingLevelComplete=false;loseCause='hp';
    selectionMode=false;reachableCells.clear();hoveredCell=null;clearAttackReport();
    lastBiomeIndex=-1;
    applyStartingResources();
    generateMap();
    beacons=[];enemies=[];
    spawnBeacons();spawnEnemies();updateFog();
    const s=cellCenter(player.q,player.r);
    cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
}

async function init(){
    await loadAssets(); resize();
    generateMap(); spawnBeacons(); spawnEnemies(); updateFog();
    const s=cellCenter(player.q,player.r);
    cam.x=cvs.width/2-s.x*cam.zoom; cam.y=cvs.height/2-s.y*cam.zoom;
    setupInput(); setupDev(); setupTutorial(); setupNewGame(); updateUI(); requestAnimationFrame(loop);
}
function pickRandomTile(b){const r=Math.random();let c=0;for(let i=0;i<COLS;i++){c+=b.weights[i];if(r<c)return TILES['T'+b.row+i];}return TILES['T'+b.row+0];}
function generateMap(biomeIndex){
    let idx=biomeIndex;
    if(idx===undefined||idx<0||idx>=BIOMES.length){
        const cand=BIOMES.map((_,i)=>i).filter(i=>i!==lastBiomeIndex);
        idx=cand[Math.floor(Math.random()*cand.length)];
    }
    lastBiomeIndex=idx; currentBiome=BIOMES[idx];
    for(let q=0;q<MAP_W;q++){map[q]=[];seen[q]=[];for(let r=0;r<MAP_H;r++){map[q][r]=pickRandomTile(currentBiome);seen[q][r]=false;}}
    const ground=TILES['T'+currentBiome.row+0];
    map[player.q][player.r]=ground;
    neighbors(player.q,player.r).forEach(n=>{map[n.q][n.r]=ground;});
    connectedSet=computeComponent();
    let guard=0;
    while(connectedSet.size<120&&guard<600){
        const cand=[];
        for(const k of connectedSet){const p=k.split(','),q=+p[0],r=+p[1];for(const n of neighbors(q,r)){if(!map[n.q][n.r].pass)cand.push([n.q,n.r]);}}
        if(!cand.length)break;
        const pick=cand[Math.floor(Math.random()*cand.length)];
        map[pick[0]][pick[1]]=ground; connectedSet=computeComponent(); guard++;
    }
}
function getEnemyLimits(){
    if(level<=2)return {crawler:2,sentinel:2};
    if(level<=4)return {crawler:3,sentinel:4};
    const e=level-5;
    return e%2===0?{crawler:5+Math.ceil(e/2),sentinel:5+Math.floor(e/2)}:{crawler:5+Math.floor(e/2),sentinel:5+Math.ceil(e/2)};
}
function randomConnectedCell(minDist){
    const arr=[...connectedSet];
    for(let i=0;i<200;i++){const k=arr[Math.floor(Math.random()*arr.length)],p=k.split(','),q=+p[0],r=+p[1];if(dist(player.q,player.r,q,r)>=minDist)return {q,r};}
    const k=arr[Math.floor(Math.random()*arr.length)],p=k.split(',');return {q:+p[0],r:+p[1]};
}
function spawnBeacons(){
    if(gameOver||gameWon||beacons.length>=3)return;
    let att=0;
    while(beacons.length<3&&att<300){
        const c=randomConnectedCell(att<150?5:2),q=c.q,r=c.r;
        if(map[q][r].pass&&!(q===player.q&&r===player.r)&&!beacons.some(b=>b.q===q&&b.r===r)){
            if(!enemies.some(e=>e.q===q&&e.r===r&&e.type==='sentinel'))beacons.push({q,r,dug:false,timer:15+Math.floor(Math.random()*10)});
        }
        att++;
    }
}
function rebuildEnemyAnims(){enemyAnims={};enemies.forEach(e=>{const p=cellCenter(e.q,e.r);enemyAnims[e.id]={x:p.x,y:p.y,tx:p.x,ty:p.y,prog:1,queue:[]};});}
function makeEnemy(q,r,type){return {id:enemyIdCounter++,q,r,type,hp:100,maxHp:100,frozen:0,stunned:0,weakAttack:false,lastQ:q,lastR:r};}
function spawnEnemies(){
    const lim=getEnemyLimits();let att=0;
    while(enemies.filter(e=>e.type==='crawler').length<lim.crawler&&att<300){
        const c=randomConnectedCell(7),q=c.q,r=c.r;
        if(map[q][r].pass&&!(q===player.q&&r===player.r)&&!enemies.some(o=>o.q===q&&o.r===r))enemies.push(makeEnemy(q,r,'crawler'));
        att++;
    }
    att=0;
    while(enemies.filter(e=>e.type==='sentinel').length<lim.sentinel&&att<300){
        const c=randomConnectedCell(7),q=c.q,r=c.r;
        if(map[q][r].pass&&!(q===player.q&&r===player.r)&&!enemies.some(o=>o.q===q&&o.r===r))enemies.push(makeEnemy(q,r,'sentinel'));
        att++;
    }
    rebuildEnemyAnims();
}
function updateFog(isScanner=false){
    const rad=isScanner?6:2;
    for(let dq=-rad;dq<=rad;dq++)for(let dr=-rad;dr<=rad;dr++){
        const nq=player.q+dq,nr=player.r+dr;
        if(inMap(nq,nr)&&dist(player.q,player.r,nq,nr)<=rad)seen[nq][nr]=true;
    }
}
function tryMoveToCell(tq,tr){
    const md=reachableCells.get(`${tq},${tr}`);
    if(!md||!md.path.length){showToast("Нельзя туда!","error");return;}
    player.en-=md.costEn;
    const f=md.path[0],dxx=(f.q-f.r)-(player.q-player.r);
    player.facing=dxx>0?'right':(dxx<0?'left':player.facing);
    playerAnim.active=true;playerAnim.path=md.path;playerAnim.progress=0;playerAnim.currentStepIndex=0;
    selectionMode=false;reachableCells.clear();hoveredCell=null;
    clearAttackReport();playSound('step');updateUI();
}
function finishMoveAnimation(){
    const last=playerAnim.path[playerAnim.path.length-1];
    player.q=last.q;player.r=last.r;playerAnim.active=false;playerAnim.path=[];playerAnim.currentStepIndex=0;
    updateFog();updateUI();
}
function updateDigPopup(){
    const b=beacons.find(x=>x.q===player.q&&x.r===player.r&&!x.dug);
    const ok=b&&!playerAnim.active&&!gameOver&&!gameWon&&artifactModal.style.display!=='flex'&&player.en>=DIG_EN;
    if(!ok){digPopup.style.display='none';return;}
    const p=cellCenter(player.q,player.r);
    digPopup.style.display='block';
    digPopup.style.left=(p.x*cam.zoom+cam.x)+'px';
    digPopup.style.top=(p.y*cam.zoom+cam.y-TH*cam.zoom*.9)+'px';
}
function clearAttackReport(){attackReport=null;attackPopup.style.display='none';}
function buildAttackText(){
    if(!attackReport||!attackReport.hits.length)return '';
    const lines=[];
    attackReport.hits.forEach(h=>{
        const parts=[];
        if(h.hp>0)parts.push(`−${h.hp} здоровья`);
        if(h.oxy>0)parts.push(`−${h.oxy} O₂`);
        lines.push(`<div class="attack-line">${h.name}</div>`);
        lines.push(`<div class="dmg-line">Урон: <span class="dmg">${parts.length?parts.join(', '):'без урона'}</span></div>`);
    });
    if(attackReport.shielded)lines.push('<div class="shield-note">🛡️ Щит поглотил часть урона</div>');
    if(attackReport.armor)lines.push(`<div class="shield-note">🥼 Скафандр поглотил ${attackReport.armor}% урона</div>`);
    if(attackReport.digBroken)lines.push('<div class="dig-note">💥 Раскопки сбиты!</div>');
    return lines.join('');
}
function updateAttackPopup(){
    if(activeWeapon||!attackReport||!attackReport.hits.length||playerAnim.active||gameOver||gameWon||artifactModal.style.display==='flex'||selectionMode){attackPopup.style.display='none';return;}
    attackText.innerHTML=buildAttackText();
    const p=cellCenter(player.q,player.r);
    attackPopup.style.display='block';
    attackPopup.style.left=(p.x*cam.zoom+cam.x)+'px';
    attackPopup.style.top=(p.y*cam.zoom+cam.y-TH*cam.zoom*1.2)+'px';
}
function dig(){
    if(gameOver||gameWon||playerAnim.active)return;
    initAudio();
    const b=beacons.find(x=>x.q===player.q&&x.r===player.r&&!x.dug);
    if(!b){showToast("Пусто!","error");return;}
    if(player.en<DIG_EN){showToast("⚡ Нет энергии для раскопок!","error");return;}
    const key=player.q+","+player.r;
    if(!digProg[key])digProg[key]=0;
    const need=Math.ceil(3/player.tool.spd);
    player.en-=DIG_EN;digProg[key]++;
    const pc=cellCenter(player.q,player.r);
    spawnParticles(pc.x,pc.y,'#c8a060',6,60);
    if(player.tool===TOOLS.DRILL&&drillUses>0){drillUses--;if(drillUses===0){player.tool=TOOLS.SHOVEL;showToast('🔩 Бур сломался!','error');}}
    showToast(`Раскопки: ${digProg[key]}/${need}`,"success");
    if(digProg[key]>=need){
        b.dug=true;delete digProg[key];playSound('loot');
        spawnParticles(pc.x,pc.y,'#ffd97e',22,120);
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
    const hard=level>=5||difficulty==='hard',easy=difficulty==='easy';
    let pShip=un.length ? .15 : 0,pCrystal=easy ? .30 : (hard ? .15 : .20);
    let pFood=hard ? .18 : .10,pOxy=hard ? .18 : .10,pShield=hard ? .12 : .07;
    let pBoots=.05,pDrill=.10,pScan=.05,c=0;
    const ranges=[
        {max:c+=pShip,make:()=>({key:un[Math.floor(Math.random()*un.length)],isShipPart:true})},
        {max:c+=pCrystal,make:()=>{const t=Math.random();return t<.33?{key:'xenonite',isCrystal:true,oxy:10,en:0}:t<.66?{key:'plasma_ore',isCrystal:true,oxy:0,en:15}:{key:'quantum_quartz',isCrystal:true,oxy:5,en:5};}},
        {max:c+=pFood,make:()=>Math.random()<.6?{key:'snack',isFood:true,amount:30}:{key:'fruit',isFoodFull:true}},
        {max:c+=pOxy,make:()=>Math.random()<.6?{key:'battery',isOxygen:true,amount:20}:{key:'small_oxy',isOxygen:true,amount:10}},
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
    const pc=cellCenter(player.q,player.r);
    if(a.isCrystal){
        const amount=[10,25,45,55,80,100][Math.floor(Math.random()*6)];
        totalCrystals+=amount;
        player.oxy=Math.min(MAX_OXY,player.oxy+(a.oxy||0));
        player.en=Math.min(MAX_EN,player.en+(a.en||0));
        addFloat(pc.x,pc.y-40,'+'+amount+' 💎','#7ee7ff');return;
    }
    if(a.isShipPart){addFloat(pc.x,pc.y-40,'🔧 '+PART_NAMES[a.key],'#00ff88');return;}
    if(a.isTool){player.tool=TOOLS.DRILL;drillUses=DRILL_MAX_USES;showToast(`🔩 Бур активен! Хватит на ${DRILL_MAX_USES} раскопок.`,'success');}
    else if(a.isFood){const b=player.en;player.en=Math.min(MAX_EN,player.en+a.amount);const g=player.en-b;showToast(g>0?`🍫 +${g} силы (${player.en}/${MAX_EN})`:'🍫 Сила уже полная!','success');}
    else if(a.isFoodFull){player.en=MAX_EN;showToast('🍱 Сила восстановлена полностью!','success');}
    else if(a.isOxygen){const b=player.oxy;player.oxy=Math.min(MAX_OXY,player.oxy+a.amount);const g=player.oxy-b;showToast(g>0?`💨 +${g} O₂ (${player.oxy}/${MAX_OXY})`:'💨 Кислород уже полный!','success');if(g>0)addFloat(pc.x,pc.y-40,'+'+g+' O₂','#7ee7ff');}
    else if(a.isShield){player.shield=true;shieldTurns=BONUS_DURATION;playSound('shield');showToast(`🛡️ Щит активен на ${BONUS_DURATION} ходов!`,'success');}
    else if(a.isBoots){player.boots=true;bootsTurns=BONUS_DURATION;showToast(`👢 Ботинки активны на ${BONUS_DURATION} ходов!`,'success');}
    else if(a.isScanner)updateFog(true);
}
function showArtifactModal(a){
    const info=ARTIFACT_DESCRIPTIONS[a.key];if(!info)return;
    const el=document.getElementById('modal-icon-img');
    if(iconsImg&&ICON_COORDS[a.key]){
        const [row,col]=ICON_COORDS[a.key],cw=96,ch=96;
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
function isThreatened(){return enemies.some(e=>!(e.frozen>0||e.stunned>0)&&dist(e.q,e.r,player.q,player.r)<=1);}
function useMedkit(){
    if(player.cons.medkit<=0){showToast('🛒 Купите аптечку в магазине','error');return;}
    if(player.hp>=MAX_HP){showToast('❤️ Здоровье уже полное','error');return;}
    player.cons.medkit--;const g=Math.min(50,MAX_HP-player.hp);player.hp+=g;
    playSound('heal');const pc=cellCenter(player.q,player.r);
    spawnParticles(pc.x,pc.y,'#7eff9e',14,80);addFloat(pc.x,pc.y-40,'+'+g+' HP','#7eff9e');
    showToast(`❤️ +${g} здоровья`,'success');updateUI();
}
function useBar(){
    if(player.cons.bar<=0){showToast('🛒 Купите батончик в магазине','error');return;}
    if(player.en>=MAX_EN){showToast('⚡ Энергия уже полная','error');return;}
    player.cons.bar--;const g=Math.min(50,MAX_EN-player.en);player.en+=g;
    playSound('eat');const pc=cellCenter(player.q,player.r);
    spawnParticles(pc.x,pc.y,'#ffd97e',14,80);addFloat(pc.x,pc.y-40,'+'+g+' EN','#ffd97e');
    showToast(`⚡ +${g} энергии`,'success');updateUI();
}
function endTurn(){
    if(gameOver||gameWon||playerAnim.active)return;
    initAudio();
    const wasSuffocating=player.oxy<=0;
    player.en=Math.min(MAX_EN,player.en+REC_EN);
    if(!isThreatened())player.oxy=Math.min(MAX_OXY,player.oxy+REC_OXY);
    player.oxy=Math.max(0,player.oxy-O2_PER_TURN);
    if(!isThreatened()&&player.hp<MAX_HP){
        player.hp=Math.min(MAX_HP,player.hp+HP_REGEN);
        const pc=cellCenter(player.q,player.r);
        addFloat(pc.x,pc.y-40,'+'+HP_REGEN+' HP','#7eff9e');
    }
    let lost=0;beacons.forEach(b=>{b.timer--;if(b.timer<=0)lost++;});
    beacons=beacons.filter(b=>b.timer>0);
    if(lost>0)showToast(`⚠️ ${lost} маячков исчезли!`,"error");
    spawnBeacons();tickBonusTurns();clearAttackReport();moveEnemies();
    for(const key in player.weaponCooldowns){if(player.weaponCooldowns[key]>0)player.weaponCooldowns[key]--;}
    enemies.forEach(e=>{if(e.frozen>0)e.frozen--;if(e.stunned>0)e.stunned--;});
    if(player.oxy<=0){
        player.hp=Math.max(0,player.hp-SUFFOCATE_DMG);
        const pc=cellCenter(player.q,player.r);
        addFloat(pc.x,pc.y-46,'УДУШЬЕ −'+SUFFOCATE_DMG+' HP','#ff8e8e');
        spawnParticles(pc.x,pc.y,'#7ee7ff',10,60);
        if(!wasSuffocating)playSound('alarm');
        showToast('💨 УДУШЬЕ! −'+SUFFOCATE_DMG+' HP. Шаги всё ещё доступны за энергию','error');
        hurtT=Math.max(hurtT,.45);
    }
    if(player.hp<=0){loseCause=player.oxy<=0?'oxy':'hp';triggerLose();}
    if(!gameOver&&!gameWon){if((!attackReport||!attackReport.hits.length)&&player.oxy>0)showToast("Ход завершен.","success");updateUI();}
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
        restartBtn.innerText="🚀 ВЗЛЁТ";shopBtn.style.display='block';
    }else{
        if(loseCause==='oxy'){
            endTitle.innerText="КИСЛОРОД ЗАКОНЧИЛСЯ";endTitle.style.color="#7ee7ff";
            endSubtitle.innerText="Удушье добило скафандр...";
        }else{
            endTitle.innerText="ВЫ ПОГИБЛИ";endTitle.style.color="#ff4444";
            endSubtitle.innerText="Здоровье иссякло под атаками инопланетян...";
        }
        endSubtitle2.innerText="";
        endStats.innerText=`Достигнут уровень ${level} | Кристаллов: ${totalCrystals}`;
        restartBtn.innerText="ПОПРОБОВАТЬ ЕЩЁ РАЗ";shopBtn.style.display='none';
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
    player.q=12;player.r=12;player.hp=MAX_HP;player.shipParts=0;collectedParts=[];
    applyStartingResources();
    generateMap();digProg={};beacons=[];enemies=[];particles=[];shotAnimations=[];floatTexts=[];
    spawnBeacons();spawnEnemies();updateFog();
    const s=cellCenter(player.q,player.r);
    cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
    restartOverlay.classList.remove('show');
    showToast(`Уровень ${level}: ${currentBiome.name}`,"success");updateUI();saveGame();
}
function moveEnemies(){
    const dmap=buildDistanceField(),occ=new Set();
    enemies.forEach(e=>occ.add(e.q+','+e.r));occ.add(player.q+','+player.r);
    enemies.forEach(e=>{
        if(e.frozen>0||e.stunned>0)return;
        if(e.type==='crawler'){
            const steps=(dist(e.q,e.r,player.q,player.r)<=5)?2:1;
            for(let i=0;i<steps;i++){
                if(dist(e.q,e.r,player.q,player.r)<=1)break;
                const cur=dmap[e.q][e.r];let best=null,bestD=Infinity;
                for(const n of neighbors(e.q,e.r)){
                    if(!map[n.q][n.r].pass||occ.has(n.q+','+n.r))continue;
                    const nd=dmap[n.q][n.r];
                    if(nd<cur&&nd<bestD){bestD=nd;best=n;}
                }
                if(!best){
                    for(const n of neighbors(e.q,e.r)){
                        if(!map[n.q][n.r].pass||occ.has(n.q+','+n.r))continue;
                        if(dmap[n.q][n.r]!==cur||(n.q===e.lastQ&&n.r===e.lastR))continue;
                        best=n;break;
                    }
                }
                if(best){occ.delete(e.q+','+e.r);e.lastQ=e.q;e.lastR=e.r;startEnemyAnim(e,best.q,best.r);e.q=best.q;e.r=best.r;occ.add(e.q+','+e.r);}
            }
            if(dist(e.q,e.r,player.q,player.r)<=1)attackPlayer(e,12,4);
        }else if(e.type==='sentinel'){
            if(dist(e.q,e.r,player.q,player.r)<=1)attackPlayer(e,20,8);
        }
    });
}
function startEnemyAnim(e,tq,tr){
    const a=enemyAnims[e.id];if(!a)return;
    const tp=cellCenter(tq,tr);
    if(a.prog>=1&&a.queue.length===0){a.tx=tp.x;a.ty=tp.y;a.prog=0;}else a.queue.push({x:tp.x,y:tp.y});
}
function attackPlayer(enemy,baseHp,baseOxy){
    playSound('attack');setTimeout(()=>playSound('damage'),100);
    const shielded=player.shield,armor=armorPct();
    let fh=baseHp*(1-armor/100),fo=baseOxy;
    if(shielded){fh*=.5;fo*=.5;}
    if(enemy.weakAttack){fh*=.6;fo*=.6;}
    fh=Math.round(fh);fo=Math.round(fo);
    player.hp=Math.max(0,player.hp-fh);player.oxy=Math.max(0,player.oxy-fo);
    if(!attackReport)attackReport={hits:[],shielded:false,armor:0,digBroken:false};
    attackReport.hits.push({name:ENEMY_NAMES[enemy.type]||'Враг',hp:fh,oxy:fo});
    if(shielded)attackReport.shielded=true;
    if(armor>0)attackReport.armor=armor;
    const k=player.q+","+player.r;
    if(digProg[k]){digProg[k]=Math.max(0,digProg[k]-1);attackReport.digBroken=true;}
    const pc=cellCenter(player.q,player.r);
    spawnParticles(pc.x,pc.y,'#ff5a5a',16,110);
    addFloat(pc.x,pc.y-40,'−'+fh+' HP','#ff6b6b');
    cam.shake=7;hurtT=.5;
    updateAttackPopup();updateUI();
}

function shootWeapon(weaponKey,targetEnemy){
    const weapon=WEAPONS[weaponKey];if(!weapon)return;
    if(player.weaponCooldowns[weaponKey]>0){showToast(`⏳ Перезарядка: ${player.weaponCooldowns[weaponKey]} ${turnsWord(player.weaponCooldowns[weaponKey])}`,'error');return;}
    const playerPos=cellCenter(player.q,player.r);
    if(weapon.aoe){
        playSound(weaponKey);
        let hitCount=0;
        enemies.forEach(e=>{
            if(dist(player.q,player.r,e.q,e.r)<=weapon.range){
                e.hp-=weapon.damage;hitCount++;
                const ePos=cellCenter(e.q,e.r);
                shotAnimations.push({type:weaponKey,x1:playerPos.x,y1:playerPos.y,x2:ePos.x,y2:ePos.y,progress:0,color:weapon.color});
                addFloat(ePos.x,ePos.y-40,'−'+weapon.damage,weapon.color);
                if(weapon.effect==='freeze')e.frozen=3;
                else if(weapon.effect==='stun'&&e.type!=='sentinel'){e.stunned=2;pushEnemyAway(e,2);}
                if(e.hp<=0)killEnemy(e);
            }
        });
        if(hitCount===0){showToast('⚠️ Нет целей в радиусе','error');return;}
        showToast(`💥 Поражено целей: ${hitCount}`,'success');
    }else{
        if(!targetEnemy){showToast('⚠️ Наведи курсор на врага и кликни','error');return;}
        if(dist(player.q,player.r,targetEnemy.q,targetEnemy.r)>weapon.range){showToast(`⚠️ Цель вне радиуса (${weapon.range} ${cellsWord(weapon.range)})`,'error');return;}
        const enemyPos=cellCenter(targetEnemy.q,targetEnemy.r);
        if(weaponKey==='blaster'&&targetEnemy.type==='sentinel'){
            playSound('blaster');
            shotAnimations.push({type:weaponKey,x1:playerPos.x,y1:playerPos.y,x2:enemyPos.x,y2:enemyPos.y,progress:0,color:weapon.color});
            addFloat(enemyPos.x,enemyPos.y-40,'НЕПРОБИВАЕМО','#8fa0b8');
            showToast('🛡️ Бластер не действует на стражей!','error');
            player.weaponCooldowns[weaponKey]=weapon.reload;activeWeapon=null;hoveredCell=null;updateUI();return;
        }
        shotAnimations.push({type:weaponKey,x1:playerPos.x,y1:playerPos.y,x2:enemyPos.x,y2:enemyPos.y,progress:0,color:weapon.color});
        playSound(weaponKey);
        targetEnemy.hp-=weapon.damage;
        addFloat(enemyPos.x,enemyPos.y-40,'−'+weapon.damage,weapon.color);
        if(weapon.effect==='weak')targetEnemy.weakAttack=true;
        if(targetEnemy.hp<=0)killEnemy(targetEnemy);
    }
    player.weaponCooldowns[weaponKey]=weapon.reload;
    activeWeapon=null;hoveredCell=null;updateUI();
}
function pushEnemyAway(enemy,steps){
    const target=dist(player.q,player.r,enemy.q,enemy.r)+steps;
    let best=null,bestScore=1e9;
    for(let q=0;q<MAP_W;q++)for(let r=0;r<MAP_H;r++){
        if(!map[q][r].pass||(q===player.q&&r===player.r))continue;
        if(enemies.some(o=>o!==enemy&&o.q===q&&o.r===r))continue;
        const dp=dist(player.q,player.r,q,r);if(dp<target)continue;
        const score=Math.abs(dp-target)*10+dist(enemy.q,enemy.r,q,r);
        if(score<bestScore){bestScore=score;best={q,r};}
    }
    if(best){enemy.lastQ=enemy.q;enemy.lastR=enemy.r;enemy.q=best.q;enemy.r=best.r;
        const p=cellCenter(best.q,best.r);enemyAnims[enemy.id]={x:p.x,y:p.y,tx:p.x,ty:p.y,prog:1,queue:[]};}
}
function killEnemy(enemy){
    const pos=cellCenter(enemy.q,enemy.r);
    spawnParticles(pos.x,pos.y,'#ff4444',20,80);
    spawnParticles(pos.x,pos.y,'#ffd97e',10,60);
    enemies=enemies.filter(e=>e.id!==enemy.id);
    delete enemyAnims[enemy.id];
    setTimeout(()=>{if(!gameOver&&!gameWon)spawnEnemies();},500);
}

function saveGame(){
    const mapFlat=[],seenFlat=[];
    for(let q=0;q<MAP_W;q++)for(let r=0;r<MAP_H;r++){mapFlat.push(map[q][r].key);seenFlat.push(seen[q][r]?1:0);}
    const data={level,totalCrystals,difficulty,hp:player.hp,oxy:player.oxy,en:player.en,
        shipParts:player.shipParts,collectedParts,shield:player.shield,shieldTurns,boots:player.boots,bootsTurns,drillUses,
        tool:player.tool===TOOLS.DRILL?'DRILL':'SHOVEL',facing:player.facing,px:player.q,py:player.r,
        biome:BIOMES.indexOf(currentBiome),lastBiome:lastBiomeIndex,map:mapFlat,seen:seenFlat,
        beacons:beacons.map(b=>({q:b.q,r:b.r,timer:b.timer})),
        enemies:enemies.map(e=>({q:e.q,r:e.r,type:e.type,hp:e.hp,maxHp:e.maxHp,frozen:e.frozen,stunned:e.stunned,weakAttack:e.weakAttack})),
        digProg,weapons:player.weapons,weaponCooldowns:player.weaponCooldowns,
        cons:player.cons,suits:player.suits,suit:player.suit,timestamp:Date.now()};
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));showToast('💾 Планета и прогресс сохранены!','success');}
    catch(e){showToast('❌ Ошибка сохранения','error');}
}
function loadGame(){
    try{
        const raw=localStorage.getItem(SAVE_KEY);
        if(!raw){showToast('📂 Сохранение не найдено','error');return false;}
        const d=JSON.parse(raw);
        level=d.level||1;totalCrystals=d.totalCrystals||0;difficulty=d.difficulty||'normal';
        player.hp=d.hp!=null?d.hp:MAX_HP;player.oxy=d.oxy!=null?d.oxy:MAX_OXY;player.en=d.en!=null?d.en:MAX_EN;
        player.shipParts=d.shipParts||0;collectedParts=d.collectedParts||[];
        player.shield=!!d.shield;shieldTurns=d.shieldTurns||(player.shield?BONUS_DURATION:0);
        player.boots=!!d.boots;bootsTurns=d.bootsTurns||(player.boots?BONUS_DURATION:0);
        drillUses=d.drillUses||0;
        player.tool=(d.tool==='DRILL'&&drillUses>0)?TOOLS.DRILL:TOOLS.SHOVEL;
        player.facing=d.facing||'left';
        player.q=d.px!=null?d.px:12;player.r=d.py!=null?d.py:12;
        player.weapons=d.weapons||{};player.weaponCooldowns=d.weaponCooldowns||{};
        player.cons=d.cons||{medkit:0,bar:0};
        player.suits=d.suits||{1:true};player.suit=d.suit||1;
        lastBiomeIndex=d.lastBiome!=null?d.lastBiome:-1;
        playerAnim={active:false,path:[],progress:0,currentStepIndex:0};
        particles=[];floatTexts=[];digProg=d.digProg||{};shotAnimations=[];activeWeapon=null;
        gameOver=false;gameWon=false;pendingLevelComplete=false;
        selectionMode=false;reachableCells.clear();hoveredCell=null;clearAttackReport();
        if(d.map&&d.map.length===MAP_W*MAP_H){
            currentBiome=BIOMES[d.biome]||BIOMES[0];
            for(let q=0;q<MAP_W;q++){map[q]=[];seen[q]=[];
                for(let r=0;r<MAP_H;r++){const i=q*MAP_H+r;map[q][r]=TILES[d.map[i]]||TILES['T'+currentBiome.row+0];seen[q][r]=!!d.seen[i];}}
            connectedSet=computeComponent();
            beacons=(d.beacons||[]).map(b=>({q:b.q,r:b.r,dug:false,timer:b.timer}));
            enemies=(d.enemies||[]).map(e=>{const en=makeEnemy(e.q,e.r,e.type);en.hp=e.hp!=null?e.hp:100;en.maxHp=e.maxHp||100;en.frozen=e.frozen||0;en.stunned=e.stunned||0;en.weakAttack=!!e.weakAttack;return en;});
            rebuildEnemyAnims();
        }else{generateMap();beacons=[];enemies=[];spawnBeacons();spawnEnemies();updateFog();}
        const s=cellCenter(player.q,player.r);cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
        showToast(`📂 ${currentBiome.name}, уровень ${level} загружен`,'success');
        updateUI();return true;
    }catch(e){showToast('❌ Ошибка загрузки','error');return false;}
}

function drawTile(q,r){
    const tile=map[q][r],cache=tileCache[tile.key];
    const p=cellCenter(q,r),sx=p.x*cam.zoom+cam.x,sy=p.y*cam.zoom+cam.y;
    if(cache){const sc=(TW*cam.zoom)/(G_W*CELL),dw=CELL*sc,dh=CELL*sc;ctx.drawImage(cache.canvas,sx-G_X*dw,sy-G_Y*dh,dw,dh);}
    else{ctx.save();diamond(ctx,sx,sy,TW*cam.zoom/2,TH*cam.zoom/2);ctx.fillStyle='#3a4a5a';ctx.fill();ctx.restore();}
}
function drawHighlight(q,r){
    const p=cellCenter(q,r),x=p.x*cam.zoom+cam.x,y=p.y*cam.zoom+cam.y;
    const hw=TW*cam.zoom/2-2,hh=TH*cam.zoom/2-1,pulse=.28+Math.sin(Date.now()/300)*.12;
    ctx.save();diamond(ctx,x,y,hw,hh);
    ctx.fillStyle=`rgba(0,212,255,${pulse})`;ctx.fill();
    ctx.strokeStyle='rgba(0,212,255,0.35)';ctx.lineWidth=6*cam.zoom;ctx.stroke();
    ctx.strokeStyle='rgba(0,212,255,0.95)';ctx.lineWidth=2.5*cam.zoom;ctx.stroke();ctx.restore();
}
function drawSelectionPath(){
    if(!hoveredCell||!selectionMode)return;
    const md=reachableCells.get(`${hoveredCell.q},${hoveredCell.r}`);
    if(!md||!md.path.length)return;
    ctx.save();ctx.lineCap='round';ctx.beginPath();const sp=cellCenter(player.q,player.r);
    ctx.moveTo(sp.x*cam.zoom+cam.x,sp.y*cam.zoom+cam.y);
    for(const s of md.path){const p=cellCenter(s.q,s.r);ctx.lineTo(p.x*cam.zoom+cam.x,p.y*cam.zoom+cam.y);}
    ctx.setLineDash([]);ctx.strokeStyle='rgba(0,0,0,0.55)';ctx.lineWidth=5*cam.zoom;ctx.stroke();
    ctx.setLineDash([8*cam.zoom,6*cam.zoom]);ctx.strokeStyle='rgba(255,255,255,0.95)';ctx.lineWidth=2.5*cam.zoom;ctx.stroke();
    ctx.setLineDash([]);
    const last=md.path[md.path.length-1],lp=cellCenter(last.q,last.r);
    ctx.font=`bold ${Math.floor(12*cam.zoom)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=3*cam.zoom;ctx.strokeStyle='rgba(0,0,0,.85)';ctx.lineJoin='round';
    const txt='−'+md.costEn+' EN';
    ctx.strokeText(txt,lp.x*cam.zoom+cam.x,lp.y*cam.zoom+cam.y+TH*cam.zoom*.34);
    ctx.fillStyle='#ffd97e';ctx.fillText(txt,lp.x*cam.zoom+cam.x,lp.y*cam.zoom+cam.y+TH*cam.zoom*.34);
    ctx.restore();
}
function drawAimLines(){
    if(!activeWeapon)return;
    const weapon=WEAPONS[activeWeapon];if(weapon.aoe||!hoveredCell)return;
    const enemy=enemies.find(e=>e.q===hoveredCell.q&&e.r===hoveredCell.r&&seen[e.q][e.r]);if(!enemy)return;
    const pPos=cellCenter(player.q,player.r),ePos=cellCenter(enemy.q,enemy.r),z=cam.zoom;
    const px=pPos.x*z+cam.x,py=pPos.y*z+cam.y,ex=ePos.x*z+cam.x,ey=ePos.y*z+cam.y;
    const inRange=dist(player.q,player.r,enemy.q,enemy.r)<=weapon.range;
    const col=inRange?'#00ff88':'#ff4444';
    ctx.save();ctx.lineCap='round';ctx.setLineDash([8*z,6*z]);
    ctx.strokeStyle=col;ctx.lineWidth=3*z;ctx.shadowColor=col;ctx.shadowBlur=10*z;
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(ex,ey);ctx.stroke();ctx.setLineDash([]);
    const r=11*z;
    ctx.beginPath();ctx.arc(ex,ey,r,0,TAU);ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex-r*1.5,ey);ctx.lineTo(ex-r*.5,ey);ctx.moveTo(ex+r*.5,ey);ctx.lineTo(ex+r*1.5,ey);
    ctx.moveTo(ex,ey-r*1.5);ctx.lineTo(ex,ey-r*.5);ctx.moveTo(ex,ey+r*.5);ctx.lineTo(ex,ey+r*1.5);
    ctx.stroke();ctx.restore();
}
function drawAoeArea(){
    if(!activeWeapon)return;
    const weapon=WEAPONS[activeWeapon];if(!weapon.aoe)return;
    const p=cellCenter(player.q,player.r),px=p.x*cam.zoom+cam.x,py=p.y*cam.zoom+cam.y;
    const radius=weapon.range*(TW/2)*cam.zoom;
    ctx.save();ctx.globalAlpha=.22;ctx.fillStyle=weapon.color;ctx.beginPath();ctx.arc(px,py,radius,0,TAU);ctx.fill();
    ctx.globalAlpha=.9;ctx.strokeStyle=weapon.color;ctx.lineWidth=3*cam.zoom;ctx.setLineDash([10*cam.zoom,6*cam.zoom]);ctx.stroke();ctx.restore();
}
function drawAoeAttackButton(){
    fx.aoeBtn=null;
    if(!activeWeapon)return;
    const weapon=WEAPONS[activeWeapon];if(!weapon.aoe)return;
    const pos=getPlayerPos(),x=pos.x,y=pos.y,s=TW*cam.zoom;
    const btnW=130*cam.zoom,btnH=38*cam.zoom,btnX=x-btnW/2,btnY=y-s*1.25-btnH;
    ctx.save();ctx.shadowColor='rgba(0,0,0,0.6)';ctx.shadowBlur=8*cam.zoom;ctx.shadowOffsetY=3*cam.zoom;
    ctx.fillStyle=weapon.color;ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(btnX,btnY,btnW,btnH,6*cam.zoom);else ctx.rect(btnX,btnY,btnW,btnH);
    ctx.fill();ctx.restore();
    ctx.strokeStyle='#fff';ctx.lineWidth=2*cam.zoom;ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(btnX,btnY,btnW,btnH,6*cam.zoom);else ctx.rect(btnX,btnY,btnW,btnH);
    ctx.stroke();
    ctx.fillStyle='#fff';ctx.font=`bold ${Math.floor(14*cam.zoom)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('⚔️ Атаковать',x,btnY+btnH/2);
    fx.aoeBtn={x:btnX,y:btnY,w:btnW,h:btnH};
}
function getPlayerPos(){
    if(playerAnim.active&&playerAnim.path.length>0){
        const i=Math.min(playerAnim.currentStepIndex,playerAnim.path.length-1);
        const pq=i===0?player.q:playerAnim.path[i-1].q,pr=i===0?player.r:playerAnim.path[i-1].r;
        const nx=playerAnim.path[i],p1=cellCenter(pq,pr),p2=cellCenter(nx.q,nx.r);
        return {x:(p1.x+(p2.x-p1.x)*playerAnim.progress)*cam.zoom+cam.x,y:(p1.y+(p2.y-p1.y)*playerAnim.progress)*cam.zoom+cam.y};
    }
    const p=cellCenter(player.q,player.r);return {x:p.x*cam.zoom+cam.x,y:p.y*cam.zoom+cam.y};
}
function drawShield(x,y,s,t){
    const R=s*.66*(1+.02*Math.sin(t/700));
    ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='lighter';
    ctx.drawImage(fx.ring,-R,-R,R*2,R*2);
    const ds=s*.17;
    for(let i=0;i<8;i++){
        const a=t/500+i*.785,sq=.3+.6*((i*37)%10)/10;
        const px=Math.cos(a)*R*.9,py=Math.sin(a)*R*.9*sq,pr=t/1600+i;
        ctx.drawImage(fx.dot,(px*Math.cos(pr)-py*Math.sin(pr))-ds/2,(px*Math.sin(pr)+py*Math.cos(pr))-ds/2,ds,ds);
    }
    ctx.restore();
}
function drawPlayerArrow(x,y,s){
    if(selectionMode)return;
    const t=Date.now(),bob=Math.sin(t/400)*s*.08,arrowH=s*.5,arrowW=s*.35;
    const ax=x,ay=y-s*.55-arrowH+bob;
    ctx.save();ctx.shadowColor='#00d4ff';ctx.shadowBlur=12*cam.zoom;ctx.fillStyle='rgba(0,212,255,0.85)';
    ctx.beginPath();ctx.moveTo(ax,ay+arrowH);ctx.lineTo(ax-arrowW/2,ay+arrowH*.3);ctx.lineTo(ax-arrowW*.2,ay+arrowH*.3);
    ctx.lineTo(ax-arrowW*.2,ay);ctx.lineTo(ax+arrowW*.2,ay);ctx.lineTo(ax+arrowW*.2,ay+arrowH*.3);ctx.lineTo(ax+arrowW/2,ay+arrowH*.3);
    ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5*cam.zoom;ctx.stroke();ctx.restore();
}
function drawSuffocationAura(x,y,s,t){
    const pulse=.5+.5*Math.sin(t/260);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.18+pulse*.22;
    const g=ctx.createRadialGradient(x,y-s*.05,s*.1,x,y-s*.05,s*.6);
    g.addColorStop(0,'rgba(126,231,255,0.5)');g.addColorStop(1,'rgba(126,231,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y-s*.05,s*.6,0,TAU);ctx.fill();ctx.restore();
}
function drawPlayer(){
    const pos=getPlayerPos(),x=pos.x,y=pos.y,s=TW*cam.zoom,t=Date.now();
    const bob=Math.sin(t/650)*s*.03,lift=-bob/(s*.03),shScale=1-lift*.12,shAlpha=.42-lift*.10;
    ctx.fillStyle='rgba(0,0,0,'+shAlpha.toFixed(3)+')';
    ctx.beginPath();ctx.ellipse(x,y+s*.18,s*.16*shScale,s*.055*shScale,0,0,TAU);ctx.fill();
    ctx.save();ctx.globalCompositeOperation='lighter';
    const hs0=s*.84;ctx.drawImage(fx.halo,x-hs0/2,y-s*.05-hs0/2,hs0,hs0);ctx.restore();
    if(player.oxy<=0)drawSuffocationAura(x,y+bob-s*.05,s,t);
    if(player.shield)drawShield(x,y+bob-s*.05,s,t);
    const hs=s*.832,spr=fx.suits[player.suit-1]||fx.suits[0];
    ctx.save();ctx.translate(x,y+bob-s*.05);
    if(player.facing==='right')ctx.scale(-1,1);
    ctx.drawImage(spr,-hs/2,-hs/2,hs,hs);ctx.restore();
    drawPlayerArrow(x,y+bob-s*.05,s);
}
function drawBeacon(b){
    const p=cellCenter(b.q,b.r),x=p.x*cam.zoom+cam.x,y=p.y*cam.zoom+cam.y;
    const hw=TW*cam.zoom/2*.98,hh=TH*cam.zoom/2*.98,pulse=1+Math.sin(Date.now()/300)*.04;
    ctx.save();ctx.translate(x,y);ctx.scale(pulse,pulse);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.drawImage(fx.beaconGlow,-hw*1.35,-hh*1.35,hw*2.7,hh*2.7);ctx.restore();
    const g=ctx.createRadialGradient(0,-hh*.2,2,0,0,hw);
    g.addColorStop(0,'#ffd7ec');g.addColorStop(.45,'#ff2f8e');g.addColorStop(1,'#a3005c');
    ctx.fillStyle=g;diamond(ctx,0,0,hw,hh);ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=3*cam.zoom;diamond(ctx,0,0,hw,hh);ctx.stroke();
    ctx.strokeStyle='rgba(30,0,25,0.65)';ctx.lineWidth=1.2*cam.zoom;diamond(ctx,0,0,hw*.9,hh*.9);ctx.stroke();
    const fs=Math.floor(18*cam.zoom);ctx.font=`bold ${fs}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=Math.max(3,4*cam.zoom);ctx.strokeStyle='rgba(20,0,20,0.95)';ctx.lineJoin='round';
    ctx.strokeText(b.timer,0,1);ctx.fillStyle='#fff';ctx.fillText(b.timer,0,1);ctx.restore();
}
function drawEnemy(e){
    if(!seen[e.q][e.r])return;
    let anim=enemyAnims[e.id];
    if(!anim){const p=cellCenter(e.q,e.r);anim={x:p.x,y:p.y,tx:p.x,ty:p.y,prog:1,queue:[]};enemyAnims[e.id]=anim;}
    const cx=anim.x+(anim.tx-anim.x)*anim.prog,cy=anim.y+(anim.ty-anim.y)*anim.prog;
    const x=cx*cam.zoom+cam.x,y=cy*cam.zoom+cam.y,s=TW*cam.zoom;
    const bob=Math.sin(Date.now()/700+e.id*1.3)*s*.025,lift=-bob/(s*.025),shScale=1-lift*.12,shAlpha=.5-lift*.10;
    ctx.fillStyle='rgba(0,0,0,'+shAlpha.toFixed(3)+')';
    ctx.beginPath();ctx.ellipse(x,y+s*.18,s*.18*shScale,s*.06*shScale,0,0,TAU);ctx.fill();
    const key=e.type==='crawler'?'crawler':'sentinel';
    if(!drawIconTo(ctx,key,x,y+bob-s*.05,s*.52)){
        ctx.save();ctx.fillStyle=e.type==='crawler'?'#a855f7':'#cc2233';ctx.beginPath();ctx.arc(x,y-s*.1,s*.3,0,TAU);ctx.fill();ctx.restore();
    }
    if(e.frozen>0){
        ctx.save();ctx.globalAlpha=.45;ctx.fillStyle='#00d4ff';ctx.beginPath();ctx.arc(x,y-s*.08,s*.3,0,TAU);ctx.fill();ctx.restore();
        ctx.save();ctx.fillStyle='#bfefff';ctx.font=`${Math.floor(14*cam.zoom)}px Arial`;ctx.textAlign='center';ctx.fillText('❄',x+s*.22,y-s*.3);ctx.restore();
    }else if(e.stunned>0){
        ctx.save();ctx.fillStyle='#ffe97e';ctx.font=`${Math.floor(14*cam.zoom)}px Arial`;ctx.textAlign='center';ctx.fillText('⚡',x+s*.22,y-s*.3);ctx.restore();
    }
}
function drawHpBars(){
    enemies.forEach(e=>{
        if(!seen[e.q][e.r])return;
        const anim=enemyAnims[e.id];if(!anim)return;
        const cx=anim.x+(anim.tx-anim.x)*anim.prog,cy=anim.y+(anim.ty-anim.y)*anim.prog;
        const x=cx*cam.zoom+cam.x,y=cy*cam.zoom+cam.y,s=TW*cam.zoom;
        const barW=s*.55,barH=Math.max(2,s*.045),hp=Math.max(0,e.hp/e.maxHp);
        let color='#00ff00';if(hp<.5)color='#ffff00';if(hp<.25)color='#ff0000';
        ctx.fillStyle='rgba(0,0,0,0.7)';ctx.fillRect(x-barW/2,y-s*.42,barW,barH);
        ctx.fillStyle=color;ctx.fillRect(x-barW/2,y-s*.42,barW*hp,barH);
        ctx.strokeStyle='rgba(255,255,255,0.8)';ctx.lineWidth=1;ctx.strokeRect(x-barW/2,y-s*.42,barW,barH);
    });
}
function drawShotAnimations(){
    shotAnimations.forEach(a=>{
        a.progress+=.05;if(a.progress>=1)return;
        const z=cam.zoom;
        ctx.save();ctx.globalAlpha=1-a.progress;
        if(a.type==='solaris'){
            ctx.strokeStyle='#aaff44';ctx.lineWidth=4*z;ctx.shadowColor='#00ff00';ctx.shadowBlur=20*z;
            ctx.beginPath();ctx.moveTo(a.x1*z+cam.x,a.y1*z+cam.y);ctx.lineTo(a.x2*z+cam.x,a.y2*z+cam.y);ctx.stroke();
            ctx.strokeStyle='#ffffff';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(a.x1*z+cam.x,a.y1*z+cam.y);ctx.lineTo(a.x2*z+cam.x,a.y2*z+cam.y);ctx.stroke();
        }else if(a.type==='morozko'){
            ctx.strokeStyle=a.color;ctx.lineWidth=3*z;ctx.shadowColor=a.color;ctx.shadowBlur=12*z;
            ctx.beginPath();ctx.arc(a.x1*z+cam.x,a.y1*z+cam.y,a.progress*4*(TW/2)*z,0,TAU);ctx.stroke();
            ctx.fillStyle='rgba(190,240,255,0.8)';
            for(let i=0;i<6;i++){const ang=i/6*TAU+a.progress*2,rr=a.progress*3*(TW/2)*z;
                ctx.beginPath();ctx.arc(a.x1*z+cam.x+Math.cos(ang)*rr,a.y1*z+cam.y+Math.sin(ang)*rr*.6,3*z*(1-a.progress),0,TAU);ctx.fill();}
        }else if(a.type==='seraphim'){
            ctx.strokeStyle=a.color;ctx.lineWidth=3*z;ctx.shadowColor=a.color;ctx.shadowBlur=15*z;
            ctx.beginPath();ctx.moveTo(a.x1*z+cam.x,a.y1*z+cam.y);
            for(let i=1;i<=5;i++){const t=i/5;ctx.lineTo((a.x1+(a.x2-a.x1)*t+(Math.random()-.5)*20)*z+cam.x,(a.y1+(a.y2-a.y1)*t+(Math.random()-.5)*20)*z+cam.y);}
            ctx.stroke();
        }else{
            ctx.fillStyle=a.color;ctx.shadowColor=a.color;ctx.shadowBlur=14*z;
            ctx.beginPath();ctx.arc(a.x2*z+cam.x,a.y2*z+cam.y,26*(1-a.progress)*z,0,TAU);ctx.fill();
            ctx.strokeStyle=a.color;ctx.lineWidth=2.5*z;
            ctx.beginPath();ctx.moveTo(a.x1*z+cam.x,a.y1*z+cam.y);ctx.lineTo(a.x2*z+cam.x,a.y2*z+cam.y);ctx.stroke();
        }
        ctx.restore();
    });
    shotAnimations=shotAnimations.filter(a=>a.progress<1);
}
function drawParticles(){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;
        ctx.beginPath();ctx.arc(p.x*cam.zoom+cam.x,p.y*cam.zoom+cam.y,p.size*cam.zoom*p.life,0,TAU);ctx.fill();}
    ctx.restore();ctx.globalAlpha=1;
}
function drawFloatTexts(){
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    for(const f of floatTexts){
        ctx.globalAlpha=Math.max(0,f.life);
        ctx.font=`bold ${Math.floor(15*cam.zoom)}px Arial`;
        ctx.lineWidth=3*cam.zoom;ctx.strokeStyle='rgba(0,0,0,0.85)';ctx.lineJoin='round';
        const x=f.x*cam.zoom+cam.x,y=f.y*cam.zoom+cam.y-(1-f.life)*34*cam.zoom;
        ctx.strokeText(f.txt,x,y);ctx.fillStyle=f.color;ctx.fillText(f.txt,x,y);
    }
    ctx.restore();ctx.globalAlpha=1;
}
function render(){
    ctx.fillStyle='#0a0e1a';ctx.fillRect(0,0,cvs.width,cvs.height);
    if(fx.neb)ctx.drawImage(fx.neb,0,0);
    ctx.save();
    if(cam.shake>.2)ctx.translate((Math.random()-.5)*cam.shake,(Math.random()-.5)*cam.shake);
    const cells=[];
    for(let q=0;q<MAP_W;q++)for(let r=0;r<MAP_H;r++)if(seen[q][r])cells.push({q,r,d:q+r});
    cells.sort((a,b)=>a.d-b.d||a.q-b.q);
    for(const c of cells)drawTile(c.q,c.r);
    if(selectionMode)for(const key of reachableCells.keys()){const p=key.split(',');drawHighlight(+p[0],+p[1]);}
    if(hoveredCell&&selectionMode)drawHighlight(hoveredCell.q,hoveredCell.r);
    drawAoeArea();
    const ents=[];
    beacons.forEach(b=>ents.push({d:b.q+b.r,q:b.q,f:()=>drawBeacon(b)}));
    enemies.forEach(e=>{if(seen[e.q][e.r])ents.push({d:e.q+e.r,q:e.q,f:()=>drawEnemy(e)});});
    ents.sort((a,b)=>a.d-b.d||a.q-b.q);
    ents.forEach(e=>e.f());
    drawSelectionPath();drawAimLines();drawPlayer();drawAoeAttackButton();drawHpBars();drawShotAnimations();drawParticles();drawFloatTexts();
    ctx.restore();
    if(hurtT>0){ctx.fillStyle=`rgba(255,40,40,${(hurtT*.3).toFixed(3)})`;ctx.fillRect(0,0,cvs.width,cvs.height);}
    if(player.oxy<=0&&!gameOver){
        const p=.5+.5*Math.sin(Date.now()/300);
        ctx.save();ctx.strokeStyle=`rgba(126,231,255,${(.15+p*.25).toFixed(3)})`;ctx.lineWidth=10;
        ctx.strokeRect(5,5,cvs.width-10,cvs.height-10);ctx.restore();
    }
    if(fx.vig)ctx.drawImage(fx.vig,0,0);
}
function loop(ts){
    if(!lastTs)lastTs=ts;
    const dt=Math.min(100,ts-lastTs);lastTs=ts;
    if(playerAnim.active){
        playerAnim.progress+=dt/MS_PER_STEP;
        if(playerAnim.progress>=1){
            playerAnim.progress=0;playerAnim.currentStepIndex++;playSound('step');
            if(playerAnim.currentStepIndex>=playerAnim.path.length)finishMoveAnimation();
            else{const pp=getPlayerPos();spawnParticles((pp.x-cam.x)/cam.zoom,(pp.y-cam.y)/cam.zoom,'#9ab0c0',3,40);}
        }
    }
    for(const k in enemyAnims){
        const a=enemyAnims[k];
        if(a.prog<1){a.prog+=dt/MS_PER_HOP;if(a.prog>=1){a.x=a.tx;a.y=a.ty;if(a.queue.length){const n=a.queue.shift();a.tx=n.x;a.ty=n.y;a.prog=0;}else a.prog=1;}}
    }
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt/700;p.x+=p.vx*dt/1000;p.y+=p.vy*dt/1000;p.vy+=140*dt/1000;if(p.life<=0)particles.splice(i,1);}
    for(let i=floatTexts.length-1;i>=0;i--){floatTexts[i].life-=dt/1100;if(floatTexts[i].life<=0)floatTexts.splice(i,1);}
    hurtT=Math.max(0,hurtT-dt/600);
    cam.shake*=Math.pow(.001,dt/1000);
    render();updateDigPopup();updateAttackPopup();
    requestAnimationFrame(loop);
}
function updateMenuDifficulty(){document.getElementById('diff-label').textContent={easy:'Лёгкий',normal:'Нормальный',hard:'Сложный'}[difficulty];}
function zoomAt(f,cx,cy){const nz=Math.max(.5,Math.min(3,cam.zoom*f));cam.x=cx-(cx-cam.x)*(nz/cam.zoom);cam.y=cy-(cy-cam.y)*(nz/cam.zoom);cam.zoom=nz;}

// ===== ОБУЧЕНИЕ =====
const TUTORIAL_PAGES=[
    {
        title:'Цель миссии',
        sprite:'engine',
        html:`<p>Следуйте за маячками на карте и найдите <b>5 запчастей</b> для ремонта вашего корабля.</p>
              <p>Собрали все — ремонт, взлёт, следующая планета.</p>
              <p>Главное: <b>выжить</b>. Следите за параметрами здоровья.</p>`
    },
    {
        title:'Как ходить',
        sprite:'suit1',
        html:`<p>Кликните по <b>космонавту</b> — подсветятся клетки, куда можно дойти.</p>
              <p>Клик по клетке — шаг. Подсказка на линии покажет расход энергии.</p>
              <p><i>Колёсико мыши</i> — приближение.</p>
              <p><i>Зажать ЛКМ и тянуть</i> — двигать карту.</p>
              <p>Кнопка <b>«Завершить ход»</b> — враги сделают ход, силы восстановятся.</p>`
    },
    {
        title:'Параметры здоровья',
        sprite:'medkit',
        html:`<p><b>HP</b> — Здоровье. Укусы врагов и удушье снижают. На нуле — гибель. Восстанавливается +5 за ход, если рядом нет врага.</p>
              <p><b>O₂</b> — Кислород. Тратится каждый ход и от укусов. На нуле — удушье, но двигаться ещё можно.</p>
              <p><b>EN</b> — Энергия. Расходуется на шаги, раскопки, выстрелы. Частично восстанавливается каждый ход.</p>
              <p>Если враг вплотную — <b>кислород не восстанавливается</b>. Уходите или стреляйте.</p>`
    },
    {
        title:'Маячки и раскопки',
        sprite:'scanner',
        html:`<p>Розовый ромб с числом — <b>маячок</b>. Число показывает сколько ходов осталось до исчезновения.</p>
              <p>Встаньте на клетку маячка — появится кнопка <b>«Копать»</b>.</p>
              <p>3 попытки по 5 энергии.</p>
              <p>Добыча: части корабля, кристаллы, аптечки, бонусы (щит, бур, ботинки).</p>`
    },
    {
        title:'Бой',
        sprite:'sentinel',
        html:`<p><b>Ползучий гад</b> — быстрый, слабый, ходит на две клетки, преследует.</p>
              <p><b>Страж</b> — тяжёлый, стоит на месте, наносит больший урон. <b>Бластер его не берёт!</b></p>
              <p>Оружие: клик по иконке в нижней панели — прицел — клик по врагу — выстрел.</p>
              <p>Массовое (Морозко, Серафим): клик по оружию — кнопка <b>«Атаковать»</b> над космонавтом.</p>
              <p>После выстрела оружие перезаряжается (полоска под иконкой). <i>Правый клик / Esc</i> — отменить прицеливание.</p>`
    },
    {
        title:'Магазин CosmoNet',
        sprite:'xenonite',
        html:`<p>Магазин открывается после <b>завершения уровня</b>.</p>
              <p>Здесь вы можете обменять найденные кристаллы на полезные вещи.</p>
              <p>Сверху в разделах <b>Оружие / Здоровье / Защита</b> можно найти всё, что нужно для следующей планеты.</p>`
    },
    {
        title:'Прогресс',
        sprite:'nav_computer',
        html:`<p>Прогресс <b>автосохраняется</b> при переходе на новую планету.</p>
              <p>Или всегда можно сохраниться вручную через меню <b>☰</b> в правом верхнем углу.</p>
              <p>Удачи, исследователь. Космос ждёт.</p>`
    }
];

function openTutorial(){
    tutorialPage=0;
    tutorialOverlay.classList.add('active');
    renderTutorialPage();
}
function closeTutorial(){
    tutorialOverlay.classList.remove('active');
}
function renderTutorialPage(){
    const page=TUTORIAL_PAGES[tutorialPage];
    document.getElementById('tutorial-step').textContent=`Шаг ${tutorialPage+1} из ${TUTORIAL_PAGES.length}`;
    const spriteEl=document.getElementById('tutorial-sprite');
    if(iconsImg&&ICON_COORDS[page.sprite]){
        const [row,col]=ICON_COORDS[page.sprite];
        spriteEl.style.backgroundImage=`url('${ICONS_SHEET}')`;
        spriteEl.style.backgroundSize=`${160*ICONS_COLS}px ${160*ICONS_ROWS}px`;
        spriteEl.style.backgroundPosition=`-${col*160}px -${row*160}px`;
        spriteEl.style.display='block';
    }else{
        spriteEl.style.display='none';
    }
    document.getElementById('tutorial-text').innerHTML=`<h2>${page.title}</h2>${page.html}`;
    const dots=document.getElementById('tutorial-dots');
    dots.innerHTML='';
    for(let i=0;i<TUTORIAL_PAGES.length;i++){
        const d=document.createElement('div');
        d.className='tutorial-dot'+(i===tutorialPage?' active':'');
        dots.appendChild(d);
    }
    document.getElementById('tutorial-prev').disabled=(tutorialPage===0);
    const nextBtn=document.getElementById('tutorial-next');
    if(tutorialPage===TUTORIAL_PAGES.length-1){
        nextBtn.textContent='Закрыть';
    }else{
        nextBtn.textContent='Далее';
    }
}
function setupTutorial(){
    document.getElementById('tutorial-btn').onclick=openTutorial;
    document.getElementById('menu-tutorial').onclick=()=>{
        document.getElementById('menu-overlay').classList.remove('active');
        menuOpen=false;
        openTutorial();
    };
    document.getElementById('tutorial-close').onclick=closeTutorial;
    document.getElementById('tutorial-prev').onclick=()=>{
        if(tutorialPage>0){tutorialPage--;renderTutorialPage();}
    };
    document.getElementById('tutorial-next').onclick=()=>{
        if(tutorialPage<TUTORIAL_PAGES.length-1){tutorialPage++;renderTutorialPage();}
        else{closeTutorial();}
    };
    tutorialOverlay.addEventListener('click',e=>{
        if(e.target===tutorialOverlay)closeTutorial();
    });
}

// ===== НОВАЯ ИГРА =====
function setupNewGame(){
    document.getElementById('start-btn').onclick=()=>{
        document.getElementById('welcome').classList.add('hidden');
        newGameOverlay.classList.add('active');
    };
    document.getElementById('load-game-btn').onclick=()=>{
        const ok=loadGame();
        if(ok){
            newGameOverlay.classList.remove('active');
            initAudio();
        }
    };
    document.getElementById('new-game-btn').onclick=()=>{
        resetGameState();
        newGameOverlay.classList.remove('active');
        initAudio();
        updateUI();
    };
    document.getElementById('new-game-back').onclick=()=>{
        newGameOverlay.classList.remove('active');
        document.getElementById('welcome').classList.remove('hidden');
    };
}

function syncDev(){
    const g=id=>document.getElementById(id);
    g('dev-level').value=String(level);g('dev-diff').value=difficulty;
    g('dev-biome').value=String(lastBiomeIndex>=0?lastBiomeIndex:0);
    g('dev-suit').value=String(player.suit);
    g('dev-drill').checked=(player.tool===TOOLS.DRILL&&drillUses>0);
    g('dev-boots').checked=(player.boots&&bootsTurns>0);
    g('dev-shield').checked=(player.shield&&shieldTurns>0);
    g('dev-blaster').checked=!!player.weapons.blaster;g('dev-solaris').checked=!!player.weapons.solaris;
    g('dev-morozko').checked=!!player.weapons.morozko;g('dev-seraphim').checked=!!player.weapons.seraphim;
}
function toggleDev(){devOpen=!devOpen;devOverlay.classList.toggle('active',devOpen);if(devOpen){syncDev();showToast('🛠 Режим разработчика','success');}}
function applyDevLevel(n){
    level=n;gameOver=false;gameWon=false;
    player.q=12;player.r=12;player.hp=MAX_HP;player.shipParts=0;collectedParts=[];
    applyStartingResources();
    generateMap();digProg={};beacons=[];enemies=[];particles=[];shotAnimations=[];floatTexts=[];
    spawnBeacons();spawnEnemies();updateFog();
    const s=cellCenter(player.q,player.r);cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
    restartOverlay.classList.remove('show');
    showToast(`🛠 Уровень ${level}: ${currentBiome.name}`,'success');updateUI();
}
function applyDevBiome(idx){
    const oq=player.q,or_=player.r;lastBiomeIndex=idx;generateMap(idx);player.q=oq;player.r=or_;
    if(!map[player.q][player.r].pass)map[player.q][player.r]=TILES['T'+currentBiome.row+0];
    connectedSet=computeComponent();
    digProg={};beacons=[];enemies=[];particles=[];shotAnimations=[];floatTexts=[];
    spawnBeacons();spawnEnemies();updateFog();
    const s=cellCenter(player.q,player.r);cam.x=cvs.width/2-s.x*cam.zoom;cam.y=cvs.height/2-s.y*cam.zoom;
    showToast(`🛠 Планета: ${currentBiome.name}`,'success');updateUI();
}
function revealAllMap(){for(let q=0;q<MAP_W;q++)for(let r=0;r<MAP_H;r++)seen[q][r]=true;showToast('🗺️ Вся карта открыта','success');updateUI();}
function setupDev(){
    const g=id=>document.getElementById(id);
    const dl=g('dev-level');
    for(let i=1;i<=20;i++){const o=document.createElement('option');o.value=String(i);o.textContent='Уровень '+i;dl.appendChild(o);}
    dl.onchange=()=>applyDevLevel(+dl.value);
    g('dev-diff').onchange=()=>{difficulty=g('dev-diff').value;updateMenuDifficulty();updateUI();};
    const db=g('dev-biome');
    BIOMES.forEach((b,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=b.name;db.appendChild(o);});
    db.onchange=()=>applyDevBiome(+db.value);
    g('dev-suit').onchange=()=>{const v=+g('dev-suit').value;for(let i=1;i<=v;i++)player.suits[i]=true;player.suit=v;showToast('🥼 Скафандр: '+SUITS[v-1].name2,'success');updateUI();};
    g('dev-reveal').onclick=revealAllMap;
    g('dev-heal').onclick=()=>{player.hp=MAX_HP;player.oxy=MAX_OXY;player.en=MAX_EN;showToast('❤️ Полное восстановление','success');updateUI();};
    g('dev-supplies').onclick=()=>{player.cons.medkit+=5;player.cons.bar+=5;showToast('🎒 +5 аптечек и батончиков','success');updateUI();};
    g('dev-parts').onclick=()=>{
        const un=SHIP_PART_KEYS.filter(k=>!collectedParts.includes(k));
        if(!un.length){showToast('🔧 Все запчасти уже найдены','error');return;}
        collectedParts.push(un[0]);player.shipParts=collectedParts.length;
        if(player.shipParts>=SHIP_PARTS_NEEDED)pendingLevelComplete=true;
        showToast('🔧 Найдена запчасть: '+PART_NAMES[un[0]],'success');updateUI();
    };
    g('dev-shop').onclick=()=>showShop(gameWon);
    g('dev-drill').onchange=()=>{if(g('dev-drill').checked){player.tool=TOOLS.DRILL;drillUses=DRILL_MAX_USES;}else{player.tool=TOOLS.SHOVEL;drillUses=0;}updateUI();};
    g('dev-boots').onchange=()=>{if(g('dev-boots').checked){player.boots=true;bootsTurns=BONUS_DURATION;}else{player.boots=false;bootsTurns=0;}updateUI();};
    g('dev-shield').onchange=()=>{if(g('dev-shield').checked){player.shield=true;shieldTurns=BONUS_DURATION;playSound('shield');}else{player.shield=false;shieldTurns=0;}updateUI();};
    ['blaster','solaris','morozko','seraphim'].forEach(k=>{
        g('dev-'+k).onchange=()=>{const on=g('dev-'+k).checked;player.weapons[k]=on;if(on)player.weaponCooldowns[k]=0;else delete player.weaponCooldowns[k];updateUI();};
    });
    g('dev-add-crystals').onclick=()=>{totalCrystals+=1000;updateUI();showToast('🛠 +1000 кристаллов','success');};
    g('dev-close').onclick=()=>{devOpen=false;devOverlay.classList.remove('active');};
    window.addEventListener('keydown',e=>{
        if(e.repeat)return;
        if(e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.code==='KeyG'){e.preventDefault();toggleDev();return;}
        if(e.code==='Digit1')useMedkit();
        if(e.code==='Digit2')useBar();
        if(e.code==='Escape'){activeWeapon=null;selectionMode=false;reachableCells.clear();hoveredCell=null;updateUI();}
    });
}

function setupInput(){
    window.addEventListener('resize',resize);
    if(window.ResizeObserver){
        const bar=document.getElementById('bottom-bar');
        if(bar){
            let pending=0;
            new ResizeObserver(()=>{
                if(pending)return;
                pending=requestAnimationFrame(()=>{pending=0;resize();});
            }).observe(bar);
        }
    }
    cvs.addEventListener('wheel',e=>{e.preventDefault();const rect=cvs.getBoundingClientRect();zoomAt(e.deltaY>0?.9:1.1,e.clientX-rect.left,e.clientY-rect.top);},{passive:false});
    let moved=0;
    cvs.addEventListener('pointerdown',e=>{initAudio();cam.drag=true;cam.lx=e.clientX;cam.ly=e.clientY;moved=0;cvs.setPointerCapture(e.pointerId);});
    cvs.addEventListener('pointermove',e=>{
        if(cam.drag){const dx=e.clientX-cam.lx,dy=e.clientY-cam.ly;moved+=Math.abs(dx)+Math.abs(dy);cam.x+=dx;cam.y+=dy;cam.lx=e.clientX;cam.ly=e.clientY;}
        const rect=cvs.getBoundingClientRect(),h=p2c(e.clientX-rect.left,e.clientY-rect.top);
        if(inMap(h.q,h.r)){
            if(selectionMode&&reachableCells.has(`${h.q},${h.r}`))hoveredCell=h;
            else if(activeWeapon){const en=enemies.find(x=>x.q===h.q&&x.r===h.r&&seen[x.q][x.r]);hoveredCell=en?h:null;}
            else hoveredCell=null;
        }else hoveredCell=null;
    });
    const stop=()=>{cam.drag=false;};
    cvs.addEventListener('pointerup',e=>{
        stop();
        if(moved<6){
            if(menuOpen)return;
            if(artifactModal.style.display==='flex'||gameOver||gameWon||playerAnim.active)return;
            const rect=cvs.getBoundingClientRect(),mx=e.clientX,my=e.clientY;
            if(activeWeapon&&fx.aoeBtn){const b=fx.aoeBtn;if(mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h){shootWeapon(activeWeapon,null);return;}}
            const h=p2c(mx-rect.left,my-rect.top);
            if(!inMap(h.q,h.r))return;
            if(activeWeapon){
                const w=WEAPONS[activeWeapon];
                if(w.aoe){activeWeapon=null;hoveredCell=null;updateUI();}
                else{const en=enemies.find(x=>x.q===h.q&&x.r===h.r&&seen[x.q][x.r]);
                    if(en)shootWeapon(activeWeapon,en);else{activeWeapon=null;hoveredCell=null;updateUI();}}
                return;
            }
            if(h.q===player.q&&h.r===player.r){toggleSelectionMode();return;}
            if(selectionMode){
                if(reachableCells.has(`${h.q},${h.r}`))tryMoveToCell(h.q,h.r);
                else{selectionMode=false;reachableCells.clear();hoveredCell=null;}
            }
        }
    });
    cvs.addEventListener('contextmenu',e=>{e.preventDefault();activeWeapon=null;selectionMode=false;reachableCells.clear();hoveredCell=null;updateUI();});
    cvs.addEventListener('pointercancel',stop);
    document.getElementById('endTurnBtn').onclick=endTurn;
    document.getElementById('dig-popup-btn').onclick=dig;
    document.getElementById('modal-close-btn').onclick=closeArtifactModal;
    artifactModal.addEventListener('click',e=>{if(e.target===artifactModal)closeArtifactModal();});
    document.getElementById('med-icon').onclick=useMedkit;
    document.getElementById('bar-icon').onclick=useBar;
    soundBtn.onclick=()=>{soundOn=!soundOn;soundBtn.textContent=soundOn?'🔊':'🔇';soundBtn.classList.toggle('muted',!soundOn);if(soundOn)initAudio();};
    document.getElementById('menu-btn').onclick=()=>{menuOpen=true;document.getElementById('menu-overlay').classList.add('active');updateMenuDifficulty();};
    const mo=document.getElementById('menu-overlay');
    document.getElementById('menu-close').onclick=()=>{menuOpen=false;mo.classList.remove('active');};
    mo.addEventListener('click',e=>{if(e.target===mo){menuOpen=false;mo.classList.remove('active');}});
    document.getElementById('menu-save').onclick=()=>{saveGame();mo.classList.remove('active');menuOpen=false;};
    document.getElementById('menu-load').onclick=()=>{
        const ok=loadGame();
        if(ok){mo.classList.remove('active');menuOpen=false;}
    };
    document.getElementById('menu-difficulty').onclick=()=>{const d=['easy','normal','hard'];difficulty=d[(d.indexOf(difficulty)+1)%3];updateMenuDifficulty();updateUI();showToast('Сложность: '+{easy:'Лёгкий',normal:'Нормальный',hard:'Сложный'}[difficulty],'success');};
    restartBtn.onclick=()=>{if(gameWon){restartOverlay.classList.remove('show');playLaunchAnimation();}else location.reload();};
    shopBtn.onclick=()=>{if(gameWon){restartOverlay.classList.remove('show');showShop(true);}};
}
function iconBgCss(key,w,h){
    if(!iconsImg||!ICON_COORDS[key])return '';
    const [row,col]=ICON_COORDS[key];
    return `background-image:url('${ICONS_SHEET}');background-repeat:no-repeat;background-size:${w*ICONS_COLS}px ${h*ICONS_ROWS}px;background-position:-${col*w}px -${row*h}px;`;
}
function applyIconBg(el,key,w,h){const css=iconBgCss(key,w,h);if(css)el.style.cssText+=css;}
function setIconBg(id,key,w,h){const el=document.getElementById(id);if(el)applyIconBg(el,key,w,h);}
function updatePartsUI(){
    SHIP_PART_KEYS.forEach(k=>{
        const slot=document.getElementById('part-'+k);
        if(!slot)return;
        const found=collectedParts.includes(k);
        slot.className='part-slot '+(found?'found':'missing');
        slot.title=PART_NAMES[k]+(found?' — найдено ✓':' — не найдено');
        setIconBg('pi-'+k,k,34,34);
    });
    document.getElementById('ship-parts').textContent=player.shipParts+' / '+SHIP_PARTS_NEEDED;
}
function updateUI(){
    const hpPct=player.hp/MAX_HP;
    const hpBar=document.getElementById('hp-bar');
    hpBar.style.width=(hpPct*100)+'%';
    hpBar.style.background=hpPct>.5?'linear-gradient(180deg,#7eff9e,#00cc66 45%,#008844)':hpPct>.25?'linear-gradient(180deg,#ffe97e,#ffaa00 45%,#b36b00)':'linear-gradient(180deg,#ff8e8e,#ff3344 45%,#aa0011)';
    hpBar.style.boxShadow=hpPct>.5?'0 0 10px rgba(0,255,136,.6)':'0 0 10px rgba(255,60,60,.7)';
    document.getElementById('hp-text').textContent=player.hp+'/'+MAX_HP;
    const oxyBar=document.getElementById('oxy-bar');
    oxyBar.style.width=(player.oxy/MAX_OXY*100)+'%';
    oxyBar.style.background=player.oxy<=0?'linear-gradient(180deg,#ff8e8e,#ff3344)':(player.oxy<=10?'linear-gradient(180deg,#ffe97e,#ffaa00 45%,#b36b00)':'');
    document.getElementById('oxy-text').textContent=player.oxy+'/'+MAX_OXY;
    document.getElementById('en-bar').style.width=(player.en/MAX_EN*100)+'%';
    document.getElementById('en-text').textContent=player.en+'/'+MAX_EN;
    const vs=document.getElementById('vital-status'), vsec=document.getElementById('vitals-section');
    const suffocating=player.oxy<=0, threatened=isThreatened();
    if(suffocating){vs.className='vital-status danger';vs.textContent='⚠ УДУШЬЕ · −'+SUFFOCATE_DMG+' HP ЗА ХОД';vsec.classList.add('suffocating');}
    else if(threatened){vs.className='vital-status warn';vs.textContent='⚠ ПОД АТАКОЙ · РЕГЕН O₂ ВЫКЛ';vsec.classList.remove('suffocating');}
    else{vs.className='vital-status';vs.textContent='';vsec.classList.remove('suffocating');}
    document.getElementById('crystals').textContent=totalCrystals;
    document.getElementById('level-display').textContent='Уровень '+level;
    let cnt=0;for(let q=0;q<MAP_W;q++)for(let r=0;r<MAP_H;r++)if(seen[q][r])cnt++;
    document.getElementById('explored').textContent=Math.round(cnt/(MAP_W*MAP_H)*100)+'%';
    updatePartsUI();
    setIconBg('ui-shield','shield',38,38);setIconBg('ui-drill','drill',38,38);setIconBg('ui-boots','boots',38,38);
    setIconBg('ui-med','medkit',38,38);setIconBg('ui-bar','snack',38,38);
    document.getElementById('shield-bar').style.width=(shieldTurns/BONUS_DURATION*100)+'%';
    document.getElementById('drill-bar').style.width=(drillUses/DRILL_MAX_USES*100)+'%';
    document.getElementById('boots-bar').style.width=(bootsTurns/BONUS_DURATION*100)+'%';
    const si=document.getElementById('shield-icon'),di=document.getElementById('drill-icon'),bi=document.getElementById('boots-icon');
    si.className='tool-icon '+(player.shield&&shieldTurns>0?'active':'inactive');
    di.className='tool-icon '+(player.tool===TOOLS.DRILL&&drillUses>0?'active':'inactive');
    bi.className='tool-icon '+(player.boots&&bootsTurns>0?'active':'inactive');
    si.title=player.shield?`Щит: ${shieldTurns} ${turnsWord(shieldTurns)}`:'Энергетический щит (не активен)';
    di.title=player.tool===TOOLS.DRILL?`Бур: ${drillUses} раскопок`:'Плазменный бур (не активен)';
    bi.title=player.boots?`Ботинки: ${bootsTurns} ${turnsWord(bootsTurns)}`:'Грави-ботинки (не активны)';
    const mi=document.getElementById('med-icon'),bai=document.getElementById('bar-icon');
    mi.className='tool-icon '+(player.cons.medkit>0?'cons-ready':'inactive');
    bai.className='tool-icon '+(player.cons.bar>0?'cons-ready':'inactive');
    const mc=document.getElementById('med-count'),bc=document.getElementById('bar-count');
    mc.textContent=player.cons.medkit;mc.className='count-badge'+(player.cons.medkit>0?'':' zero');
    bc.textContent=player.cons.bar;bc.className='count-badge'+(player.cons.bar>0?'':' zero');
    mi.title=`Аптечка: ${player.cons.medkit} шт. Клик — применить (+50 HP). Хоткей: 1`;
    bai.title=`Батончик: ${player.cons.bar} шт. Клик — применить (+50 EN). Хоткей: 2`;
    const passN=neighbors(player.q,player.r).filter(n=>map[n.q][n.r].pass);
    const cheapest=passN.length?Math.min(...passN.map(n=>COST_EN*stepMult(n))):Infinity;
    const canStep=player.en>=cheapest;
    const hint=document.getElementById('end-turn-hint'), btn=document.getElementById('endTurnBtn');
    if(suffocating){hint.textContent='⚠️ УДУШЬЕ — уходи, шаги за энергию';hint.className='show danger';btn.classList.add('attention');}
    else if(!canStep){hint.textContent='⚠️ Недостаточно энергии для шага';hint.className='show';btn.classList.add('attention');}
    else{hint.className='';btn.classList.remove('attention');}
    updateWeaponsUI();
    if(devOpen)syncDev();
    if(shopOverlay.classList.contains('active'))renderShop();
}
function updateWeaponsUI(){
    const section=document.getElementById('weapons-section');if(!section)return;
    section.innerHTML='';
    for(const key in WEAPONS){
        const w=WEAPONS[key],owned=!!player.weapons[key];
        const slot=document.createElement('div');slot.className='tool-slot';
        const bar=document.createElement('div');bar.className='tool-bar';
        const fill=document.createElement('div');fill.className='tool-bar-fill';
        const cd=player.weaponCooldowns[key]||0;
        fill.style.width=(owned?((w.reload-cd)/w.reload)*100:0)+'%';
        fill.style.background=w.color;bar.appendChild(fill);
        const icon=document.createElement('div');icon.className='tool-icon';
        if(!owned){icon.classList.add('inactive');icon.title=`${w.name}\n${w.desc1} ${w.desc2}\nУрон: ${w.damage} | Радиус: ${w.range} ${cellsWord(w.range)}\nНе куплено (${w.price} 💎)`;}
        else if(cd>0){icon.classList.add('inactive');icon.title=`${w.name}\n${w.desc1} ${w.desc2}\nПерезарядка: ${cd}/${w.reload}`;}
        else if(activeWeapon===key){icon.classList.add('weapon-selected');icon.title=`${w.name}\nВыбрано — наведи на врага`;}
        else{icon.classList.add('weapon-ready');icon.title=`${w.name}\n${w.desc1} ${w.desc2}\nГотово к использованию`;}
        const inner=document.createElement('div');inner.className='ui-icon';
        if(iconsImg&&ICON_COORDS[w.icon])applyIconBg(inner,w.icon,38,38);
        else{inner.style.color=w.color;inner.style.display='flex';inner.style.alignItems='center';inner.style.justifyContent='center';inner.innerHTML=EFFECT_SVG[w.cat].replace('width="16" height="16"','width="26" height="26"');}
        icon.appendChild(inner);
        icon.addEventListener('click',ev=>{
            ev.stopPropagation();
            if(!owned){showToast(`🛒 Купите в магазине за ${w.price} 💎`,'error');return;}
            if(cd>0){showToast(`⏳ Перезарядка: ${cd} ${turnsWord(cd)}`,'error');return;}
            clearAttackReport();
            activeWeapon=activeWeapon===key?null:key;
            selectionMode=false;reachableCells.clear();hoveredCell=null;
            playSound('select');updateWeaponsUI();updateUI();
        });
        slot.appendChild(bar);slot.appendChild(icon);section.appendChild(slot);
    }
}

function showShop(fromEnd){shopFromEnd=!!fromEnd;shopCart.clear();shopWelcomeShown=true;shopFilter=null;shopOverlay.classList.add('active');renderShop();}
function closeShop(){shopOverlay.classList.remove('active');shopCart.clear();shopWelcomeShown=false;shopFilter=null;if(shopFromEnd)restartOverlay.classList.add('show');}
function shopItems(){
    const items=[];
    for(const k in WEAPONS){const w=WEAPONS[k];items.push({key:'w_'+k,tab:'weapon',kind:'weapon',ref:w,wKey:k,name1:w.name1,name2:w.name2,type:w.type,desc1:w.desc1,desc2:w.desc2,price:w.price,color:w.color,icon:w.icon,
        stats:[['dmg','#ff5a3c','УРОН:',String(w.damage)],['reload','#ffcc00','ПЕРЕЗАРЯДКА:',w.reload+' '+turnsWord(w.reload)],['range','#37c8f0','ДАЛЬНОСТЬ:',w.range+' '+cellsWord(w.range)],['eff',w.color,'ЭФФЕКТ:',w.special]]});}
    for(const k in CONSUMABLES){const c=CONSUMABLES[k];items.push({key:'c_'+k,tab:'health',kind:'cons',ref:c,consKey:k,name1:c.name1,name2:c.name2,type:c.type,desc1:c.desc1,desc2:c.desc2,price:c.price,color:c.color,icon:c.icon,
        stats:[['heal',c.color,'ЭФФЕКТ:',c.stat],['reload','#7eff9e','ПРИМЕНЕНИЕ:','мгновенно'],['shield','#9fb3c8','В НАЛИЧИИ:',String(player.cons[k])]]});}
    SUITS.forEach(s=>{items.push({key:'s_'+s.id,tab:'defense',kind:'suit',ref:s,suitId:s.id,name1:s.name1,name2:s.name2,type:s.type,desc1:s.desc1,desc2:s.desc2,price:s.price,color:s.color,icon:s.icon,level:s.level,
        stats:[['shield',s.color,'ЗАЩИТА:',s.armor>0?('−'+s.armor+'% урона'):'базовая'],['lock','#9fb3c8','ДОСТУП:',s.level<=1?'сразу':'с '+s.level+' уровня'],['eff',s.color,'ЭФФЕКТ:','броня скафандра']]});});
    return items;
}
function renderShop(){
    const tabs=[['weapon','ОРУЖИЕ'],['health','ЗДОРОВЬЕ'],['defense','ЗАЩИТА']];
    const tabsHtml=tabs.map(([k,l])=>`<button class="shop-tab ${shopFilter===k?'active':''}" data-cat="${k}">${l}</button>`).join('');
    const all=shopItems();
    const items=shopFilter&&!shopWelcomeShown?all.filter(i=>i.tab===shopFilter):[];
    const cards=items.map(it=>{
        let owned=false,active=false,locked=false,qty=shopCart.get(it.key)||0;
        if(it.kind==='weapon')owned=!!player.weapons[it.wKey];
        if(it.kind==='suit'){owned=!!player.suits[it.suitId];active=player.suit===it.suitId;locked=level<it.level;}
        const border=(owned||active)?'#00ff88':it.color;
        const imgCss=iconBgCss(it.icon,190,190);
        const imgHtml=imgCss?`<div class="shop-img" style="${imgCss}filter:drop-shadow(0 0 18px ${hexA(it.color,.55)});"></div>`
            :`<div class="shop-img" style="color:${it.color};display:flex;align-items:center;justify-content:center;">${STAT_SVG.shield}</div>`;
        const statsHtml=it.stats.map(([kind,col,lbl,val])=>{
            const svg=kind==='eff'?(EFFECT_SVG[it.ref.cat]||EFFECT_SVG.plasma):(STAT_SVG[kind]||STAT_SVG.shield);
            return `<div class="shop-stat"><span class="ico" style="color:${col}">${svg}</span><span class="lbl">${lbl}</span><span class="val">${val}</span></div>`;
        }).join('');
        let buyHtml;
        if(it.kind==='suit'&&active)buyHtml=`<button class="shop-buy owned" disabled>✓ АКТИВЕН</button>`;
        else if(owned)buyHtml=`<button class="shop-buy owned" disabled>✓ КУПЛЕНО</button>`;
        else if(locked)buyHtml=`<button class="shop-buy locked" disabled>С ${it.level} УРОВНЯ</button>`;
        else if(it.kind==='cons'){
            buyHtml=`<button class="shop-buy ${qty>0?'selected':''}" data-add="${it.key}" style="background:linear-gradient(180deg,${it.color},${hexA(it.color,.72)});">${qty>0?('В КОРЗИНЕ: '+qty):'КУПИТЬ'}</button>`+(qty>0?`<button class="shop-minus" data-sub="${it.key}">−</button>`:'');
        }else{
            buyHtml=`<button class="shop-buy ${qty>0?'selected':''}" data-add="${it.key}" style="background:linear-gradient(180deg,${it.color},${hexA(it.color,.72)});">${qty>0?'✓ В КОРЗИНЕ':'КУПИТЬ'}</button>`;
        }
        const priceHtml=it.price===0?'БЕСПЛАТНО':`<span class="ico" style="color:#37c8f0">${STAT_SVG.gem}</span>${it.price}`;
        return `<div class="shop-card ${qty>0?'selected':''} ${owned||active?'owned':''} ${locked?'locked':''}" style="border-color:${border};box-shadow:0 0 ${qty>0?34:22}px ${hexA(border,qty>0?.5:.25)};background:linear-gradient(180deg,${hexA(it.color,.12)},#0a0e1a 62%);">
            ${imgHtml}
            <div class="shop-name"><span class="nl">${it.name1}</span><span class="nl">${it.name2}</span></div>
            <div class="shop-type">${it.type}</div>
            <div class="shop-desc"><span class="dl">${it.desc1}</span><span class="dl">${it.desc2}</span></div>
            <div class="shop-stats">${statsHtml}</div>
            <div class="shop-price">${priceHtml}</div>
            <div class="shop-buyrow">${buyHtml}</div>
        </div>`;
    }).join('');
    let total=0,count=0;
    shopCart.forEach((q,k)=>{const it=all.find(i=>i.key===k);if(it){total+=it.price*q;count+=q;}});
    const canCheckout=count>0;
    const welcomeHtml=shopWelcomeShown?`<div class="shop-welcome">
        <div class="shop-welcome-card">
            <h2>Добро пожаловать в CosmoNet</h2>
            <div class="subtitle">ОРБИТАЛЬНАЯ ТОРГОВАЯ СТАНЦИЯ · СЕКТОР ${level}</div>
            <p>Приветствуем вас, исследователь! Вы можете обменять ваши кристаллы на любой товар, представленный на нашей витрине.</p>
            <p class="lore">«Мы доставим ваш заказ на любую планету через систему CosmoNet — быстрее, чем свет долетает до ближайшей звезды. Просто выберите товар, оформите заказ, и наш грузовой дрон уже летит к вам.»</p>
            <p>В каталоге: оружие ближнего и дальнего боя, полевые аптечки, энергетические батончики и бронированные скафандры для выживания в самых суровых условиях.</p>
            <button class="cta" id="welcome-go">Перейти к витрине →</button>
        </div>
    </div>`:'';
    shopOverlay.innerHTML=`
        <div class="shop-header">
            <button class="shop-back" id="shop-back" title="Назад">‹</button>
            <div class="shop-title">Магазин</div>
            <div class="shop-tabs">${tabsHtml}</div>
            <div class="shop-wallet"><span class="shop-credits">💎 ${totalCrystals}</span><span class="shop-level">УР. ${level}</span></div>
        </div>
        <div class="shop-body">
            ${welcomeHtml}
            ${cards?`<div class="shop-row">${cards}</div>`:''}
        </div>
        <div class="shop-footer">
            <div class="shop-selected">Выбрано: ${count}</div>
            <div class="shop-total">Итого: ${total} 💎</div>
            <button class="shop-checkout" id="shop-checkout" ${canCheckout?'':'disabled'}>Оформить заказ</button>
        </div>`;
    shopOverlay.querySelector('#shop-back').onclick=closeShop;
    shopOverlay.querySelectorAll('.shop-tab').forEach(b=>{
        b.onclick=()=>{
            shopFilter=b.dataset.cat;
            shopWelcomeShown=false;
            renderShop();
        };
    });
    const wg=document.getElementById('welcome-go');
    if(wg)wg.onclick=()=>{shopWelcomeShown=false;if(!shopFilter)shopFilter='weapon';renderShop();};
    shopOverlay.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{
        const k=b.dataset.add,it=all.find(i=>i.key===k);
        const cur=shopCart.get(k)||0;
        if(it.kind==='cons'){if(cur<9)shopCart.set(k,cur+1);}
        else shopCart.set(k,cur>0?0:1);
        if(shopCart.get(k)===0)shopCart.delete(k);
        playSound('select');renderShop();
    });
    shopOverlay.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{
        const k=b.dataset.sub,cur=shopCart.get(k)||0;
        if(cur<=1)shopCart.delete(k);else shopCart.set(k,cur-1);
        renderShop();
    });
    shopOverlay.querySelector('#shop-checkout').onclick=()=>{
        if(count===0)return;
        if(total>totalCrystals){
            showToast('⚠️ Недостаточно средств','error');
            return;
        }
        totalCrystals-=total;let n=0;
        shopCart.forEach((q,k)=>{
            const it=all.find(i=>i.key===k);if(!it)return;n+=q;
            if(it.kind==='weapon'){player.weapons[it.wKey]=true;player.weaponCooldowns[it.wKey]=0;}
            else if(it.kind==='cons'){player.cons[it.consKey]+=q;}
            else if(it.kind==='suit'){player.suits[it.suitId]=true;player.suit=Math.max(player.suit,it.suitId);}
        });
        shopCart.clear();playSound('buy');
        showToast(`🛒 Куплено: ${n} ${plural(n,'предмет','предмета','предметов')}`,'success');
        renderShop();updateUI();
    };
}

// ===== РАЗМЕР ПОД ЭКРАН =====
function resize(){
    const rect=cvs.getBoundingClientRect();
    const w=Math.max(1,Math.floor(rect.width));
    const h=Math.max(1,Math.floor(rect.height));
    if(cvs.width!==w||cvs.height!==h){
        cvs.width=w;cvs.height=h;
        buildAtmosphere();
    }
    const p=cellCenter(player.q,player.r);
    cam.x=cvs.width/2-p.x*cam.zoom;cam.y=cvs.height/2-p.y*cam.zoom;
}
window.onload=init;
