const $ = selector => document.querySelector(selector);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const edit = $('#edit');
const stage = $('.stage');
const links = Array.from(document.querySelectorAll('.link'));
const portraitMode = matchMedia('(max-aspect-ratio:1/1)');
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = t => t*t*(3-2*t);
const drop = 6.19;
const root = document.documentElement;
let entrance = root.classList.contains('prelude') ? Infinity : -Infinity;

function startEntrance() {
  if (!root.classList.contains('prelude')) return;
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const assets = Promise.allSettled([$('#avatar').decode(),document.fonts.ready]);
  const painted = new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const mark = painted.then(()=>wait(360));
  Promise.all([mark,wait(880),Promise.race([assets,wait(1700)])]).then(()=>requestAnimationFrame(()=>{
    if (!root.classList.contains('prelude') || reduce.matches) return;
    entrance = performance.now();
    root.classList.add('unveiling');
    setTimeout(()=>root.classList.remove('prelude','unveiling'),1900);
  }));
}

for (const image of document.querySelectorAll('#avatar, .wing img')) {
  function retry() {
    image.removeEventListener('error',retry);
    image.addEventListener('error',()=>{
      if (image.id==='avatar') {
        image.classList.add('backup');
        image.src='avatars/current_avatar.jpg';
      } else {
        $('.wings').hidden=true;
      }
    },{once:true});
    image.src=image.getAttribute('src')+'?retry=1';
  }
  image.addEventListener('error',retry);
  if (image.complete&&!image.naturalWidth) retry();
}

const glyphs = [
  ['..#######..','.#########.','###########','###.....###','###........','###........','###........','###.....###','###########','.#########.','..#######..'],
  ['..#######..','.#########.','###########','###.....###','###.....###','###.....###','###.....###','###.....###','###########','.#########.','..#######..'],
  ['###########','###########','###########','....###....','....###....','....###....','....###....','....###....','....###....','....###....','....###....'],
  ['###.....###','###....####','###...####.','###..####..','###.####...','#######....','########...','###..####..','###...####.','###....####','###.....###'],
  ['....####....','...######...','...######...','..###..###..','..###..###..','.###....###.','.##########.','.##########.','####....####','###......###','###......###']
];

