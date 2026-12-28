{
// Карта на секциите: подчертава текущата и сменя цвета си според фона под нея
const map=document.getElementById('map'), links=[...map.querySelectorAll('a')];
const bands=[...document.querySelectorAll('.band,#top,.scene,footer')];
const home=document.body.classList.contains('home');
const secs=home?links.map(a=>document.querySelector(a.hash)):[];
let cur=-1, busy=false;
function mark(i){
  if(i===cur)return; cur=i;
  links.forEach((a,k)=>k===i?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  const ul=map.firstElementChild, a=links[i];
  if(ul.scrollWidth>ul.clientWidth)ul.scrollTo({left:a.offsetLeft-(ul.clientWidth-a.offsetWidth)/2,behavior:'smooth'});
}
function draw(){
  busy=false;
  if(home){
    const y=innerHeight*.4, end=scrollY+innerHeight>=document.documentElement.scrollHeight-4;
    let i=0; secs.forEach((s,k)=>{if(s.getBoundingClientRect().top<=y)i=k});
    mark(end&&scrollY>0?secs.length-1:i);
  }else if(+document.body.dataset.section>=0)mark(+document.body.dataset.section);
  const boxes=bands.map(b=>[b.getBoundingClientRect(),b.classList.contains('dark')]);
  for(const a of links){
    const r=a.getBoundingClientRect(), y=r.top+r.height/2;
    const b=boxes.findLast(([q])=>q.top<=y&&q.bottom>y);
    a.classList.toggle('on-dark',!!b&&b[1]);
  }
}
const ask=()=>{if(!busy){busy=true;requestAnimationFrame(draw)}};
addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);addEventListener('load',ask);draw();

// Плавен скрол с колелцето и при клик (библиотеката Lenis, както на endurosat.com).
// respectReducedMotion:false, защото иначе спира, когато в Windows са изключени анимациите.
const lenis=new Lenis({autoRaf:true,lerp:.09,respectReducedMotion:false});
window.lenis=lenis;
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;
  const to=a.hash&&document.querySelector(a.hash); if(!to)return;
  e.preventDefault();
  const far=Math.abs(to.getBoundingClientRect().top);
  lenis.scrollTo(to.id==='top'&&home?0:to,{offset:0,duration:Math.min(1.6,.8+far*.00014),easing:k=>k<.5?4*k*k*k:1-(2-2*k)**3/2,onComplete(){
    history.pushState(null,'',a.hash);to.tabIndex=-1;to.focus({preventScroll:true});
  }});
});

// Прозорче, което следва курсора: слага се с data-tip="текст" на връзката
const tip=document.createElement('div');tip.className='tip';tip.setAttribute('aria-hidden','true');document.body.append(tip);
function place(x,y){
  const w=tip.offsetWidth/2+8;
  tip.style.translate=`${Math.min(Math.max(x,w),document.documentElement.clientWidth-w)}px ${y}px`;
}
for(const a of document.querySelectorAll('[data-tip]')){
  const show=()=>{tip.textContent=a.dataset.tip;tip.classList.add('on')}, hide=()=>tip.classList.remove('on');
  a.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){show();place(e.clientX,Math.max(e.clientY+26,a.getBoundingClientRect().bottom+8))}});
  a.addEventListener('pointerleave',hide);
  a.addEventListener('focus',()=>{if(a.matches(':focus-visible')){const r=a.getBoundingClientRect();show();place(r.left+r.width/2,r.bottom+10)}});
  a.addEventListener('blur',hide);
}
addEventListener('scroll',()=>tip.classList.remove('on'),{passive:true});

// Видео: зарежда се на място едва при натискане
let wait=null;
document.addEventListener('click',e=>{
  const b=e.target.closest('.video button'); if(!b)return;
  const f=document.createElement('iframe');
  f.src=b.dataset.src;f.title=b.dataset.title;f.allow='autoplay; fullscreen; picture-in-picture; encrypted-media';f.allowFullscreen=true;
  wait=b.parentElement;wait.replaceChildren(f);
});
document.addEventListener('securitypolicyviolation',e=>{
  if(!wait||!/frame|child/.test(e.effectiveDirective))return;
  const p=document.createElement('p');p.textContent='Този преглед не допуска външни видеа. В публикувания сайт видеото тръгва тук.';wait.replaceChildren(p);
});

// Новини: филтър по година
const years=[...document.querySelectorAll('.years button')];
for(const b of years)b.addEventListener('click',()=>{
  for(const x of years)x.setAttribute('aria-pressed',x===b);
  for(const p of document.querySelectorAll('.posts .item'))p.hidden=!!b.dataset.year&&p.dataset.year!==b.dataset.year;
  lenis.resize();
});
}
