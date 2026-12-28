{
// Логопериодична антена от светещи линии: върти се със скрола, а светналата двойка пръти
// показва коя честота се приема. Дължините следват f = c / 2L за 50–1000 MHz.
// Това е схематичен модел, не чертеж на истинската антена.
const box=document.getElementById('about'), cv=document.getElementById('ant'), g=cv.getContext('2d'), mhz=document.getElementById('mhz');
const tall=matchMedia('(min-height:600px)');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k, soft=k=>k*k*(3-2*k);
const N=18, T=20**(-1/(N-1)), rods=[], lines=[];
let z=0;
for(let i=0;i<N;i++){const L=3*T**i;rods.push({L,z,f:150/L});z+=L*.21}
const len=z; for(const r of rods)r.z=r.z-len*.45;
const a0=rods[0].z-.12, a1=rods[N-1].z+.12;
const add=(a,b,w=1,k=.55)=>lines.push({a,b,w,k});
// две успоредни греди с правоъгълно сечение
for(const y of [-.07,.07]){
  for(const x of [-.035,.035])for(const d of [-.02,.02])add([x,y+d,a0],[x,y+d,a1],1,.5);
  for(const q of [a0,a1]){add([-.035,y-.02,q],[.035,y-.02,q]);add([-.035,y+.02,q],[.035,y+.02,q]);add([-.035,y-.02,q],[-.035,y+.02,q]);add([.035,y-.02,q],[.035,y+.02,q])}
}
for(let q=a0;q<=a1;q+=(a1-a0)/6)add([0,-.05,q],[0,.05,q]);
// мачта от решетка, ротатор и обтяжки
const m=.11, foot=-2.9;
for(const [x,q] of [[-m,-m],[m,-m],[m,m],[-m,m]])add([x,-.34,q],[x,foot,q],1,.42);
for(let y=-.34,i=0;y>foot+.2;y-=.32,i++){const s=i%2?1:-1;
  add([-m*s,y,-m],[m*s,y-.32,-m],1,.26);add([m*s,y,m],[-m*s,y-.32,m],1,.26);add([-m,y,-m*s],[-m,y-.32,m*s],1,.26);add([m,y,m*s],[m,y-.32,-m*s],1,.26)}
for(const y of [-.34,-.12])for(const s of [-1,1]){add([-.16,y,.16*s],[.16,y,.16*s],1,.6);add([.16*s,y,-.16],[.16*s,y,.16],1,.6)}
for(const x of [-.16,.16])for(const q of [-.16,.16])add([x,-.34,q],[x,-.12,q],1,.6);
for(let i=0;i<3;i++){const t=i*2.094+.5;add([0,-1.1,0],[Math.cos(t)*1.9,foot,Math.sin(t)*1.9],1,.2)}
// кръгове по земята
for(const r of [.8,1.9,3.2])for(let i=0;i<48;i++){const t=i*Math.PI/24,u=t+Math.PI/24;add([Math.cos(t)*r,foot,Math.sin(t)*r],[Math.cos(u)*r,foot,Math.sin(u)*r],1,.13)}
// лъчите от Слънцето: летят към късия край на антената
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const rays=Array.from({length:34},()=>({x:(rnd()-.5)*6,y:(rnd()-.5)*4+.4,o:rnd(),l:.5+rnd()*.9,v:.6+rnd()*.7}));

let W=0,H=0,D=1,small=false;
function size(){
  W=cv.clientWidth;H=cv.clientHeight;small=W<=900;D=Math.min(devicePixelRatio||1,small?1.75:2);
  cv.width=W*D;cv.height=H*D;
}
let cy,sy,cp,sp,S,ox,oy;
function to(p){
  const x=p[0]*cy+p[2]*sy, q=-p[0]*sy+p[2]*cy, y=p[1]*cp-q*sp, d=p[1]*sp+q*cp, k=S*7/(7+d);
  return [ox+x*k,oy-y*k,d];
}
// всяка линия е широк слаб ореол и тънка ярка сърцевина; така свети без скъпо размиване
function glow(a,b,w,k,rgb){
  const A=to(a),B=to(b),f=k*clamp(1.15-(A[2]+B[2])*.13,.3,1.5);
  g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);
  if(k>.3){g.strokeStyle=`rgba(${rgb},${(f*.16).toFixed(3)})`;g.lineWidth=w*7;g.stroke()}
  g.strokeStyle=`rgba(${rgb},${clamp(f).toFixed(3)})`;g.lineWidth=w;g.stroke();
}
let shown='';
function draw(now){
  const r=box.getBoundingClientRect(), pinned=tall.matches, run=r.height-innerHeight;
  const p=pinned&&run>0?clamp(-r.top/run):.4;
  const t=now/1000, yaw=mix(-.95,.95,soft(p))+Math.sin(t*.25)*.05, pitch=mix(.34,.08,p);
  cy=Math.cos(yaw);sy=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);
  S=(small?Math.min(W*.25,H*.23):Math.min(W*.15,H*.2));ox=small?W*.5:W*.735;oy=small?H*.44:H*mix(.38,.44,p);
  g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);
  // мек ореол зад антената
  const h=g.createRadialGradient(ox,oy,0,ox,oy,S*4.2);h.addColorStop(0,'rgba(38,84,160,.34)');h.addColorStop(.5,'rgba(20,48,100,.14)');h.addColorStop(1,'rgba(3,7,15,0)');
  g.fillStyle=h;g.fillRect(0,0,W,H);
  g.globalCompositeOperation='lighter';g.lineCap='round';
  for(const l of lines)glow(l.a,l.b,l.w,l.k,'120,168,240');
  const sun=soft(clamp(p*3-.3));
  for(const q of rays){
    const u=(q.o+t*.16*q.v)%1, zz=mix(6,a1-.4,u), k=sun*Math.sin(u*Math.PI)*.85; if(k<.02)continue;
    const A=to([q.x*(1-u*.55),q.y*(1-u*.55),zz]),B=to([q.x*(1-u*.55),q.y*(1-u*.55),zz+q.l]);
    const c=g.createLinearGradient(A[0],A[1],B[0],B[1]);c.addColorStop(0,`rgba(255,226,160,${k})`);c.addColorStop(1,'rgba(224,176,74,0)');
    g.strokeStyle=c;g.lineWidth=1.4;g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.stroke();
  }
  // приеманата честота тръгва от късите пръти и слиза до дългите
  const at=(N-1)*(1-clamp((p-.02)/.96));
  rods.forEach((d,i)=>{
    const s=i%2?1:-1, k=Math.exp(-((i-at)**2)/1.1), rgb=k>.25?'255,205,110':'150,192,255', w=1.3+k*1.3, e=.62+k*.9;
    glow([.035,.07*s,d.z],[d.L/2,.07*s,d.z],w,e,rgb);glow([-.035,-.07*s,d.z],[-d.L/2,-.07*s,d.z],w,e,rgb);
    for(const c of [to([d.L/2,.07*s,d.z]),to([-d.L/2,-.07*s,d.z])]){g.fillStyle=`rgba(${rgb},${clamp(e)})`;g.beginPath();g.arc(c[0],c[1],1.3+k*1.6,0,7);g.fill()}
  });
  g.globalCompositeOperation='source-over';
  const v='≈ '+Math.round(150/(3*T**at)/10)*10+' MHz'; if(v!==shown)mhz.textContent=shown=v;
}
// рисува се само докато блокът е на екрана
let id=0;const loop=t=>{draw(t);id=requestAnimationFrame(loop)};
new IntersectionObserver(([e])=>{cancelAnimationFrame(id);id=0;if(e.isIntersecting)id=requestAnimationFrame(loop)}).observe(box);
addEventListener('resize',()=>{size();draw(performance.now())});size();draw(0);
}
