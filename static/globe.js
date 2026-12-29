{
// Полет с радиосигнала: от София до Рожен, нагоре към спътник и през океана до Антарктида. Земята стои неподвижна.
// Чист WebGL, без библиотеки. Сушата идва от globe-data.js. Общото за сцените е в scene.js.
const SRC=document.currentScript.src,box=document.getElementById('places'), D2R=Math.PI/180, data=window.GLOBE;
Scene(box,document.getElementById('globe'),S=>{
const {gl,prog,buf}=S;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k, soft=k=>k*k*(3-2*k);
const at=(la,lo,r=1)=>[r*Math.cos(la*D2R)*Math.sin(lo*D2R),r*Math.sin(la*D2R),r*Math.cos(la*D2R)*Math.cos(lo*D2R)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)}, mul=(a,k)=>a.map(v=>v*k), add=(a,b)=>a.map((v,i)=>v+b[i]);
const slerp=(a,b,k)=>{const w=Math.acos(clamp(dot(a,b),-1,1));return w<1e-5?a:add(mul(a,Math.sin((1-k)*w)/Math.sin(w)),mul(b,Math.sin(k*w)/Math.sin(w)))};

// Местата: ТУ – София, обсерваторията Рожен (станцията е до нея), базата на Ливингстън
const TU=at(42.6525,23.3545), RO=at(41.6932,24.7389), BA=at(-62.6409,-60.3647);

const bits=s=>{const b=atob(s),o=[];for(let i=0;i<b.length*8;i++)if(b.charCodeAt(i>>3)>>(i&7)&1)o.push(i);return o};
const GA=Math.PI*(3-Math.sqrt(5)), N=60000;
// точка: x,y,z, вид (0 свят, 1 Балкани, 3 България, 4 граница), случайна фаза
const pts=[]; const put=(p,k)=>pts.push(p[0],p[1],p[2],k,Math.random());
for(const i of bits(data.land)){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),h=i*GA;if(y>-.88)put([r*Math.sin(h),y,r*Math.cos(h)],0)}
const ring=[];for(let i=0;i<data.bg.length;i+=2)ring.push([data.bg[i],data.bg[i+1]]);
const inside=(x,y)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[d,e]=ring[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
function cap(s,la,lo,rad,M,kind){
  const c=at(la,lo),n=unit(sub([0,1,0],mul(c,c[1]))),e=cross(n,c);
  for(const k of bits(s)){
    const cr=1-(1-Math.cos(rad*D2R))*(k+.5)/M,sr=Math.sqrt(1-cr*cr),h=k*GA;
    const p=add(mul(c,cr),add(mul(n,sr*Math.cos(h)),mul(e,sr*Math.sin(h))));
    const bg=kind===1&&inside(Math.atan2(p[0],p[2])/D2R,Math.asin(p[1])/D2R);
    put(p,bg?3:kind);
  }
}
cap(data.balkans,42.2,24.1,8,40000,1);
for(let i=1;i<ring.length;i++){const a=at(ring[i-1][1],ring[i-1][0]),b=at(ring[i][1],ring[i][0]),n=Math.ceil(Math.hypot(...sub(a,b))*6371/2.2);for(let j=0;j<n;j++)put(unit(add(mul(a,1-j/n),mul(b,j/n))),4)}

// Лъчите: x,y,z, място по дължината, кой лъч
const arcs=[];
function arc(a,b,h,n,id){for(let i=0;i<=n;i++){const k=i/n,p=mul(slerp(a,b,k),1+h*Math.sin(Math.PI*k)**.8);arcs.push(p[0],p[1],p[2],k,id)}}
// спътникът, покрай който минава камерата, стои на едно място по пътя от Рожен към базата
const KS=.2,SAT=mul(slerp(RO,BA,KS),1.36);
const ray=(a,b,n,id)=>{for(let i=0;i<=n;i++){const k=i/n;arcs.push(...add(mul(a,1-k),mul(b,k)),k,id)}};
arc(TU,RO,.012,900,0);ray(RO,SAT,1700,1);
for(let i=0;i<=5200;i++){const k=i/5200;arcs.push(...mul(slerp(unit(SAT),BA,k),1+.36*Math.cos(k*Math.PI/2)**.8),k,2)}
const pins=[...TU,0,...RO,1,...BA,2];

// Ледът на Антарктида: две картини от tools/antarctica.py, гледани отвесно над полюса и над базата
const ice=['ice.webp','ice-base.webp'].map((f,i)=>{
  const tx=gl.createTexture(),im=new Image(),q={tx,on:0};gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  im.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
    const af=gl.getExtension('EXT_texture_filter_anisotropic');if(af)gl.texParameteri(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,8);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);q.on=1};
  q.load=()=>{q.load=()=>{};im.src=new URL('img/'+f+new URL(SRC).search,SRC)};return q;
});
// Плътна тъмна сфера, която скрива гърба, и ореолът около нея
const ball=[],bi=[],U=128,V=96;
for(let v=0;v<=V;v++)for(let u=0;u<=U;u++)ball.push(...at(90-180*v/V,360*u/U));
for(let v=0;v<V;v++)for(let u=0;u<U;u++){const a=v*(U+1)+u,b=a+U+1;bi.push(a,b,a+1,a+1,b,b+1)}
const grid=[];
for(let la=-60;la<=60;la+=30)for(let i=0;i<120;i++)grid.push(...at(la,i*3,1.0005),...at(la,i*3+3,1.0005));
for(let lo=0;lo<360;lo+=30)for(let i=0;i<50;i++)grid.push(...at(-75+i*3,lo,1.0005),...at(-72+i*3,lo,1.0005));

