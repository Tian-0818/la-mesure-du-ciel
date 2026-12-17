'use strict';
const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pad = n => String(n).padStart(2, '0');
const clock = t => pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60));
const playIcon = '<svg aria-hidden="true"><use href="#play"/></svg>';
// Start frames are one-based in the edit. The player runs at 24 fps.
const shots = [["装配", 1], ["破晓", 211], ["花信", 331], ["拱券", 451], ["仰望", 526], ["铭文", 616], ["上升", 676], ["盛夏", 751], ["风起", 871], ["骤雨", 946], ["雷暴", 1021], ["秋色", 1126], ["塞纳河", 1231], ["初雪", 1351], ["云上", 1486], ["金光", 1636], ["灯塔", 1741], ["尾声", 1831]].map(([name, frame]) => ({name, t: (frame-1)/24}));
const views = ['云上','花信','秋色','初雪','金光'];
let currentView = 0;
const thumbs = views.map((name,i) => {
  const b = document.createElement('button');
  b.className='thumb';
  b.setAttribute('aria-label','封面 · '+name);
  b.setAttribute('aria-pressed',String(i===0));
  b.innerHTML='<img alt="" src="frames/cover-'+i+'.webp">';
  $('.thumbs').append(b);
  b.onclick=()=>changeView(i);
  b.onkeydown=e=>{
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    let next=(i+(e.key==='ArrowLeft'?4:1))%5;
    thumbs[next].focus();
    changeView(next);
  };
  return b;
});
const backdrops = [$('.view')];
function changeView(i){
  currentView=i;
  let img=backdrops[i];
  if (!img){
    img=document.createElement('img');
    img.src='media/view-'+i+'.webp';
    img.alt='';img.className='view';img.dataset.index=i;
    $('.backdrop').append(img);
    backdrops[i]=img;
  }
  img.decode().then(()=>{
    if (i!==currentView) return;
    backdrops.forEach((v,k)=>v.classList.toggle('active',i===k));
    thumbs.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
    $('.viewName').textContent=views[i];
  }).catch(()=>{if(i===currentView) $('.viewName').textContent='载入失败';});
}

const reel=$('#reel');
const cards=shots.map(({name,t},i)=>{
  const b=document.createElement('button');
  b.className='shot';
  b.setAttribute('aria-label','从'+name+'开始播放，'+clock(t));
  b.setAttribute('aria-haspopup','dialog');
  b.innerHTML='<span class="still"><img loading="lazy" width="800" height="400" src="frames/'+pad(i)+'.webp" alt="">'+playIcon+'</span>'+
    '<span class="caption"><small>'+pad(i+1)+'</small>'+name+'<time>'+clock(t)+'</time></span>';
  b.onclick=()=>screenFilm(i);
  reel.append(b);
  return b;
});
const startX=()=>cards[0].offsetLeft;
const step=()=>cards[1].offsetLeft-startX();
const groupSize=()=>Math.max(1,Math.floor(reel.clientWidth/step()));
const position=()=>Math.max(0,Math.round(reel.scrollLeft/step()));
const moveTo=i=>reel.scrollTo({left:step()*i,behavior:reduced.matches?'instant':'smooth'});
const prev=$('#shots .prev'), next=$('#shots .next');
function drawReel(){
  if($('#shots').classList.contains('all'))return;
  const max=reel.scrollWidth-reel.clientWidth;
  prev.disabled=reel.scrollLeft<2;
  next.disabled=reel.scrollLeft>=max-2;
  $('.count').textContent=pad(position()+1)+' / 18';
  const portion=groupSize()/shots.length;
  $('.progress i').style.width=100*portion+'%';
  $('.progress i').style.left=((1-portion)*100*reel.scrollLeft/Math.max(1,max))+'%';
}
prev.onclick=()=>moveTo(position()-groupSize());
next.onclick=()=>moveTo(position()+groupSize());
reel.addEventListener('scroll',drawReel,{passive:true});
let savedPosition=0;
$('#grid').onclick=()=>{
  const section=$('#shots');
  if(!section.classList.contains('all'))savedPosition=position();
  const expanded=section.classList.toggle('all');
  $('#grid').setAttribute('aria-expanded',String(expanded));
  $('#grid span').textContent=expanded?'收起镜头':'全部 18 镜';
  if(!expanded){reel.scrollLeft=savedPosition*step();drawReel();}
};
window.addEventListener('resize',drawReel);
drawReel();
$('.compare input').oninput=e=>$('.compare').style.setProperty('--split',e.target.value+'%');
$('.creditsLink').onclick=()=>$('#credits').showModal();
for(const modal of document.querySelectorAll('dialog')){
  modal.querySelector('.close').onclick=()=>modal.close();
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if (modal.id==='player'||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  };
}

