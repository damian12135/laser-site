{
const bar=document.getElementById('bar'), burger=bar.querySelector('button'), menu=document.getElementById('menu'), menuText=burger.textContent;
const home=document.body.classList.contains('home');
// Менюто горе е прозрачно върху снимката и става плътно, щом тръгнеш надолу
const solid=()=>bar.classList.toggle('on',scrollY>(home?90:24));
addEventListener('scroll',solid,{passive:true});solid();

// Плавен скрол с колелцето и при клик (библиотеката Lenis, както на endurosat.com).
// respectReducedMotion:false, защото иначе спира, когато в Windows са изключени анимациите.
const lenis=new Lenis({autoRaf:true,lerp:.09,respectReducedMotion:false});
window.lenis=lenis;
// На телефон менюто се отваря на цял екран
function toggle(open){
  bar.classList.toggle('open',open);burger.setAttribute('aria-expanded',open);burger.textContent=open?burger.dataset.close:menuText;
  for(const e of document.querySelectorAll('#top,main,footer'))e.inert=open;
  open?lenis.stop():lenis.start();
}
burger.addEventListener('click',()=>toggle(!bar.classList.contains('open')));
addEventListener('keydown',e=>{if(e.key==='Escape'&&bar.classList.contains('open')){toggle(false);burger.focus()}});
matchMedia('(min-width:1100px)').addEventListener('change',()=>toggle(false));
addEventListener('pageshow',e=>{if(e.persisted)toggle(false)});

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
  const p=document.createElement('p');p.textContent={en:'This preview does not allow external videos. On the published site the video plays here.',ru:'Этот предпросмотр не допускает внешние видео. На опубликованном сайте видео запускается здесь.'}[document.documentElement.lang]||'Този преглед не допуска външни видеа. В публикувания сайт видеото тръгва тук.';wait.replaceChildren(p);
});

// Новини: филтър по година
const years=[...document.querySelectorAll('.years:not(.range) button')];
for(const b of years)b.addEventListener('click',()=>{
  for(const x of years)x.setAttribute('aria-pressed',x===b);
  for(const p of document.querySelectorAll('.posts .item'))p.hidden=!!b.dataset.year&&p.dataset.year!==b.dataset.year;
  lenis.resize();
});

// Графики: избор на период и стойност под курсора или със стрелките
const ranges=[...document.querySelectorAll('.range button')];
for(const b of ranges)b.addEventListener('click',()=>{
  for(const x of ranges)x.setAttribute('aria-pressed',x===b);
  document.querySelector('.charts').classList.toggle('week',b.dataset.range==='r7');
});
for(const g of document.querySelectorAll('.plot')){
  const v=JSON.parse(g.dataset.v), cross=document.createElement('span'), dot=document.createElement('i'), read=document.createElement('span');
  cross.className='cross';read.className='read';cross.append(dot);read.setAttribute('role','status');
  let at=v.length-1;
  const show=i=>{
    at=Math.min(v.length-1,Math.max(0,i));const [x,y,val,t]=v[at],b=document.createElement('b');
    b.textContent=val;read.replaceChildren(b,t);
    if(!read.isConnected)g.append(cross,read);
    cross.style.left=x+'%';dot.style.top=y+'%';
    const w=g.clientWidth,h=read.offsetWidth/2;read.style.left=Math.min(w-h,Math.max(h-40,x/100*w))+'px';
  };
  const hide=()=>{cross.remove();read.remove()};
  const near=e=>{const r=g.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100;let k=0;v.forEach((p,i)=>{if(Math.abs(p[0]-x)<Math.abs(v[k][0]-x))k=i});show(k)};
  g.addEventListener('pointermove',near);g.addEventListener('pointerdown',near);g.addEventListener('pointerleave',hide);
  g.addEventListener('focus',()=>{if(g.matches(':focus-visible'))show(v.length-1)});g.addEventListener('blur',hide);
  g.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,Home:-1e4,End:1e4}[e.key];if(d){e.preventDefault();show(at+d)}});
}
}