// Сателити: илюстрация с истински височини и наклони, но с ускорено движение.
// наклон, възел, радиус на орбитата, начало, скорост
const sats=[[51.6,20,1.25,.4,.16],[97.6,75,1.36,2.6,-.13],[63.4,140,1.5,4.4,.11]];
for(let i=0;i<26;i++)sats.push([[53,97.6,51.6,70,87.4][i%5],i*360/26*1.7,1.07+((i*37)%19)*.011,i*2.4,.2*(i%2?1:-1)*(1-.012*i)]);
const plane=([inc,node])=>{const I=inc*D2R,O=node*D2R;return [[Math.sin(O),0,Math.cos(O)],[Math.cos(O)*Math.cos(I),Math.sin(I),-Math.sin(O)*Math.cos(I)]]};
const orbit=(q,u)=>{const [a,b]=plane(q);return mul(add(mul(a,Math.cos(u)),mul(b,Math.sin(u))),q[2])};
const trail=[],TR=46;
sats.forEach((q,i)=>{for(let k=0;k<TR;k++)trail.push(i,k/TR)});
const paths=[];sats.slice(0,3).forEach(q=>{for(let i=0;i<240;i++)paths.push(...orbit(q,i*Math.PI/120),...orbit(q,(i+1)*Math.PI/120))});
// Спътникът отблизо: триъгълници с място, нормала и материал (0 златно фолио, 1 слънчев панел, 2 метал, 3 бяла чиния, 4 излъчвател).
// Материали: 0 бял корпус, 1 слънчево крило, 2 графит, 3 чиния, 4 златна светлина, 5 двигател, 6 антенна решетка.
// Оси: x по посоката на полета, y по крилата, z навън от Земята.
const craft=[];
const face=(p,n,k)=>{for(const i of [0,1,2,0,2,3])craft.push(...p[i],...(n.length===4?n[i]:n),k)};
const flat=(a,b,c,d,k)=>{const n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n);if(l>1e-9)face([a,b,c,d],mul(n,1/l),k)};
// корпус от сечения [x, полуширина, полувисочина, скосяване, отместване по z]
function loft(S,k){const ring=([x,w,h,c,z=0])=>[[w,h-c],[w-c,h],[c-w,h],[-w,h-c],[-w,c-h],[c-w,-h],[w-c,-h],[w,c-h]].map(([y,q])=>[x,y,q+z]);
  const R=S.map(ring);for(let i=1;i<R.length;i++)for(let j=0;j<8;j++){const q=(j+1)%8;flat(R[i-1][j],R[i-1][q],R[i][q],R[i][j],k)}
  for(const e of [R[0],R[R.length-1]]){flat(e[0],e[1],e[2],e[3],k);flat(e[4],e[5],e[6],e[7],k);flat(e[0],e[3],e[4],e[7],k)}}
// плоча: четириъгълник в равнината xy с дебелина
function slab(q,z,h,k,e=2){const u=q.map(([x,y])=>[x,y,z+h]),d=q.map(([x,y])=>[x,y,z-h]);flat(...u,k);flat(...d,k);for(let i=0;i<4;i++){const j=(i+1)%4;flat(u[i],u[j],d[j],d[i],e)}}
function tube(a,b,r0,r1,k,N=12){const d=unit(sub(b,a)),e=unit(cross(d,Math.abs(d[0])<.9?[1,0,0]:[0,1,0])),f=cross(d,e),q=i=>add(mul(e,Math.cos(i*2*Math.PI/N)),mul(f,Math.sin(i*2*Math.PI/N)));
  for(let i=0;i<N;i++){const m=q(i),n=q(i+1);face([add(a,mul(m,r0)),add(a,mul(n,r0)),add(b,mul(n,r1)),add(b,mul(m,r1))],[m,n,n,m],k)}}