const player=$('#player'), video=$('video'), notice=$('.message');
const quality=[...document.querySelectorAll('[data-size]')];
const small=matchMedia('(max-width:740px)').matches||navigator.connection?.saveData;
let size=small?'1280':'1920', scene=0, revision=0, fallbackUsed=false;
function label(t){
  scene=shots.length-1;
  while(scene>0 && shots[scene].t>t+.001)scene--;
  $('.chapter').textContent=pad(scene+1)+'　'+shots[scene].name;
  $('#player .prev').disabled=scene===0;
  $('#player .next').disabled=scene===17;
}
function resume(){
  const rev=revision;
  video.play().catch(e=>{
    if (rev!==revision||e.name==='AbortError'||video.error||!player.open)return;
    notice.textContent='请点按播放';
  });
}
function setFilm(t,playing){
  revision++;
  $('.fallback').hidden=true;
  const src='media/film-'+size+'.mp4';
  if(video.getAttribute('src')!==src||video.error){
    video.preload='auto';
    video.src=src;
    video.load();
  }
  quality.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.size===size)));
  notice.textContent='载入中';
  video.currentTime=t;
  label(t);
  if(playing)resume();
  else video.pause();
  if(video.readyState>=3)notice.textContent='';
}
function screenFilm(i){
  fallbackUsed=false;
  player.showModal();
  video.focus({preventScroll:true});
  setFilm(shots[i].t,true);
}
$('#watch').onclick=e=>{e.preventDefault();screenFilm(0)};
$('#player .prev').onclick=()=>setFilm(shots[Math.max(0,scene-1)].t,true);
$('#player .next').onclick=()=>setFilm(shots[Math.min(17,scene+1)].t,true);
quality.forEach(b=>b.onclick=()=>{
  if(size===b.dataset.size&&!video.error)return;
  const playing=!video.paused||!!video.error;
  size=b.dataset.size;
  fallbackUsed=false;
  setFilm(video.ended?0:video.currentTime,playing);
});
video.ontimeupdate=()=>label(video.currentTime);
video.onwaiting=()=>{notice.textContent='缓冲中'};
video.onplaying=video.oncanplay=video.onseeked=()=>{notice.textContent=''};
video.onended=()=>{notice.textContent='放映结束'};
video.onerror=()=>{
  if(!player.open||!video.getAttribute('src'))return;
  if(!fallbackUsed){
    fallbackUsed=true;
    size=size==='1920'?'1280':'1920';
    setFilm(video.currentTime||shots[scene].t,true);
  }else{
    notice.textContent='暂时无法播放';
    $('.fallback').hidden=false;
  }
};
player.onclose=()=>{
  revision++;
  video.pause();
  video.removeAttribute('src');
  video.load();
  notice.textContent='';
};
player.addEventListener('keydown',e=>{
  if(e.target===video||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){
    e.preventDefault();
    video.paused?resume():video.pause();
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    video.currentTime=Math.max(0,Math.min(video.duration||78.75,video.currentTime+(e.key==='ArrowRight'?5:-5)));
  }
});
let hideTimer;
function displayBar(){
  clearTimeout(hideTimer);
  $('.cinema').classList.remove('rest');
  hideTimer=setTimeout(()=>{
    if(!video.paused&&player.open)$('.cinema').classList.add('rest');
  },2700);
}
for (const event of ['pointermove','pointerdown','keydown'])player.addEventListener(event,displayBar);
video.addEventListener('play',displayBar);
video.addEventListener('pause',displayBar);
