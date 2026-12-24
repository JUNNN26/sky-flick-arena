(function(){
'use strict';

// Canvas setup
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 960;
canvas.height = 540;

// Global vars
let state = null;
let paused = false;
let lastTimestamp = null;
let audioCtx = null;

// UI elements
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudTime = document.getElementById('hud-time');
const hudLevel = document.getElementById('hud-level');
const hudAcc = document.getElementById('hud-acc');
const screenStart = document.getElementById('screen-start');
const screenEnd = document.getElementById('screen-end');
const playerNameInput = document.getElementById('player-name');
const btnStart = document.getElementById('btn-start');
const btnAgain = document.getElementById('btn-again');
const btnMenu = document.getElementById('btn-menu');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const finalScore = document.getElementById('final-score');
const finalRank = document.getElementById('final-rank');
const finalStats = document.getElementById('final-stats');
const leaderboardEl = document.getElementById('leaderboard');

// Helpers
function clamp(v, max){ return v>max?max:v; }
function getMousePos(e){
  const rect = canvas.getBoundingClientRect();
  const sx = canvas.width/rect.width;
  const sy = canvas.height/rect.height;
  return {
    x: (e.clientX-rect.left)*sx,
    y: (e.clientY-rect.top)*sy
  };
}
function playBeep(kind){
  if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const freqMap = {normal:440, fast:660, gold:880, bomb:220};
  osc.frequency.value = freqMap[kind]||440;
  osc.type = 'sine';
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  osc.start();
  osc.stop(audioCtx.currentTime+0.1);
}
function rankFor(score){
  if(score>=2000) return 'S';
  if(score>=1500) return 'A';
  if(score>=1000) return 'B';
  if(score>=500) return 'C';
  return 'D';
}
function addScore(list,name,score){
  const newList = list.slice();
  newList.push({name,score});
  newList.sort((a,b)=>b.score-a.score);
  return newList.slice(0,10);
}
function accuracy(state){
  return state.shots>0 ? (state.hits/state.shots)*100 : 0;
}

// HUD
function updateHUD(){
  if(!state) return;
  hudScore.textContent = state.score;
  hudCombo.textContent = state.combo>1 ? 'x'+state.combo : '';
  hudTime.textContent = Math.ceil(state.timeLeft);
  hudLevel.textContent = state.level;
  hudAcc.textContent = accuracy(state).toFixed(1)+'%';
}

// Rendering helpers
const clouds = [];
for(let i=0;i<8;i++){
  clouds.push({
    x: Math.random()*960,
    y: Math.random()*200,
    speed: 20+Math.random()*30,
    size: 24+Math.random()*36
  });
}
const particles = [];
const popups = [];

function drawSky(){
  const grad = ctx.createLinearGradient(0,0,0,540);
  grad.addColorStop(0,'#87ceeb');
  grad.addColorStop(1,'#b0e0e6');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,960,540);
}
function drawClouds(dt){
  clouds.forEach(c=>{
    c.x += c.speed*dt;
    if(c.x- c.size > 960) c.x = -c.size;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(c.x,c.y,c.size,0,Math.PI*2);
    ctx.fill();
  });
}
function drawTargets(){
  if(!state) return;
  state.targets.forEach(t=>{
    const {x,y,r,kind,ttl,maxTtl} = t;
    // outer white
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    // middle kind color
    const colorMap = {
      normal:'#22d3ee',
      fast:'#a78bfa',
      gold:'#fbbf24',
      bomb:'#dc2626'
    };
    ctx.fillStyle = colorMap[kind]||'#22d3ee';
    ctx.beginPath(); ctx.arc(x,y,r*0.7,0,Math.PI*2); ctx.fill();
    // inner white
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x,y,r*0.2,0,Math.PI*2); ctx.fill();
    // ttl arc
    const angle = (1-ttl/maxTtl)*Math.PI*2;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x,y,r+4, -Math.PI/2, -Math.PI/2+angle);
    ctx.stroke();
    // special visuals
    if(kind==='bomb'){
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x-r*0.5,y-r*0.5);
      ctx.lineTo(x+r*0.5,y+r*0.5);
      ctx.moveTo(x+r*0.5,y-r*0.5);
      ctx.lineTo(x-r*0.5,y+r*0.5);
      ctx.stroke();
    }
    if(kind==='gold'){
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x,y,r*0.7,0,Math.PI*2); ctx.stroke();
      ctx.shadowBlur = 0;
    }
  });
}
function drawCrosshair(mx,my){
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mx-10,my); ctx.lineTo(mx+10,my);
  ctx.moveTo(mx,my-10); ctx.lineTo(mx,my+10);
  ctx.stroke();
}
function drawParticles(dt){
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.life-=dt;
    if(p.life<=0){ particles.splice(i,1); continue; }
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.life/p.maxLife;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill();
    ctx.globalAlpha = 1;
    p.x+=p.vx*dt; p.y+=p.vy*dt;
  }
}
function drawPopups(dt){
  for(let i=popups.length-1;i>=0;i--){
    const p=popups[i];
    p.life-=dt;
    if(p.life<=0){ popups.splice(i,1); continue; }
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = p.life/p.maxLife;
    ctx.font = '20px sans-serif';
    ctx.fillText(p.text, p.x, p.y - (1-p.life/p.maxLife)*30);
    ctx.globalAlpha = 1;
  }
}
function render(){
  const now = performance.now();
  const dt = lastTimestamp? (now-lastTimestamp)/1000 : 0;
  lastTimestamp = now;
  ctx.clearRect(0,0,960,540);
  drawSky();
  drawClouds(dt);
  drawTargets();
  drawParticles(dt);
  drawPopups(dt);
  // crosshair follows mouse (store last mouse pos)
  if(lastMouse){ drawCrosshair(lastMouse.x,lastMouse.y); }
}