function dotName() {
  const heading = $('h1');
  const canvas = $('#nickname');
  const ctx = canvas.getContext('2d');
  const dots = [];
  let columns = 0;
  for (const glyph of glyphs) {
    glyph.forEach((line,y) => [...line].forEach((bit,x) => {
      if (bit === '#') dots.push({x:columns+x+.5,y:y+.5,dx:0,dy:0,vx:0,vy:0,seed:Math.random()});
    }));
    columns += glyph[0].length+1.75;
  }
  columns -= 1.75;
  let sx, sy, pixel, width, height, hold;
  let pointer = null;
  let touch = null;
  let settleBy = 0;
  let dirty = true;
  function resize() {
    const dpr = Math.min(3,Math.max(1.5,devicePixelRatio));
    canvas.width = Math.round(canvas.clientWidth*dpr);
    canvas.height = Math.round(canvas.clientHeight*dpr);
    width = canvas.width;
    height = canvas.height;
    sx = heading.clientWidth*dpr/columns;
    sy = heading.clientHeight*dpr/11;
    pixel = Math.min(sx,sy);
    dirty = true;
  }
  resize();
  new ResizeObserver(resize).observe(heading);
  function point(e) {
    const bounds = heading.getBoundingClientRect();
    return {x:(e.clientX-bounds.left)*columns/bounds.width,y:(e.clientY-bounds.top)*11/bounds.height};
  }
  function stop() {
    clearTimeout(hold);
    settleBy = performance.now()+800;
    pointer = null;
    touch = null;
  }
  heading.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.pointerType==='mouse') return;
    heading.setPointerCapture(e.pointerId);
    touch = point(e);
    hold = setTimeout(()=>{pointer=touch},280);
  });
  heading.addEventListener('pointermove',e=>{
    if (!e.isPrimary) return;
    if (e.pointerType==='mouse') pointer = point(e);
    else if (touch) {
      touch=point(e);
      if (pointer) pointer=touch;
    }
  });
  heading.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse') pointer=point(e)});
  heading.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse') stop()});
  heading.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') stop()});
  for (const event of ['pointercancel','lostpointercapture','focusout']) heading.addEventListener(event,stop);
  heading.addEventListener('contextmenu',e=>e.preventDefault());
  heading.addEventListener('keydown',e=>{
    if (e.code==='Space'||e.key==='Enter') {
      e.preventDefault();
      pointer={x:columns*.5,y:5.5};
    }
  });
  heading.addEventListener('keyup',stop);
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
  let assembled = false;
  return (time,dt,elapsed) => {
    if (elapsed<0 || (assembled && !dirty && !pointer)) return;
    assembled = elapsed>=1.32;
    dirty = false;
    ctx.clearRect(0,0,width,height);
    const gradient = ctx.createLinearGradient(0,height/2-5.5*sy,0,height/2+5.5*sy);
    gradient.addColorStop(0,'#050505');
    gradient.addColorStop(.68,'#0c0c0c');
    gradient.addColorStop(1,'#444');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    const step = Math.min(2,dt*60);
    const settled = !pointer && performance.now()>=settleBy;
    for (const p of dots) {
      let tx=0, ty=0, effect=0;
      if (pointer) {
        const dx=p.x-pointer.x, dy=p.y-pointer.y;
        const distance=Math.hypot(dx,dy);
        effect=smooth(clamp(1-distance/17));
        const direction=Math.atan2(dy,dx)+2.9*(p.seed-.5)+.26*Math.sin(3*time+p.x);
        const offset=effect*(5+8*p.seed)*(reduce.matches ? .24 : 1);
        tx=Math.cos(direction)*offset;
        ty=Math.sin(direction)*offset*.64;
      }
      const damping = Math.pow(.72,step);
      p.vx=(p.vx+(tx-p.dx)*.091*step)*damping;
      p.vy=(p.vy+(ty-p.dy)*.091*step)*damping;
      p.dx+=p.vx*step;
      p.dy+=p.vy*step;
      if (!settled && Math.abs(p.dx)+Math.abs(p.dy)+Math.abs(p.vx)+Math.abs(p.vy)>.005) dirty = true;
      else if (!pointer) p.dx=p.dy=p.vx=p.vy=0;
      let radius=pixel*(.443-.046*Math.pow(p.y/11,3))*(1-.36*effect);
      let x=width/2+(p.x-columns*.5+p.dx)*sx, y=height/2+(p.y-5.5+p.dy)*sy;
      if (!assembled) {
        const progress = clamp((elapsed-.15-.31*Math.abs(p.x/columns-.5)*2-.19*p.seed)/.65);
        if (!progress) continue;
        const flight = (1-progress)**3;
        x+=(width/2-x)*flight+Math.sin(Math.PI*progress)*sx*4*Math.sin(p.seed*13);
        y+=(height*.05-y)*flight+Math.sin(Math.PI*progress)*sy*(p.seed*9-4);
        radius*=smooth(clamp(progress*1.5));
      }
      ctx.moveTo(x+radius,y);
      ctx.arc(x,y,radius,0,Math.PI*2);
    }
    ctx.fill();
    heading.classList.add('ready');
  };
}

