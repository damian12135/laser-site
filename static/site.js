{
// Карта на секциите: подчертава текущата и сменя цвета си според фона под нея
const map=document.getElementById('map'), links=[...map.querySelectorAll('a')];
const bands=[...document.querySelectorAll('.band,#top,footer')];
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
  }else mark(1);
  const boxes=bands.map(b=>[b.getBoundingClientRect(),b.classList.contains('dark')]);
  for(const a of links){
    const r=a.getBoundingClientRect(), y=r.top+r.height/2;
    const b=boxes.find(([q])=>q.top<=y&&q.bottom>y);
    a.classList.toggle('on-dark',!!b&&b[1]);
  }
}
const ask=()=>{if(!busy){busy=true;requestAnimationFrame(draw)}};
addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);addEventListener('load',ask);draw();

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
}