function dish(c,ax,R,deep){const e=unit(cross(ax,[0,1,0])),f=cross(ax,e),N=48,M=8;
  const q=(i,j)=>{const a=j*2*Math.PI/N,x=i/M*R,d=add(mul(e,Math.cos(a)),mul(f,Math.sin(a)));return [add(add(c,mul(d,x)),mul(ax,deep*(i/M)**2)),unit(sub(ax,mul(d,2*deep*i/M/R)))]};
  for(let i=0;i<M;i++)for(let j=0;j<N;j++){const v=[q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)];face(v.map(x=>x[0]),v.map(x=>x[1]),3)}
  tube(c,add(c,mul(ax,R*.62)),.022,.012,2);tube(add(c,mul(ax,R*.6)),add(c,mul(ax,R*.68)),.03,.075,4,20)}
// корпусът: удължен, скосен, с графитен пояс и светеща линия
loft([[-.62,.17,.13,.05],[-.5,.25,.2,.07],[.34,.25,.2,.07],[.66,.13,.1,.04,-.03],[.74,.08,.06,.025,-.04]],0);
loft([[-.2,.262,.212,.074],[.06,.262,.212,.074]],2);
for(const g of [-1,1]){
  slab([[-.46,g*.2525],[.32,g*.2525],[.32,g*.2555],[-.46,g*.2555]],.03,.007,4,4);
  slab([[-.46,g*.1],[-.24,g*.1],[-.24,g*.112],[-.46,g*.112]],.201,.002,4,4);slab([[.1,g*.1],[.33,g*.1],[.33,g*.112],[.1,g*.112]],.201,.002,4,4)}
// крилата: тънки, леко стреловидни, по четири панела
for(const g of [-1,1]){
  tube([-.07,g*.25,0],[-.07,g*.5,0],.03,.03,2);tube([-.07,g*.4,0],[-.07,g*.44,0],.04,.04,4,16);
  const X=y=>[.3-(y-.5)*.055,-.42+(y-.5)*.015];
  for(let i=0;i<4;i++){const a=.5+i*.78,b=a+.75,[f0,r0]=X(a),[f1,r1]=X(b);
    slab([[f0,g*a],[f1,g*b],[r1,g*b],[r0,g*a]],0,.007,1);
    slab([[f0+.014,g*a],[f1+.014,g*b],[f1,g*b],[f0,g*a]],0,.012,2);slab([[r0,g*a],[r1,g*b],[r1-.014,g*b],[r0-.014,g*a]],0,.012,2)}
  const y=.5+4*.78-.03,[f,q]=X(y);slab([[f+.014,g*y],[f-.02,g*(y+.03)],[q+.02,g*(y+.03)],[q-.014,g*y]],0,.012,2);tube([f-.02,g*(y+.015),0],[f+.03,g*(y+.015),0],.012,.006,4,8);
}
// антенната решетка гледа към Земята, чинията напред и надолу
loft([[-.44,.3,.018,.012,-.235],[.3,.3,.018,.012,-.235]],2);slab([[-.42,-.28],[.28,-.28],[.28,.28],[-.42,.28]],-.256,.002,6);
tube([.6,0,-.05],[.8,0,-.1],.03,.03,2);dish([.8,0,-.12],unit([.75,0,-.65]),.3,.09);
// двигатели отзад, звездни датчици и две тънки антени отгоре
for(const [y,z] of [[-.085,-.05],[.085,-.05],[0,.06]]){tube([-.6,y,z],[-.7,y,z],.045,.06,2,20);tube([-.66,y,z],[-.661,y,z],.052,0,5,24)}
tube([.2,.12,.19],[.25,.12,.27],.035,.045,2,16);tube([.2,-.12,.19],[.25,-.12,.27],.035,.045,2,16);
for(const g of [-1,1])tube([-.4,g*.14,.19],[-.72,g*.26,.46],.008,.003,2,6);

