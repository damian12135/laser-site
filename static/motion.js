{
// Движението по страниците. Без този файл всичко стои на място и се чете нормално.
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k, ease=k=>1-(1-k)**3;

// Заглавията излизат иззад линия
for(const h of $$('.band h2')){
  const s=document.createElement('span');s.append(...h.childNodes);
  const m=document.createElement('span');m.className='mask';m.append(s);h.append(m);
}
// Снимките получават рамка, в която се мащабират
for(const i of $$('.card>img,.row>img,.pair>div>img,.two>img,.gal img,.full img')){
  const p=document.createElement('span');p.className='ph';i.before(p);p.append(i);
}
const home=document.body.classList.contains('home');
if(!home)for(const e of $$('.card,.row,.who>*,.chart,.reach>div,.facts>div,.posts .item,.near a,.news li,.film>*,.pair>div,.wx>div,.wx dl>div,.note,.two>*,.all,.ppl>div,#contact .in>div,.txt>*:not(h2),.gal figure,.full figure,.sub .band .video'))
  if(!e.parentElement.closest('.rv'))e.classList.add('rv');

// Светлината по ръбовете следва курсора
for(const e of $$('.way'))e.classList.add('edge');
document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  for(const x of $$('.ph,.edge')){
    const r=x.getBoundingClientRect(); if(r.bottom<-200||r.top>innerHeight+200)continue;
    x.style.setProperty('--ex',(e.clientX-r.left).toFixed(0)+'px');x.style.setProperty('--ey',(e.clientY-r.top).toFixed(0)+'px');
  }
},{passive:true});

// Числата от метеостанцията се броят до стойността си
function count(e){
  const t=[...e.childNodes].find(n=>n.nodeType===3&&/\d/.test(n.data)); if(!t)return;
  const full=t.data, m=full.match(/-?\d+([.,]\d+)?/), end=parseFloat(m[0].replace(',','.')), d=(m[1]||',').length-1, sep=(m[1]||',')[0]; let t0;
  requestAnimationFrame(function step(now){
    t0??=now; const k=clamp((now-t0)/1300);
    t.data=k<1?full.replace(m[0],(end*ease(k)).toFixed(d).replace('.',sep)):full;
    if(k<1)requestAnimationFrame(step);
  });
}
const seen=new IntersectionObserver(list=>{
  let i=0;
  for(const n of list)if(n.isIntersecting){
    const e=n.target; seen.unobserve(e);
    e.style.setProperty('--i',i++); e.classList.add('in-view');
    if(e.matches('.wx .t,.wx dd,.kp .t'))count(e);
  }
},{rootMargin:'0px 0px -10% 0px'});
$$('.mask,.rv,.wx .t,.wx dd,.kp .t').forEach(e=>seen.observe(e));

// Надписът на бутона се превърта при посочване
for(const b of $$('.btn')){
  const r=document.createElement('span'), s=document.createElement('span');
  r.className='roll';r.dataset.t=b.textContent;s.append(...b.childNodes);r.append(s);b.append(r);
}

// Мрежата в началния екран светва меко около курсора
const top_=document.getElementById('top'), glow=top_.querySelector('.glow');
if(glow){
  let x=0,y=0,gx=0,gy=0,on=false;
  const move=()=>{
    gx+=(x-gx)*.12;gy+=(y-gy)*.12;
    glow.style.setProperty('--x',gx.toFixed(1)+'px');glow.style.setProperty('--y',gy.toFixed(1)+'px');
    if(on||Math.abs(x-gx)+Math.abs(y-gy)>1)requestAnimationFrame(move);else run=false;
  };
  let run=false;
  top_.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    const r=top_.getBoundingClientRect();x=e.clientX-r.left;y=e.clientY-r.top;
    if(!on){on=true;if(!run){gx=x;gy=y}glow.classList.add('on')}
    if(!run){run=true;requestAnimationFrame(move)}
  });
  top_.addEventListener('pointerleave',()=>{on=false;glow.classList.remove('on')});
}