// Game flow
function startGame(){
  state = window.SkyFlickLogic.createGame(Date.now()%2147483647);
  state.running = true;
  paused = false;
  screenStart.style.display = 'none';
  screenEnd.style.display = 'none';
  updateHUD();
}
function endGame(){
  if(!state) return;
  state.finished = true;
  screenEnd.removeAttribute('hidden'); screenEnd.style.display='flex';
  finalScore.textContent = state.score;
  finalRank.textContent = rankFor(state.score);
  finalStats.textContent = `Hits: ${state.hits}  Shots: ${state.shots}  Accuracy: ${accuracy(state).toFixed(1)}%  Best Combo: ${state.bestCombo}`;
  // leaderboard
  const name = playerNameInput.value.trim()||'Anonymous';
  const stored = JSON.parse(localStorage.getItem('skyflick-leaderboard')||'[]');
  const updated = addScore(stored,name,state.score);
  localStorage.setItem('skyflick-leaderboard',JSON.stringify(updated));
  // render list
  leaderboardEl.innerHTML = '';
  updated.forEach(entry=>{
    const li=document.createElement('li');
    li.textContent = `${entry.name} — ${entry.score}`;
    leaderboardEl.appendChild(li);
  });
  state = null;
}

// Input handling
let lastMouse = null;
canvas.addEventListener('pointerdown',e=>{
  const pos = getMousePos(e);
  lastMouse = pos;
  if(state && state.running && !paused){
    const res = window.SkyFlickLogic.shoot(state,pos.x,pos.y);
    // popup
    popups.push({
      text: `+${res.points}`,
      x: pos.x,
      y: pos.y,
      life: 1,
      maxLife:1
    });
    // particles
    for(let i=0;i<8;i++){
      const angle = Math.random()*Math.PI*2;
      particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle)*100,
        vy: Math.sin(angle)*100,
        life: 0.5,
        maxLife:0.5,
        size: 2+Math.random()*2,
        color: '#fff'
      });
    }
    playBeep(res.kind);
    updateHUD();
  }
});
canvas.addEventListener('pointermove',e=>{
  lastMouse = getMousePos(e);
});
document.addEventListener('keydown',e=>{
  if(e.code==='Space'){
    e.preventDefault();
    if(state && state.running){
      paused = !paused;
    }
  }else if(e.code==='KeyR'){
    e.preventDefault();
    // reset to menu
    state = null;
    paused = false;
    screenStart.removeAttribute('hidden'); screenStart.style.display='flex';
    screenEnd.style.display = 'none';
  }
});

// Buttons
btnStart.addEventListener('click',startGame);
btnAgain.addEventListener('click',startGame);
btnMenu.addEventListener('click',()=>{
  state = null;
  paused = false;
  screenStart.removeAttribute('hidden'); screenStart.style.display='flex';
  screenEnd.style.display = 'none';
});
btnPause.addEventListener('click',()=>{ if(state && state.running) paused=!paused; });
btnReset.addEventListener('click',()=>{ 
  state = null; paused = false; 
  screenStart.removeAttribute('hidden'); screenStart.style.display='flex'; 
  screenEnd.style.display = 'none'; 
});

// Main loop
function loop(timestamp){
  if(!lastTimestamp) lastTimestamp = timestamp;
  const dt = Math.min((timestamp - lastTimestamp)/1000, 0.05);
  lastTimestamp = timestamp;
  if(state && state.running && !paused){
    window.SkyFlickLogic.tick(state, dt, 960, 540);
    if(state.finished){
      endGame();
    }
    updateHUD();
  }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Expose API
window.__skyflick = {
  getState:()=>state,
  start: startGame
};

})();