const B={craft:buf(craft),pts:buf(pts),arcs:buf(arcs),pins:buf(pins),ball:buf(ball),grid:buf(grid),trail:buf(trail),paths:buf(paths),bi:buf(bi,gl.ELEMENT_ARRAY_BUFFER)};
const round='float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.35,d);';
const P={
 trail:prog(`attribute vec2 a;uniform mat4 m;uniform vec3 eye;uniform vec4 q[${sats.length}];uniform float sp[${sats.length}],dpr,t,k;varying vec4 c;
 void main(){int i=int(a.x+.5);vec4 o=q[i];float s=sp[i],u=o.w+s*t-sign(s)*a.y*.30;float I=radians(o.x),O=radians(o.y);
 vec3 p=o.z*(cos(u)*vec3(sin(O),0.,cos(O))+sin(u)*vec3(cos(O)*cos(I),sin(I),-sin(O)*cos(I)));
 gl_Position=m*vec4(p,1.);float h=step(a.y,.001),al=k*mix(pow(1.-a.y,2.)*.34,1.,h)*smoothstep(.25,.7,distance(eye,p));
 gl_PointSize=dpr*mix(1.5,4.2,h);c=vec4(mix(vec3(.45,.70,1.),vec3(1.),h),al);}`,
 `varying vec4 c;void main(){${round}gl_FragColor=vec4(c.rgb*a*c.a,0.);}`),
 paths:prog('attribute vec3 a;uniform mat4 m;void main(){gl_Position=m*vec4(a,1.);}','uniform float k;void main(){gl_FragColor=vec4(vec3(.36,.58,1.)*.22*k,0.);}'),
 craft:prog(`attribute vec3 a,n;attribute float q;uniform mat4 m,w;varying vec3 o,v,wp;varying float k;void main(){o=a;k=q;v=mat3(w)*n;vec4 p=w*vec4(a,1.);wp=p.xyz;gl_Position=m*p;}`,
 `uniform vec3 eye,L;uniform float t,on,px;varying vec3 o,v,wp;varying float k;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
 // отражение: синя Земя отдолу, тъмно небе и две меки светли ивици като в студио
 vec3 env(vec3 d,vec3 up){float e=dot(d,up),s=dot(d,L);return mix(vec3(.09,.27,.70),vec3(.012,.018,.04),smoothstep(-.8,-.05,e))+vec3(.10,.24,.55)*exp(-abs(e+.5)*8.)+vec3(.75,.85,1.)*(smoothstep(.55,.75,s)*.55+smoothstep(.06,0.,abs(s-.25))*.22);}
 // тънка линия на всяка стъпка g, гладка според големината на пиксела
 float ln(float x,float g,float w){float d=abs(fract(x/g+.5)-.5)*g;return (1.-smoothstep(w,w+px*1.3,d))*clamp(w*2.5/px,0.,1.);}
 void main(){vec3 e=normalize(eye-wp),n=normalize(v),up=normalize(wp);if(dot(n,e)<0.)n=-n;
 vec3 r=reflect(-e,n),base=vec3(.055,.062,.078),glow=vec3(0.);float nv=max(dot(n,e),0.),f=pow(1.-nv,4.),d=max(dot(n,L),0.),gl=60.,sp=.7,rf=.35;
 if(k<.5){float s=max(ln(o.x+.03,.17,.0022),ln(o.y,.19,.0018)*step(.19,abs(o.z)));base=vec3(.80,.84,.90)*(.93+.07*h(floor(vec2(o.x+.03,o.y)/vec2(.17,.19)+.5)))*(1.-.75*s);gl=40.;sp=.35;rf=.16;}
 else if(k<1.5){float y=abs(o.y)-.5;vec2 c=floor(vec2(o.x/.09,y/.13));float s=max(ln(o.x,.09,.003),ln(y,.13,.003)),b=ln(o.x,.0225,.0006)*.35;
  base=mix(vec3(.012,.035,.16),vec3(.10,.05,.26),pow(1.-nv,1.5))*(.8+.45*h(c));base=mix(base,vec3(.40,.52,.72),max(s*.55,b));gl=140.;sp=1.1;rf=.62;}
 else if(k>2.5&&k<3.5){base=vec3(.88,.91,.96);gl=30.;sp=.3;rf=.12;}
 else if(k>5.5){vec2 g=vec2(o.x,o.y+.035*mod(floor(o.x/.07),2.))/.07,q=fract(g)-.5;float R=length(q),z=length(floor(g))*.55-t*3.;
  base=vec3(.03,.036,.05);glow=vec3(1.,.70,.28)*smoothstep(.30,.18,R)*(.25+on*(.45+.75*pow(.5+.5*sin(z),3.)))+vec3(.3,.42,.6)*.25*smoothstep(.06,.0,abs(R-.40));}
 vec3 c=base*(d*1.1+.05+vec3(.10,.22,.50)*max(-dot(n,up),0.))+env(r,up)*(rf+f*.6)*mix(vec3(1.),base+.35,.5)+vec3(1.,.97,.92)*pow(max(dot(r,L),0.),gl)*sp+glow;
 if(k>3.5&&k<4.5)c=vec3(1.,.74,.32)*(.75+.7*on*(.7+.3*sin(t*4.)));
 if(k>4.5&&k<5.5){float q=min(length(o.yz-vec2(-.085,-.05)),min(length(o.yz-vec2(.085,-.05)),length(o.yz-vec2(0.,.06))))/.052;c=mix(vec3(.9,1.1,1.25),vec3(.02,.13,.36),smoothstep(.0,.95,q))*(.92+.08*sin(t*9.));}
 c=c/(1.+.18*c);gl_FragColor=vec4(pow(c,vec3(.80)),1.);}`),
 pts:prog(`attribute vec4 a;attribute float r;uniform mat4 m;uniform vec3 eye;uniform float dpr,near,t,size;varying vec4 c;
 void main(){vec3 p=a.xyz;gl_Position=m*vec4(p*1.0008,1.);float w=gl_Position.w,k=a.w;
 vec3 v=normalize(eye-p);float f=max(dot(p,v),0.);
 float light=.42+.75*max(dot(p,normalize(vec3(-.35,.55,.75))),0.);
 float tw=.82+.18*sin(t*1.6+r*40.);
 vec3 blue=vec3(.42,.66,1.),pale=vec3(.80,.90,1.);
 float al;vec3 col=mix(blue,pale,r*.6);float s=size/w;
 if(k<.5){al=light*tw*(1.-.9*near);s=clamp(s,1.5,3.2);}
 else if(k<1.5){al=near*.42*tw*smoothstep(.9903,.9955,dot(p,vec3(.30250,.67172,.67620)));s=clamp(s*.5,1.2,2.);}
 else if(k<3.5){al=near*(.75+.25*r)*tw*clamp(.28/w,.3,1.);s=clamp(s*.6,1.4,2.6);col=mix(vec3(.62,.80,1.),vec3(1.),r);}
 else{al=near*clamp(.42/w,.15,1.);s=1.9;col=vec3(1.,.80,.40);}
 al*=smoothstep(.02,.35,f);gl_PointSize=s*dpr*1.35;c=vec4(col,al);if(al<.01)gl_Position=vec4(9.,9.,9.,1.);}`,
 `varying vec4 c;void main(){${round}gl_FragColor=vec4(c.rgb*a*c.a,0.);}`),
 arcs:prog(`attribute vec4 a;attribute float r;uniform mat4 m;uniform float dpr,t;uniform vec3 on,off;uniform float wide;varying vec4 c;
 void main(){gl_Position=m*vec4(a.xyz,1.);float o=r<.5?on.x:r<1.5?on.y:on.z,z=r<.5?off.x:r<1.5?off.y:off.z,k=a.w;
 float line=smoothstep(o,o-.02,k)*z;
 float q=fract(k*(r<1.5?1.:3.)-t*.35);float pulse=pow(q,14.);float head=smoothstep(.05,0.,abs(k-o))*step(o,.995);
 float al=line*(.30+1.1*pulse)+head*z;gl_PointSize=dpr*wide*(1.5+1.4*pulse+(wide>1.5?.6:2.2)*head);
 c=vec4(mix(vec3(.95,.70,.28),vec3(1.,.95,.8),clamp(pulse+head,0.,1.)),wide>1.5?al*.10:al);if(al<.005)gl_Position=vec4(9.,9.,9.,1.);}`,
 `varying vec4 c;void main(){${round}gl_FragColor=vec4(c.rgb*a*c.a,0.);}`),
 pins:prog(`attribute vec4 a;uniform mat4 m;uniform vec3 eye;uniform float dpr;uniform vec3 on;varying float o;
 void main(){vec3 p=a.xyz*1.001;gl_Position=m*vec4(p,1.);gl_Position.z-=.0005*gl_Position.w;gl_PointSize=64.*dpr;o=a.w<.5?on.x:a.w<1.5?on.y:on.z;o*=smoothstep(.0,.2,dot(a.xyz,normalize(eye-p)));}`,
 `uniform float t;varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;float q=fract(t*.5);
 float core=smoothstep(.15,.10,d),glow=pow(max(1.-d,0.),3.)*.55,ring=smoothstep(.05,0.,abs(d-.15-q*.8))*(1.-q);
 vec3 c=mix(vec3(1.,.74,.30),vec3(1.,.97,.88),core);float a=(core+glow+ring*.8)*o;gl_FragColor=vec4(c*a,core*o);}`),
 ball:prog('attribute vec3 a;uniform mat4 m;varying vec3 n;void main(){n=a;gl_Position=m*vec4(a*.9985,1.);}',
 `uniform vec3 eye,c1,e1,n1;uniform float near;uniform sampler2D i0,i1;uniform vec2 on;varying vec3 n;
 void main(){vec3 q=normalize(n),v=normalize(eye-n);float f=max(dot(n,v),0.);float l=max(dot(n,normalize(vec3(-.35,.55,.75))),0.);
 vec3 c=vec3(.010,.022,.052)+vec3(.012,.034,.085)*l;
 vec2 u=vec2(q.x,-q.z)/sin(radians(36.))*.5+.5,w=vec2(dot(q,e1),-dot(q,n1))/sin(radians(9.))*.5+.5;
 vec4 A=texture2D(i0,u)*on.x,B=texture2D(i1,w)*on.y;
 if(q.y>0.)A=vec4(0.);if(dot(q,c1)<.9)B=vec4(0.);
 float in1=smoothstep(1.,.72,length(w*2.-1.))*on.y;if(dot(q,c1)<.9)in1=0.;
 vec4 I=mix(A,B,in1);c=c*(1.-I.a)+I.rgb*(.5+.5*f);
 c+=vec3(.16,.42,.95)*pow(1.-f,3.6)*(1.-.75*near)*max(.30+.9*l,.55*smoothstep(-.6,-.9,q.y));gl_FragColor=vec4(c,1.);}`),
 halo:prog('attribute vec3 a;uniform mat4 m;varying vec3 n;void main(){n=a*1.16;gl_Position=m*vec4(n,1.);}',
 `uniform vec3 eye;varying vec3 n;void main(){vec3 d=normalize(n-eye);float b=length(cross(eye,d));float l=.35+.9*max(dot(normalize(eye+d*dot(-eye,d)),normalize(vec3(-.35,.55,.75))),0.);
 float k=clamp((1.16-b)/.16,0.,1.);gl_FragColor=vec4(vec3(.14,.38,.92)*pow(k,3.2)*.62*l,0.);}`),
 grid:prog('attribute vec3 a;uniform mat4 m;uniform vec3 eye;varying float f;void main(){f=max(dot(a,normalize(eye-a)),0.);gl_Position=m*vec4(a,1.);}',
 'uniform float k;varying float f;void main(){gl_FragColor=vec4(vec3(.25,.42,.75)*.20*smoothstep(0.,.5,f)*k,0.);}')
};