// Страничното поле на блоковете, както е в style.css
const foot=document.querySelector('footer'), pad=()=>parseFloat(getComputedStyle(foot).paddingLeft);
// Снимките от Антарктида: голямата се свива на мястото си, другите идват отстрани
const scene=document.querySelector('.scene'), stage=scene?.firstElementChild;
const figs=scene?$$('figure',stage):[], place=scene?.querySelector('.place');
function layout(W,H){
  if(W<1100){ // телефон и таблет: две горе, голямата в средата, две долу
    const g=12,x=16,y=76,w=W-2*x,h=H-y-16,s=(w-g)/2,a=(h-2*g)*.29,b=(h-2*g)*.42;
    return [[x,y+a+g,w,b],[x,y,s,a],[x+s+g,y,s,a],[x,y+a+b+2*g,s,a],[x+s+g,y+a+b+2*g,s,a]];
  }
  const g=20,x=pad(),y=84,h=H-y-28,w=W-2*x,s=(w-2*g)*.29,m=w-2*g-2*s,a=(h-g)*.56,b=h-g-a;
  return [[x+s+g,y,m,h],[x,y,s,a],[x+s+m+2*g,y,s,b],[x,y+a+g,s,b],[x+s+m+2*g,y+b+g,s,a]];
}
function frame(){
  const y=scrollY,H=innerHeight;
  if(glow&&y<=top_.offsetHeight){
    // следващият блок се качва върху началния, а името се разделя
    const k=y/top_.offsetHeight;
    top_.style.transform=k?`translateY(${(y*.45).toFixed(1)}px)`:'';
    top_.style.setProperty('--z',(1+k*.18).toFixed(4));
    top_.style.setProperty('--n',(k*k*70).toFixed(2)+'vw');
    top_.style.setProperty('--o',clamp((k-.3)*2.4).toFixed(3));
  }
  if(!scene)return;
  const r=scene.getBoundingClientRect(); if(r.top>H||r.bottom<0)return;
  const W=stage.clientWidth,SH=stage.clientHeight,p=clamp(-r.top/(r.height-SH)),k=p<.05?0:(q=>q*q*(3-2*q))(clamp((p-.05)/.7)),L=layout(W,SH);
  figs.forEach((f,i)=>{
    const [x,t,w,h]=L[i],s=f.style;
    if(i===0){
      const cw=mix(W,w,k),ch=mix(SH,h,k);
      s.width=cw+'px';s.height=ch+'px';s.transform=`translate(${mix(0,x,k)}px,${mix(0,t,k)}px)`;s.borderRadius=2*k+'px';
    }else{
      const side=x+w/2<L[0][0]+L[0][2]/2?-1:1,far=(1-k)*(1+(i%2)*.35);
      s.width=w+'px';s.height=h+'px';s.transform=`translate(${x+side*far*W*.6}px,${t+(i<3?-1:1)*far*SH*.25}px)`;
    }
  });
  stage.style.setProperty('--dim',(.62*(1-clamp(k*2.2))).toFixed(3));
  stage.style.setProperty('--cap',clamp((k-.8)*5).toFixed(3));stage.classList.toggle('done',k>.9);
  place.style.opacity=1-clamp(k*3);place.style.scale=1+k*.25;
}