function atmosphere() {
  const canvas = $('#dust');
  const ctx = canvas.getContext('2d');
  let width,height,lastTime=-1;
  function resize() {
    lastTime=-1;
    width = innerWidth;
    height = innerHeight;
    const dpr = Math.min(devicePixelRatio,1.25);
    canvas.width = width*dpr;
    canvas.height = height*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  window.addEventListener('resize',resize);
  const dust = Array.from({length:165},()=>({
    x:Math.random(),y:Math.random(),size:Math.random()**3,phase:Math.random()*6.28
  }));
  return (time,age) => {
    if (time>=lastTime && time-lastTime < (age>=0 && age<3 ? .016 : .04)) return;
    lastTime=time;
    ctx.clearRect(0,0,width,height);
    const scale=Math.min(width,height)/930;
    for (let i=0;i<dust.length;i++) {
      const p=dust[i];
      const x=p.x*width+Math.sin(p.phase+time*.48)*12;
      const y=(p.y*height+time*(2+9*p.size))%height;
      const r=(.6+p.size*1.14)*Math.max(.67,scale);
      ctx.fillStyle=i%4===1?'#fff':'#141414';
      ctx.globalAlpha=.23+.19*Math.sin(p.phase+time);
      ctx.beginPath();
      ctx.arc(x,y,r,0,2*Math.PI);
      ctx.fill();
    }
    if (age<0 || age>4 || reduce.matches) return;
    for (let i=0;i<96;i++) {
      const p=dust[i];
      const t=age*.86-p.phase*.04;
      if(t<=0) continue;
      const x=width*.5+(i%2?1:-1)*(.16+.51*p.x)*(1-Math.exp(-3*t))*width;
      const y=height*(.4-(.64*p.y-.12)*(1-Math.exp(-2*t))+.062*t*t);
      const r=(.9+p.size*4)*scale;
      ctx.globalAlpha=clamp(1-t/3)*.95;
      ctx.fillStyle=i%6?'white':'#666';
      ctx.beginPath();
      ctx.ellipse(x,y,r*1.8,r*(.3+.23*Math.cos(time*5+p.x)),t*2+p.phase,0,Math.PI*2);
      ctx.fill();
    }
  };
}

const wings = $('.wings');
let previousSpread,previousTime;
function reveal(position,time) {
  const age=position-drop;
  const opening=clamp((age+.015)/.74);
  const spread=(1-Math.pow(1-opening,3))*smooth(clamp((14.65-position)/1.2));
  if (previousSpread===spread && (!spread||time===previousTime)) return;
  previousTime=time;
  previousSpread=spread;
  const amount=reduce.matches ? 1 : spread;
  const lift=(portraitMode.matches?-30:5.5)+29*(1-amount)
    -(reduce.matches ? 0 : 3.5*Math.sin(opening*Math.PI)+1.3*Math.sin(time*1.72));
  stage.classList.toggle('unfold',!wings.hidden&&(reduce.matches||spread>0));
  wings.style.setProperty('--spread',reduce.matches ? 1 : clamp(spread*1.8));
  wings.style.setProperty('--fold',(-62*(1-amount))+'deg');
  wings.style.setProperty('--lift',lift+'deg');
  wings.style.setProperty('--light',1+.27*(1-amount));
}

const line = $('#phrase>span');
const motto = line.textContent;
const cues = [
  {at:1.445,words:['In']},
  {at:1.645,words:['In','that']},
  {at:1.915,words:['In','that','case…']},
  {at:4.435,words:['I']},
  {at:4.82,words:['I','want']},
  {at:5.6,words:['I','want','wings']}
];
let currentCue;
let frameInterval=1/60;
let clock=0;

function syncPhrase(position) {
  // Pick the nearest frame to each onset instead of always waiting for the next frame.
  if (!edit.paused && !edit.seeking && edit.readyState>=3) {
    position+=.5*frameInterval*edit.playbackRate;
  }
  const speaking=audible && !song && !edit.muted && !mediaFailed && position<drop;
  const cue=speaking ? cues.findLast(c=>c.at<=position) : undefined;
  if (cue===currentCue) return;
  currentCue=cue;
  if (!cue) {
    line.className='restored';
    line.lang='ru';
    line.textContent=motto;
    return;
  }
  line.className='spoken';
  line.lang='en';
  if (line.firstElementChild?.textContent!==cue.words[0]) line.replaceChildren();
  while (line.childElementCount>cue.words.length) line.lastElementChild.remove();
  for (const word of cue.words.slice(line.childElementCount)) {
    const span=document.createElement('span');
    span.textContent=line.childElementCount ? ' '+word : word;
    line.append(span);
  }
}

let noticeTimer;
const notice=$('.notice');
function notify(message, manual=false) {
  clearTimeout(noticeTimer);
  notice.hidden=true;
  notice.classList.toggle('manual',manual);
  notice.querySelector('span').textContent=message;
  const input=notice.querySelector('input');
  input.hidden=!manual;
  void notice.offsetWidth;
  notice.hidden=false;
  if (manual) {
    input.value=$('#delta').dataset.id;
    input.focus();
    input.select();
  } else noticeTimer=setTimeout(()=>{notice.hidden=true},1700);
}
document.addEventListener('keydown',e=>{if(e.key==='Escape') notice.hidden=true});
document.addEventListener('pointerdown',e=>{if(!notice.contains(e.target)) notice.hidden=true});
$('#delta').addEventListener('click',async e=>{
  const id=e.currentTarget.dataset.id;
  try {
    await navigator.clipboard.writeText(id);
    notify('ID Delta Force скопирован');
  } catch {
    notify('Скопируй ID Delta Force вручную',true);
  }
});
for (const link of links.filter(el=>el.href)) {
  link.addEventListener('click',()=>notify('Перенаправляем в '+link.querySelector('span').textContent));
}

function birthday() {
  const date=new Date();
  if (date.getMonth()!==5||date.getDate()!==26) return null;
  const age=date.getFullYear()-2011;
  const ending={one:'год',few:'года',many:'лет'}[new Intl.PluralRules('ru').select(age)];
  $('#age').textContent='Сегодня мне исполнилось '+age+' '+ending+'!';
  const cake=$('#birthday');
  cake.hidden=false;
  cake.addEventListener('click',()=>cake.setAttribute('aria-expanded',String(cake.getAttribute('aria-expanded')!=='true')));
  const song=new Audio();
  song.preload='none';
  song.loop=true;
  song.volume=.35;
  song.src='happy.mp3';
  return song;
}

const song=birthday();
const sound=$('#sound');
let startedWithSound=false;
let playing=!reduce.matches;
let audible=false;
let freeTime=0;
let mediaFailed=false;

function control(button,active,label) {
  button.setAttribute('aria-pressed',String(active));
  button.setAttribute('aria-label',label);
  button.title=label;
}
function syncControls() {
  control(sound,audible,audible?'Выключить звук':'Включить звук');
  document.body.style.setProperty('--motion',playing?'running':'paused');
}
function runMedia() {
  syncControls();
  edit.muted=!audible||!!song;
  syncPhrase(edit.currentTime);
  if (!playing || document.hidden) {
    edit.pause();
    song?.pause();
    return;
  }
  if (!mediaFailed) edit.play().catch(error=>{
    if (error.name==='AbortError') return;
    if (error.name==='NotAllowedError') {
      playing=false;
      audible=false;
      runMedia();
    } else {
      mediaFailed=true;
      syncPhrase(0);
      edit.hidden=true;
      if (!song) sound.hidden=true;
      console.error('Видео недоступно',error);
    }
  });
  if (song && audible) song.play().catch(error=>{
    if (error.name==='AbortError') return;
    audible=false;
    syncControls();
    notify('Не удалось включить звук');
  });
  else song?.pause();
}
sound.addEventListener('click',()=>{
  audible=!audible;
  if (audible && !startedWithSound && !song) edit.currentTime=0;
  playing=audible||!reduce.matches;
  runMedia();
});
for (const event of ['playing','volumechange','seeked','ratechange','pause']) {
  edit.addEventListener(event,()=>{
    if (!edit.muted && !edit.paused) startedWithSound=true;
    syncPhrase(edit.currentTime);
  });
}
// Some WebKit builds seek to zero at the loop boundary and leave the element paused.
edit.addEventListener('seeked',()=>{
  if (playing && !document.hidden && edit.loop && edit.paused) runMedia();
});
document.addEventListener('visibilitychange',runMedia);
reduce.addEventListener('change',()=>{
  if (reduce.matches) root.classList.remove('prelude','unveiling');
  playing=audible||!reduce.matches;
  previousSpread=undefined;
  runMedia();
});
document.addEventListener('keydown',e=>{
  if (e.target!==document.body || e.repeat) return;
  if (e.code==='Space'||e.key==='Enter') {
    e.preventDefault();
    if(!sound.hidden) sound.click();
  }
});
$('.controls').hidden=false;
runMedia();

let aimX=0,aimY=0,dx=0,dy=0;
window.addEventListener('pointermove',e=>{
  if (e.pointerType!=='mouse'||reduce.matches) return;
  aimX=(e.clientX/innerWidth-.5)*11;
  aimY=(e.clientY/innerHeight-.5)*8;
},{passive:true});
document.addEventListener('mouseleave',()=>{aimX=aimY=0});
const planet=$('.planet');
const drawDots=dotName();
const drawDust=atmosphere();
const models=$('#models');
let drawModels;
function loadModels() {
  try {
    drawModels=metalLinks(models,links);
  } catch(error) {
    console.error('Ошибка WebGL, остаются векторные иконки',error);
    models.parentNode.classList.remove('live');
  }
}
models.addEventListener('webglcontextrestored',loadModels);
if (root.classList.contains('prelude')) {
  requestAnimationFrame(()=>{
    startEntrance();
    setTimeout(loadModels,390);
  });
} else loadModels();
let previous=performance.now();
let rendered=-1;
portraitMode.addEventListener('change',()=>{previousSpread=undefined});
function tick(now) {
  const dt=Math.min(.05,(now-previous)*.001);
  previous=now;
  if (playing) {
    clock+=dt;
    freeTime=(freeTime+dt)%14.8;
  }
  const position=mediaFailed ? freeTime : edit.currentTime;
  const time=reduce.matches?0:clock;
  const elapsed=root.classList.contains('prelude')&&!reduce.matches ? (now-entrance)/1000 : Infinity;
  drawDots(time,dt,elapsed);
  if (now-rendered>=1000/60-.8 || rendered<0) {
    const interval=rendered<0?0:(now-rendered)*.001;
    if (interval>0 && interval<.25) frameInterval+=.18*(Math.min(.12,interval)-frameInterval);
    const step=Math.min(.1,interval);
    rendered=now;
    syncPhrase(position);
    reveal(position,time);
    drawDust(time,position-drop);
    drawModels?.(time,step,elapsed);
    if (playing && (Math.abs(aimX-dx)+Math.abs(aimY-dy)>.05)) {
      dx+=(aimX-dx)*.12;
      dy+=(aimY-dy)*.12;
      planet.style.setProperty('--dx',dx+'px');
      planet.style.setProperty('--dy',dy+'px');
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