const satQ=new Float32Array(sats.flatMap(q=>q.slice(0,4))), satV=new Float32Array(sats.map(q=>q[4]));
let W=0,H=0,D=1;
// Полетът: дял от скрола, къде е камерата (ширина, дължина, височина в земни радиуси), накъде гледа (точка или [посока, наклон] в градуси),
// зрителен ъгъл и колко мястото да е изместено встрани от текста. Между спирките всичко се мени плавно, без завъртане на Земята.
const M=at(42.55,24.6);
const fly=k=>{const p=slerp(RO,BA,k),q=slerp(RO,BA,k+.01),d=unit(sub(q,mul(p,dot(p,q)))),e=unit(cross([0,1,0],p)),n=cross(p,e);
  return [Math.asin(p[1])/D2R,Math.atan2(p[0],p[2])/D2R,Math.atan2(dot(d,e),dot(d,n))/D2R]};
// спирка по пътя Рожен – база: дял от пътя, градуси встрани, височина, поглед (точка или [отклонение, наклон])
const leg=(p,k,side,h,look,fov,o)=>{const [la,lo,az]=fly(k),u=at(la,lo),e=unit(cross([0,1,0],u)),n=cross(u,e),A=(az+90)*D2R,q=unit(add(u,mul(add(mul(n,Math.cos(A)),mul(e,Math.sin(A))),Math.tan(side*D2R))));
  return [p,Math.asin(q[1])/D2R,Math.atan2(q[0],q[2])/D2R,h,look.length===2?[az+look[0],look[1]]:look,fov,o]};
