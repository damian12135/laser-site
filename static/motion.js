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
for(const i of $$('.card>img,.pair>div>img,.two>img,.gal img,.full img')){
  const p=document.createElement('span');p.className='ph';i.before(p);p.append(i);
}
for(const e of $$('.card,.news li,.film>*,.pair>div,.wx>div,.wx dl>div,.note,.two>*,.all,.ppl>div,#contact .in>div,.txt>*:not(h2),.gal figure,.full figure,.sub .band .video'))
  if(!e.parentElement.closest('.rv'))e.classList.add('rv');

// Числата от метеостанцията се броят до стойността си
function count(e){
  const t=[...e.childNodes].find(n=>n.nodeType===3&&/\d/.test(n.data)); if(!t)return;
  const full=t.data, m=full.match(/-?\d+(,\d+)?/), end=parseFloat(m[0].replace(',','.')), d=(m[1]||',').length-1; let t0;
  requestAnimationFrame(function step(now){
    t0??=now; const k=clamp((now-t0)/1300);
    t.data=k<1?full.replace(m[0],(end*ease(k)).toFixed(d).replace('.',',')):full;
    if(k<1)requestAnimationFrame(step);
  });
}
const seen=new IntersectionObserver(list=>{
  let i=0;
  for(const n of list)if(n.isIntersecting){
    const e=n.target; seen.unobserve(e);
    e.style.setProperty('--i',i++); e.classList.add('in-view');
    $$('.t,dd',e).filter(x=>x.closest('.wx')).forEach(count);
  }
},{rootMargin:'0px 0px -10% 0px'});
$$('.mask,.rv').forEach(e=>seen.observe(e));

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

// Снимките от Антарктида: голямата се свива на мястото си, другите идват отстрани
const scene=document.querySelector('.scene'), stage=scene?.firstElementChild;
const figs=scene?$$('figure',stage):[], place=scene?.querySelector('.place');
function layout(W,H){
  if(W<1100){ // телефон и таблет: две горе, голямата в средата, две долу
    const g=12,x=16,y=66,w=W-2*x,h=H-y-16,s=(w-g)/2,a=(h-2*g)*.29,b=(h-2*g)*.42;
    return [[x,y+a+g,w,b],[x,y,s,a],[x+s+g,y,s,a],[x,y+a+b+2*g,s,a],[x+s+g,y+a+b+2*g,s,a]];
  }
  const css=getComputedStyle(document.documentElement);
  const g=20,x=parseFloat(css.getPropertyValue('--l')),r=parseFloat(css.getPropertyValue('--r')),y=48,h=H-2*y,w=W-x-r,s=(w-2*g)*.29,m=w-2*g-2*s,a=(h-g)*.56,b=h-g-a;
  return [[x+s+g,y,m,h],[x,y,s,a],[x+s+m+2*g,y,s,b],[x,y+a+g,s,b],[x+s+m+2*g,y+b+g,s,a]];
}
function frame(){
  const y=scrollY,H=innerHeight;
  if(glow&&y<=top_.offsetHeight){
    top_.style.setProperty('--s',(y*.22).toFixed(1));
    top_.style.setProperty('--o',clamp((y/top_.offsetHeight-.25)*2).toFixed(3));
  }
  if(!scene)return;
  const r=scene.getBoundingClientRect(); if(r.top>H||r.bottom<0)return;
  const W=stage.clientWidth,SH=stage.clientHeight,p=clamp(-r.top/(r.height-SH)),k=p<.05?0:(q=>q*q*(3-2*q))(clamp((p-.05)/.7)),L=layout(W,SH);
  figs.forEach((f,i)=>{
    const [x,t,w,h]=L[i],s=f.style;
    if(i===0){
      const cw=mix(W,w,k),ch=mix(SH,h,k);
      s.width=cw+'px';s.height=ch+'px';s.transform=`translate(${mix(0,x,k)}px,${mix(0,t,k)}px)`;s.borderRadius=8*k+'px';
    }else{
      const side=x+w/2<L[0][0]+L[0][2]/2?-1:1,far=(1-k)*(1+(i%2)*.35);
      s.width=w+'px';s.height=h+'px';s.transform=`translate(${x+side*far*W*.6}px,${t+(i<3?-1:1)*far*SH*.25}px)`;
    }
  });
  stage.style.setProperty('--dim',(.62*(1-clamp(k*2.2))).toFixed(3));
  stage.style.setProperty('--cap',clamp((k-.8)*5).toFixed(3));
  place.style.opacity=1-clamp(k*3);place.style.scale=1+k*.25;
}
let q=false;const ask=()=>{if(!q){q=true;requestAnimationFrame(()=>{q=false;frame()})}};
addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);frame();
}