// ---- Начална страница: всеки блок се движи със скрола ----
// Всяко движение върви от 0 до 1, докато горният ръб на елемента минава от „from“ до „to“
// (дял от височината на екрана). Мести се само с transform, opacity и clip-path.
const moves=[];
function move(sel,fn,{from=1,to=.62,step=0,by}={}){
  $$(sel).forEach((el,i)=>moves.push({el,fn,i,from:from-i*step,to:to-i*step,by:by?el.closest(by):el,p:-1}));
}
const px=(v,k)=>(v*(1-k)).toFixed(1)+'px', seenAt=k=>clamp(k*1.7).toFixed(3);
const slide=(x,y,r=0)=>(e,k)=>{e.style.transform=k<1?`translate(${px(x,k)},${px(y,k)}) rotate(${(r*(1-k)).toFixed(2)}deg)`:'';e.style.opacity=seenAt(k)};
const root=document.documentElement, tall=matchMedia('(min-height:600px)');
const proj=document.getElementById('projects'), inn=proj?.querySelector('.in'), track=proj?.querySelector('.cards'), cards=track?[...track.children]:[];
let travel=0, bar;
// Къде работим: трите текста се сменят със скрола; самият глобус е в globe.js
const places=document.getElementById('places'), stops=places?$$('.stop',places):[], pics=places?$$('.pic',places):[], edges=[[-1,.15],[.28,.42],[.88,2]], rest=[.06,.36,.98];
function tour(){
  const r=places.getBoundingClientRect(),run=r.height-innerHeight; if(r.top>innerHeight||r.bottom<0||run<10)return;
  const p=clamp(-r.top/run);let text=0;
  stops.forEach((s,i)=>{
    const a=clamp((p-edges[i][0])/.05),b=clamp((p-edges[i][1])/.05),k=a*(1-b);
    s.style.opacity=pics[i].style.opacity=k.toFixed(3);s.style.setProperty('--dy',(46*(1-a)-46*b).toFixed(1)+'px');s.style.pointerEvents=k>.5?'':'none';text=Math.max(text,k);
  });
  places.style.setProperty('--text',text.toFixed(3));
}
// 3D сцените се теглят след началния екран, всяка чак когато блокът ѝ наближи
const scenes=$$('[data-scene]'), loaded={};
const files=document.currentScript.src.replace(/[^/]*$/,''), ver=document.currentScript.src.split('?')[1];
const script=f=>loaded[f]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=files+f+(ver?'?'+ver:'');s.onload=ok;s.onerror=no;document.body.append(s)});
const near=new IntersectionObserver(list=>{for(const {isIntersecting,target:e} of list)if(isIntersecting){
  near.unobserve(e);
  e.dataset.scene.split(' ').reduce((q,f)=>q.then(()=>script(f+'.js')),script('scene.js')).catch(()=>e.classList.add('still'));
}},{rootMargin:'150% 0px'});
const arm=()=>scenes.forEach(e=>near.observe(e));
document.readyState==='complete'?arm():addEventListener('load',arm);
if(home){
  bar=document.createElement('div');bar.className='bar';bar.setAttribute('aria-hidden','true');inn.append(bar);

  // Космическо време: числото расте, стълбчетата се вдигат едно след друго
  move('.kp .t',(e,k)=>{e.style.transform=k<1?`scale(${(.55+.45*k).toFixed(3)})`:''},{to:.4});
  move('.kp .say',slide(0,50),{to:.75});
  move('.bars i',(e,k)=>{e.style.transform=k<1?`scaleY(${k.toFixed(3)})`:''},{from:.9,to:.5,step:.03,by:'.bars'});
  move('.bars b',(e,k)=>{e.style.opacity=clamp(k*3-2).toFixed(2)},{from:.9,to:.5,step:.03,by:'.bars'});
  move('#space dl>div',(e,k,i)=>slide(0,70+30*i)(e,k),{to:.72});

  // Включи се: двете врати идват от двете страни и се срещат в средата
  move('.way',(e,k,i)=>slide(i?260:-260,0,i?4:-4)(e,k),{to:.45,by:'.ways'});
  move('.way li',(e,k)=>slide(0,40)(e,k),{to:.75});

  // Новини: линията се изтегля, снимката идва отляво, текстът отдясно
  move('.news li',(e,k)=>{e.style.setProperty('--line',k.toFixed(3))},{to:.62});
  move('.news li>img',(e,k)=>{slide(-160,0,-4)(e,k);e.style.clipPath=k<1?`inset(0 ${(60*(1-k)).toFixed(1)}% 0 0 round 2px)`:''},{to:.58,by:'li'});
  move('.news li>div',slide(140,0),{to:.62,by:'li'});
  move('.more:not(.stop *)',slide(0,60),{to:.8});
  // Филмът се отваря от малък прозорец до цял кадър
  move('.film .video',(e,k)=>{
    e.style.clipPath=k<1?`inset(${(26*(1-k)).toFixed(2)}% ${(34*(1-k)).toFixed(2)}% round 2px)`:'';
    const i=e.querySelector('img');if(i)i.style.scale=(1.35-.35*k).toFixed(3);
  },{to:.4});
  move('.film>div:last-child',slide(120,0),{from:.85,to:.4,by:'.film'});
  // Метеостанция: температурата се пълни отдолу нагоре, редовете влизат един след друг
  move('.wx .t',(e,k)=>{e.style.setProperty('--fill',(k*100).toFixed(1)+'%');e.style.transform=k<1?`scale(${(.55+.45*k).toFixed(3)})`:''},{to:.35});
  move('.wx .t+p',slide(0,50),{to:.75});
  move('.wx dl>div',(e,k)=>{slide(220,0)(e,k);e.style.setProperty('--line',k.toFixed(3))},{to:.62});
  move('.note',slide(0,50),{to:.85});

  // Апаратура: снимката се открива като завеса
  move('#lab .ph',(e,k)=>{e.style.clipPath=k<1?`inset(0 ${(100*(1-k)).toFixed(1)}% 0 0 round 2px)`:'';e.firstElementChild.style.scale=(1.4-.4*k).toFixed(3)},{from:.95,to:.4});
  move('#lab .two>div>p',slide(0,70),{to:.72});
  move('#lab dt',slide(-60,0),{to:.76,by:'dl>div'});
  move('#lab dd',slide(130,0),{to:.76,by:'dl>div'});
  move('#lab dl>div',(e,k)=>e.style.setProperty('--line',k.toFixed(3)),{to:.76});

  // Екип: общата снимка се разтваря, портретите тръгват от средата към местата си
  move('.all',(e,k)=>{e.style.clipPath=k<1?`inset(${(14*(1-k)).toFixed(1)}% ${(38*(1-k)).toFixed(1)}% round 2px)`:''},{to:.35});
  move('.ppl>div',(e,k)=>{
    const mid=e.parentElement.offsetWidth/2-(e.offsetLeft-e.parentElement.offsetLeft)-e.offsetWidth/2;
    e.style.transform=k<1?`translate(${px(mid,k)},${px(80,k)}) scale(${(.6+.4*k).toFixed(3)})`:'';e.style.opacity=clamp((k-.25)*2).toFixed(3);
  },{to:.68});

  // Контакти: златната линия се изтегля
  move('#contact .in',(e,k)=>e.style.setProperty('--line2',k.toFixed(3)),{to:.5});
  move('#contact .in>div',(e,k,i)=>slide(0,90+60*i)(e,k),{from:.95,to:.6});

  // Клавиатура: блокът, до който се стига с Tab, се довежда докрай на екрана
  document.addEventListener('focusin',e=>{
    if(!e.target.matches('a,button')||!e.target.matches(':focus-visible'))return;
    const c=cards.findIndex(x=>x.contains(e.target));
    if(c>=0&&travel)return lenis.scrollTo(topOf(proj)+Math.min(travel,Math.max(0,cards[c].offsetLeft-cards[0].offsetLeft)),{duration:.6});
    const w=stops.findIndex(x=>x.contains(e.target));
    if(w>=0&&places.offsetHeight>innerHeight*2)return lenis.scrollTo(topOf(places)+rest[w]*(places.offsetHeight-innerHeight),{duration:.8});
    if(scene?.contains(e.target))return lenis.scrollTo(topOf(scene)+scene.offsetHeight-innerHeight,{duration:.6});
    // първо браузърът скролва сам, после довършваме до мястото, където блокът е разкрит
    if(e.target.closest('main'))setTimeout(()=>{
      if(document.activeElement===e.target&&e.target.getBoundingClientRect().bottom>innerHeight*.4)lenis.scrollTo(topOf(e.target)-innerHeight*.3,{duration:.5});
    },80);
  });
}
const topOf=e=>{let y=0;for(;e;e=e.offsetParent)y+=e.offsetTop;return y};
function measure(){
  if(!home)return;
  // Проектите се движат настрани, ако екранът е достатъчно висок; иначе остават в решетка
  root.classList.toggle('pin',tall.matches);
  travel=0;
  if(tall.matches){
    const free=Math.max(0,(root.clientWidth-2*pad()-1240)/2);
    inn.style.setProperty('--free',free+'px');
    const last=cards.at(-1);
    travel=Math.max(0,last.offsetLeft+last.offsetWidth+pad()+free-inn.clientWidth);
    proj.style.setProperty('--travel',travel+'px');
  }else for(const c of cards)c.style.transform=c.style.opacity='';
  const H=innerHeight,max=root.scrollHeight-H;
  for(const m of moves){
    const t=topOf(m.by);
    m.b=Math.min(t-H*m.to,max-8);m.a=Math.min(t-H*m.from,m.b-H*.18);m.p=-1;
  }
  if(!tall.matches)track.style.transform='';
}
function flow(){
  if(!home)return;
  const y=scrollY;
  tour();
  if(travel){
    const r=proj.getBoundingClientRect(),H=innerHeight,W=inn.clientWidth;
    if(r.top<H&&r.bottom>0){
      const x=clamp(-r.top,0,travel),enter=clamp((H-r.top)/(H*.75));
      track.style.transform=`translateX(${-x.toFixed(1)}px)`;bar.style.setProperty('--p',(x/travel).toFixed(4));
      for(const c of cards){
        const k=ease(clamp((W-(c.offsetLeft-x))/(W*.42)))*ease(enter);
        c.style.transform=k<1?`translateY(${px(130,k)}) rotate(${(5*(1-k)).toFixed(2)}deg) scale(${(.86+.14*k).toFixed(3)})`:'';
      }
    }
  }
  for(const m of moves){
    const p=clamp((y-m.a)/(m.b-m.a)); if(p===m.p)continue;
    m.p=p;m.fn(m.el,p===1?1:1-(1-p)**2,m.i);
  }
}
measure();
let q=false;const ask=()=>{if(!q){q=true;requestAnimationFrame(()=>{q=false;frame();flow()})}};
const again=()=>{measure();ask()};
addEventListener('scroll',ask,{passive:true});addEventListener('resize',again);addEventListener('load',again);
new ResizeObserver(again).observe(document.querySelector('main'));
frame();flow();
// Височината се сменя от проектите, затова адрес с #секция се намества наново
if(home&&location.hash.length>1){
  const s=document.getElementById(location.hash.slice(1)); let touched=false;
  for(const t of ['wheel','touchstart','keydown','pointerdown'])addEventListener(t,()=>touched=true,{once:true,passive:true});
  const settle=()=>{if(s&&!touched)s.scrollIntoView({behavior:'instant'})};
  addEventListener('load',()=>{settle();setTimeout(settle,120);setTimeout(settle,400)});
}
}