const keys=[
  [0,34.2,23.4,.17,M,30,1],[.13,37.2,23.2,.105,at(42.75,24),30,1],
  [.2,36.8,23.9,.1,at(42.3,24.1),30,1],[.3,36.6,25,.1,at(42,24.8),30,1],[.43,36.9,24.9,.115,at(42,24.7),31,1],
  leg(.5,.035,2,.2,SAT,42,.4),leg(.55,.105,2.5,.275,SAT,42,.35),leg(.6,.144,3.2,.335,SAT,44,.3),leg(.65,.158,3.8,.43,SAT,46,.25),
  leg(.71,.2,4,.475,[0,-34],48,.15),leg(.76,.4,1,.46,[0,-35],46,.1),leg(.84,.66,0,.42,[0,-37],44,.2),[.91,-47,-55,.47,at(-66,-61),40,1],[1,-52,-59,.4,at(-69.5,-63),42,1]
];
const frame=(la,lo)=>{const u=at(la,lo),e=unit(cross([0,1,0],u));return [u,e,cross(u,e)]};
const path=keys.map(([p,la,lo,h,look,fov,o])=>{
  let a=look;
  if(look.length===3){const [u,e,n]=frame(la,lo),v=unit(sub(look,mul(u,1+h)));a=[Math.atan2(dot(v,e),dot(v,n))/D2R,Math.asin(dot(v,u))/D2R]}
  return [p,la,lo,Math.log(h),a[0],a[1],fov,o];
});
for(let i=1;i<path.length;i++)while(Math.abs(path[i][4]-path[i-1][4])>180)path[i][4]+=path[i][4]<path[i-1][4]?360:-360;
// монотонна крива през спирките (Fritsch – Carlson): няма нито рязко спиране, нито прескачане
const slope=path.map((k,i)=>k.map((v,c)=>{
  if(!c||!i||i===path.length-1)return 0;
  const a=path[i-1],b=path[i+1],x=k[0]-a[0],y=b[0]-k[0],d=(v-a[c])/x,e=(b[c]-v)/y;return d*e<=0?0:3*(x+y)/((2*y+x)/d+(y+2*x)/e);
}));
function camera(p){
  let i=0;while(i<path.length-2&&p>path[i+1][0])i++;
  const a=path[i],b=path[i+1],w=b[0]-a[0],k=clamp((p-a[0])/w),k2=k*k,k3=k2*k;
  return a.map((v,c)=>c?v*(2*k3-3*k2+1)+slope[i][c]*w*(k3-2*k2+k)+b[c]*(3*k2-2*k3)+slope[i+1][c]*w*(k3-k2):p);
}
const mm=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o};
function view(p,t){
  const [,la,lo,lh,az,pi,fov,o]=camera(p),h=Math.exp(lh),[u,e,n]=frame(la,lo),asp=W/H,wide=W>900;
  const A=(az+Math.sin(t*.22)*1.1)*D2R,I=(pi+Math.sin(t*.17)*.5)*D2R,go=add(mul(n,Math.cos(A)),mul(e,Math.sin(A)));
  const eye=mul(u,1+h),z=mul(add(mul(go,Math.cos(I)),mul(u,Math.sin(I))),-1),y=add(mul(go,-Math.sin(I)),mul(u,Math.cos(I))),x=cross(y,z);
  const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  const f=1/(Math.tan(fov/2*D2R)*Math.max(1,.86/asp)),far=Math.hypot(...sub(eye,SAT)),nr=Math.max(.015,Math.min(h*.5,.05,far-.14)),fr=6;
  // мястото стои вдясно на компютър и горе на телефон
  const ox=wide?.34*o:0,oy=wide?0:.34*o;
  const Q=[f/asp,0,0,0,0,f,0,0,-ox,-oy,(fr+nr)/(nr-fr),-1,0,0,2*fr*nr/(nr-fr),0];
  return {m:mm(Q,V),eye,far};
}
const IB=frame(-65,-61);
const labels=[...box.querySelectorAll('.pin-l')].map((e,i)=>({e,p:[TU,RO,BA][i]}));
const use=(o,b,n,x)=>S.use(o,b,x?{a:n,r:1}:{a:n});
return now=>{
  ({W,H,D}=S);const p=S.p(),t=now/1000;
  const {m,eye,far}=view(p,t),near=soft(clamp((.62-Math.hypot(...sub(eye,M)))/.3));
  gl.viewport(0,0,W*D,H*D);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const base=(o,b,n,x)=>{const end=use(o,b,n,x);gl.uniformMatrix4fv(o.u('m'),false,m);gl.uniform3fv(o.u('eye'),eye);gl.uniform1f(o.u('dpr'),D);gl.uniform1f(o.u('t'),t%1000);return end};
  let end;
  gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
  end=base(P.halo,B.ball,3);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,B.bi);gl.drawElements(gl.TRIANGLES,bi.length,gl.UNSIGNED_SHORT,0);end();
  gl.depthMask(true);gl.cullFace(gl.BACK);
  end=base(P.ball,B.ball,3);gl.uniform1f(P.ball.u('near'),near);if(p>.4)ice.forEach(q=>q.load());
  ice.forEach((q,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,q.tx);gl.uniform1i(P.ball.u('i'+i),i)});gl.activeTexture(gl.TEXTURE0);
  gl.uniform2f(P.ball.u('on'),ice[0].on,ice[1].on);['c1','e1','n1'].forEach((k,i)=>gl.uniform3fv(P.ball.u(k),IB[i]));gl.drawElements(gl.TRIANGLES,bi.length,gl.UNSIGNED_SHORT,0);end();
  gl.disable(gl.CULL_FACE);gl.depthMask(false);
  end=base(P.grid,B.grid,3);gl.uniform1f(P.grid.u('k'),1-near);gl.drawArrays(gl.LINES,0,grid.length/3);end();
  end=base(P.pts,B.pts,4,true);gl.uniform1f(P.pts.u('near'),near);gl.uniform1f(P.pts.u('size'),W>900?9:11);gl.drawArrays(gl.POINTS,0,pts.length/5);end();
  // другите сателити се скриват, когато камерата е ниско над България
  const sky=clamp((Math.hypot(...eye)-1.13)/.12)*(1-.75*clamp((p-.86)/.04))*clamp((p-.44)/.04);
  if(sky>0){
    end=base(P.paths,B.paths,3);gl.uniform1f(P.paths.u('k'),sky);gl.drawArrays(gl.LINES,0,paths.length/3);end();
    end=base(P.trail,B.trail,2);gl.uniform4fv(P.trail.u('q'),satQ);gl.uniform1fv(P.trail.u('sp'),satV);gl.uniform1f(P.trail.u('k'),sky);gl.drawArrays(gl.POINTS,0,trail.length/2);end();
  }
  // сигналът върви малко пред камерата: нагоре към спътника, надолу към Рожен, после към базата
  const a0=soft(clamp((p-.12)/.17)),a1=soft(clamp((p-.44)/.13)),a2=soft(clamp((p-.61)/.27));
  if(p>.44&&p<.82){
    const zz=unit(SAT),q=slerp(RO,BA,KS+.02),xx=unit(sub(q,mul(zz,dot(q,zz)))),yy=cross(zz,xx),S0=.05,roll=-.14+Math.sin(t*.12)*.05,cr=Math.cos(roll),sr=Math.sin(roll);
    const Y=add(mul(yy,cr),mul(zz,sr)),Z=add(mul(zz,cr),mul(yy,-sr)),L=unit(add(add(mul(xx,-.55),mul(zz,.55)),mul(yy,-.6)));
    const w=new Float32Array([...mul(xx,S0),0,...mul(Y,S0),0,...mul(Z,S0),0,...SAT,1]);
    gl.disable(gl.BLEND);gl.depthMask(true);
    end=S.use(P.craft,B.craft,{a:3,n:3,q:1});gl.uniformMatrix4fv(P.craft.u('m'),false,m);gl.uniformMatrix4fv(P.craft.u('w'),false,w);gl.uniform3fv(P.craft.u('eye'),eye);gl.uniform1f(P.craft.u('t'),t%1000);gl.uniform1f(P.craft.u('on'),clamp((a1-.95)/.05));gl.uniform3fv(P.craft.u('L'),L);gl.uniform1f(P.craft.u('px'),far/S0/(H*D)*.85);
    gl.drawArrays(gl.TRIANGLES,0,craft.length/7);end();gl.enable(gl.BLEND);gl.depthMask(false);
  }
  for(const w of [5,1]){end=base(P.arcs,B.arcs,4,true);gl.uniform1f(P.arcs.u('wide'),w);gl.uniform3f(P.arcs.u('on'),a0*1.02,a1*1.02,a2*1.02);gl.uniform3f(P.arcs.u('off'),a0>0?1-clamp((p-.44)/.05):0,a1>0?1-clamp((p-.7)/.04):0,a2>0?1:0);gl.drawArrays(gl.POINTS,0,arcs.length/5);end()}
  const show=[1,soft(clamp((p-.27)/.04)),soft(clamp((p-.87)/.04))];
  end=base(P.pins,B.pins,4);gl.uniform3fv(P.pins.u('on'),show);gl.drawArrays(gl.POINTS,0,3);end();
  labels.forEach(({e,p:q},i)=>{
    const c=[0,1,2,3].map(j=>m[j]*q[0]+m[4+j]*q[1]+m[8+j]*q[2]+m[12+j]),front=dot(q,unit(sub(eye,q)))>.08;
    const hide=i<2&&p>.46;
    e.style.opacity=front&&!hide&&c[3]>0?show[i].toFixed(2):0;
    e.style.transform=`translate(${((c[0]/c[3]+1)/2*W).toFixed(1)}px,${((1-c[1]/c[3])/2*H).toFixed(1)}px)`;
  });
};
});
}
