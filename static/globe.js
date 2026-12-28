{
// Глобус от светещи точки: камерата лети със скрола от София до Рожен и до Антарктида.
// Чист WebGL, без библиотеки. Сушата идва от globe-data.js. Зарежда се от motion.js чак когато блокът наближи.
const box=document.getElementById('places'), cv=document.getElementById('globe'), D2R=Math.PI/180;
const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});
const force=document.documentElement.dataset.globe==='full'; // само за проверки
const still=()=>{box.classList.add('still')};
const data=window.GLOBE;
if(!gl||!data||(!force&&(navigator.connection?.saveData||navigator.deviceMemory<=1)))still();
else start();

function start(){
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k, soft=k=>k*k*(3-2*k);
const at=(la,lo,r=1)=>[r*Math.cos(la*D2R)*Math.sin(lo*D2R),r*Math.sin(la*D2R),r*Math.cos(la*D2R)*Math.cos(lo*D2R)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)}, mul=(a,k)=>a.map(v=>v*k), add=(a,b)=>a.map((v,i)=>v+b[i]);
const slerp=(a,b,k)=>{const w=Math.acos(clamp(dot(a,b),-1,1));return w<1e-5?a:add(mul(a,Math.sin((1-k)*w)/Math.sin(w)),mul(b,Math.sin(k*w)/Math.sin(w)))};

// Местата: ТУ – София, обсерваторията Рожен (станцията е до нея), базата на Ливингстън
const TU=at(42.6525,23.3545), RO=at(41.6932,24.7389), BA=at(-62.6409,-60.3647);

const bits=s=>{const b=atob(s),o=[];for(let i=0;i<b.length*8;i++)if(b.charCodeAt(i>>3)>>(i&7)&1)o.push(i);return o};
const GA=Math.PI*(3-Math.sqrt(5)), N=60000;
// точка: x,y,z, вид (0 свят, 1 Балкани, 2 юг, 3 България, 4 граница), случайна фаза
const pts=[]; const put=(p,k)=>pts.push(p[0],p[1],p[2],k,Math.random());
for(const i of bits(data.land)){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),h=i*GA;put([r*Math.sin(h),y,r*Math.cos(h)],0)}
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
cap(data.balkans,42.2,24.1,8,40000,1);cap(data.south,-62.64,-60.36,14,20000,2);
for(let i=1;i<ring.length;i++){const a=at(ring[i-1][1],ring[i-1][0]),b=at(ring[i][1],ring[i][0]),n=Math.ceil(Math.hypot(...sub(a,b))*6371/2.2);for(let j=0;j<n;j++)put(unit(add(mul(a,1-j/n),mul(b,j/n))),4)}

// Лъчите: x,y,z, място по дължината, кой лъч
const arcs=[];
function arc(a,b,h,n,id){for(let i=0;i<=n;i++){const k=i/n,p=mul(slerp(a,b,k),1+h*Math.sin(Math.PI*k)**.8);arcs.push(p[0],p[1],p[2],k,id)}}
arc(TU,RO,.0062,700,0);arc(TU,BA,.34,3200,1);
const pins=[...TU,0,...RO,1,...BA,2];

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
// моделът: тяло, два слънчеви панела с клетки и антена към Земята (x по посоката, y напречно, z навън)
const tri=[],edge=[];
const quad=(a,b,c,d,s)=>{for(const v of [a,b,c,a,c,d])tri.push(...v,s)}, line=(a,b,s)=>edge.push(...a,s,...b,s);
{
  const x=.3,y=.34,z=.36,v=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
  for(const f of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]])quad(...f.map(i=>v[i]),.35);
  for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])line(v[a],v[b],1);
  for(const s of [-1,1]){
    line([0,s*y,0],[0,s*.6,0],1);quad([-.42,s*.6,0],[.42,s*.6,0],[.42,s*2.3,0],[-.42,s*2.3,0],.6);
    for(let i=0;i<=5;i++)line([-.42,s*(.6+i*.34),0],[.42,s*(.6+i*.34),0],i%5?.5:1);
    for(const q of [-.42,0,.42])line([q,s*.6,0],[q,s*2.3,0],q?1:.5);
  }
  for(let i=0;i<20;i++){const a=i*Math.PI/10,b=a+Math.PI/10,c=[Math.cos(a)*.34,Math.sin(a)*.34,-.72],d=[Math.cos(b)*.34,Math.sin(b)*.34,-.72];line(c,d,1);if(i%5===0)line(c,[0,0,-z],.6)}
}

function prog(v,f){
  const p=gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,(t===gl.FRAGMENT_SHADER?'precision highp float;':'')+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.linkProgram(p);const c={};
  return {p,u:n=>c[n]??=gl.getUniformLocation(p,n)};
}
const buf=(a,t=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,t===gl.ARRAY_BUFFER?new Float32Array(a):new Uint16Array(a),gl.STATIC_DRAW);return b};
const B={pts:buf(pts),arcs:buf(arcs),pins:buf(pins),ball:buf(ball),grid:buf(grid),trail:buf(trail),paths:buf(paths),tri:buf(tri),edge:buf(edge),bi:buf(bi,gl.ELEMENT_ARRAY_BUFFER)};
const round='float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.35,d);';
const P={
 trail:prog(`attribute vec2 a;uniform mat4 m;uniform vec3 eye;uniform vec4 q[${sats.length}];uniform float sp[${sats.length}],dpr,t,k;varying vec4 c;
 void main(){int i=int(a.x+.5);vec4 o=q[i];float s=sp[i],u=o.w+s*t-sign(s)*a.y*.30;float I=radians(o.x),O=radians(o.y);
 vec3 p=o.z*(cos(u)*vec3(sin(O),0.,cos(O))+sin(u)*vec3(cos(O)*cos(I),sin(I),-sin(O)*cos(I)));
 gl_Position=m*vec4(p,1.);float h=step(a.y,.001),al=k*mix(pow(1.-a.y,2.)*.34,1.,h)*smoothstep(.25,.7,distance(eye,p));
 gl_PointSize=dpr*mix(1.5,a.x<2.5?0.:4.2,h);c=vec4(mix(vec3(.45,.70,1.),vec3(1.),h),al);}`,
 `varying vec4 c;void main(){${round}gl_FragColor=vec4(c.rgb*a*c.a,0.);}`),
 paths:prog('attribute vec3 a;uniform mat4 m;void main(){gl_Position=m*vec4(a,1.);}','uniform float k;void main(){gl_FragColor=vec4(vec3(.36,.58,1.)*.22*k,0.);}'),
 body:prog('attribute vec4 a;uniform mat4 m,w;varying float s;void main(){s=a.w;gl_Position=m*w*vec4(a.xyz,1.);}',
 'uniform float k,edge;varying float s;void main(){gl_FragColor=edge>.5?vec4(vec3(.72,.87,1.)*s*k,0.):vec4(vec3(.03,.09,.24)*(s+.4)*k,.88*k);}'),
 pts:prog(`attribute vec4 a;attribute float r;uniform mat4 m;uniform vec3 eye;uniform float dpr,near,south,t,size;varying vec4 c;
 void main(){vec3 p=a.xyz;gl_Position=m*vec4(p*1.0008,1.);float w=gl_Position.w,k=a.w;
 vec3 v=normalize(eye-p);float f=max(dot(p,v),0.);
 float light=.42+.75*max(dot(p,normalize(vec3(-.35,.55,.75))),0.);
 float tw=.82+.18*sin(t*1.6+r*40.);
 vec3 blue=vec3(.42,.66,1.),pale=vec3(.80,.90,1.);
 float al;vec3 col=mix(blue,pale,r*.6);float s=size/w;
 if(k<.5){al=light*tw*(1.-.9*max(near,south));s=clamp(s,1.5,3.2);}
 else if(k<1.5){al=near*.42*tw*smoothstep(.9903,.9955,dot(p,vec3(.30250,.67172,.67620)));s=clamp(s*.5,1.2,2.);}
 else if(k<2.5){al=south*.8*tw;s=clamp(s*.6,1.3,2.4);}
 else if(k<3.5){al=near*(.75+.25*r)*tw*clamp(.42/w,.3,1.);s=clamp(s*.6,1.4,2.6);col=mix(vec3(.62,.80,1.),vec3(1.),r);}
 else{al=near*clamp(.42/w,.15,1.);s=1.9;col=vec3(1.,.80,.40);}
 al*=smoothstep(.02,.35,f);gl_PointSize=s*dpr*1.35;c=vec4(col,al);if(al<.01)gl_Position=vec4(9.,9.,9.,1.);}`,
 `varying vec4 c;void main(){${round}gl_FragColor=vec4(c.rgb*a*c.a,0.);}`),
 arcs:prog(`attribute vec4 a;attribute float r;uniform mat4 m;uniform float dpr,t;uniform vec2 on,off;uniform float wide;varying vec4 c;
 void main(){gl_Position=m*vec4(a.xyz,1.);float o=r<.5?on.x:on.y,z=r<.5?off.x:off.y,k=a.w;
 float line=smoothstep(o,o-.02,k)*z;
 float q=fract(k-t*(r<.5?.35:.16)*1.);float pulse=pow(q,14.);float head=smoothstep(.05,0.,abs(k-o))*step(o,.995);
 float al=line*(.30+1.1*pulse)+head*z;gl_PointSize=dpr*wide*(1.5+1.4*pulse+(wide>1.5?.6:2.2)*head);
 c=vec4(mix(vec3(.95,.70,.28),vec3(1.,.95,.8),clamp(pulse+head,0.,1.)),wide>1.5?al*.10:al);if(al<.005)gl_Position=vec4(9.,9.,9.,1.);}`,
 `varying vec4 c;void main(){${round}gl_FragColor=vec4(c.rgb*a*c.a,0.);}`),
 pins:prog(`attribute vec4 a;uniform mat4 m;uniform vec3 eye;uniform float dpr;uniform vec3 on;varying float o;
 void main(){vec3 p=a.xyz*1.001;gl_Position=m*vec4(p,1.);gl_Position.z-=.0005*gl_Position.w;gl_PointSize=64.*dpr;o=a.w<.5?on.x:a.w<1.5?on.y:on.z;o*=smoothstep(.0,.2,dot(a.xyz,normalize(eye-p)));}`,
 `uniform float t;varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;float q=fract(t*.5);
 float core=smoothstep(.15,.10,d),glow=pow(max(1.-d,0.),3.)*.55,ring=smoothstep(.05,0.,abs(d-.15-q*.8))*(1.-q);
 vec3 c=mix(vec3(1.,.74,.30),vec3(1.,.97,.88),core);float a=(core+glow+ring*.8)*o;gl_FragColor=vec4(c*a,core*o);}`),
 ball:prog('attribute vec3 a;uniform mat4 m;varying vec3 n;void main(){n=a;gl_Position=m*vec4(a*.9985,1.);}',
 `uniform vec3 eye;uniform float near;varying vec3 n;void main(){vec3 v=normalize(eye-n);float f=max(dot(n,v),0.);float l=max(dot(n,normalize(vec3(-.35,.55,.75))),0.);
 vec3 c=vec3(.010,.022,.052)+vec3(.012,.034,.085)*l;c+=vec3(.16,.42,.95)*pow(1.-f,3.6)*(1.-.75*near)*(.30+.9*l);gl_FragColor=vec4(c,1.);}`),
 halo:prog('attribute vec3 a;uniform mat4 m;varying vec3 n;void main(){n=a*1.16;gl_Position=m*vec4(n,1.);}',
 `uniform vec3 eye;varying vec3 n;void main(){vec3 d=normalize(n-eye);float b=length(cross(eye,d));float l=.35+.9*max(dot(normalize(eye+d*dot(-eye,d)),normalize(vec3(-.35,.55,.75))),0.);
 float k=clamp((1.16-b)/.16,0.,1.);gl_FragColor=vec4(vec3(.14,.38,.92)*pow(k,3.2)*.62*l,0.);}`),
 grid:prog('attribute vec3 a;uniform mat4 m;uniform vec3 eye;varying float f;void main(){f=max(dot(a,normalize(eye-a)),0.);gl_Position=m*vec4(a,1.);}',
 'uniform float k;varying float f;void main(){gl_FragColor=vec4(vec3(.25,.42,.75)*.20*smoothstep(0.,.5,f)*k,0.);}')
};

const satQ=new Float32Array(sats.flatMap(q=>q.slice(0,4))), satV=new Float32Array(sats.map(q=>q[4]));
let W=0,H=0,D=1,max=2;
function size(){W=cv.clientWidth;H=cv.clientHeight;D=Math.min(devicePixelRatio||1,W<900?1.75:2,max);cv.width=W*D;cv.height=H*D}

// Спирки на камерата: дял от скрола, посока, колко към центъра на Земята гледа, разстояние, наклон
const M=at(42.35,24.95);
const stops=[[0,at(24,-28),.196,5.1,.12],[.2,at(41,20),.13,2.5,.42],[.32,at(42,21),.12,2.2,.46],[.48,M,0,.215,.72],[.62,M,0,.2,.66],[.82,BA,0,.78,.62],[1,BA,0,.62,.5]];
function camera(p){
  let i=1;while(i<stops.length-1&&p>stops[i][0])i++;
  const a=stops[i-1],b=stops[i],k=soft(clamp((p-a[0])/(b[0]-a[0]))),far=i===5?Math.sin(Math.PI*k**.7):0;
  // на излитане първо се вдига, после се върти
  const turn=i===5?soft(clamp((k-.2)/.65)):k, d=Math.exp(mix(Math.log(a[3]),Math.log(b[3]),k)+far*2.35);
  return {dir:slerp(a[1],b[1],turn),s:Math.max(0,1-(mix(a[2],b[2],k)+.17*far)*d),d,tilt:mix(a[4],b[4],k)*(1-.6*far)};
}
const mm=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o};
function view(p,t){
  const c=camera(p),T=c.dir,n=unit(sub([0,1,0],mul(T,T[1]))),asp=W/H,fit=Math.max(1,1.02/asp);
  const L=mul(T,c.s),sway=Math.sin(t*.22)*.05,e=cross(n,T);
  const back=unit(add(add(mul(T,Math.cos(c.tilt)),mul(n,-Math.sin(c.tilt))),mul(e,sway)));
  const eye=add(L,mul(back,c.d*fit)),z=back,x=unit(cross(n,z)),y=cross(z,x);
  const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  const f=1/Math.tan(15*D2R),nr=c.d*fit*.12,fr=9*fit,wide=W>900;
  // мястото стои вдясно на компютър и горе на телефон
  const ox=wide?.34:0,oy=wide?0:.34;
  const Q=[f/asp,0,0,0,0,f,0,0,-ox,-oy,(fr+nr)/(nr-fr),-1,0,0,2*fr*nr/(nr-fr),0];
  return {m:mm(Q,V),eye,d:c.d,dir:T};
}
const labels=[...box.querySelectorAll('.pin-l')].map((e,i)=>({e,p:[TU,RO,BA][i]}));
function use(o,b,n,extra){
  gl.useProgram(o.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);
  const a=gl.getAttribLocation(o.p,'a'),st=(n+(extra?1:0))*4;
  gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,st,0);
  const r=extra?gl.getAttribLocation(o.p,'r'):-1;
  if(r>=0){gl.enableVertexAttribArray(r);gl.vertexAttribPointer(r,1,gl.FLOAT,false,st,n*4)}
  return ()=>{gl.disableVertexAttribArray(a);if(r>=0)gl.disableVertexAttribArray(r)};
}
function draw(now){
  const r=box.getBoundingClientRect(),run=r.height-innerHeight,p=run>10?clamp(-r.top/run):.25,t=now/1000;
  const {m,eye,d,dir}=view(p,t),near=clamp((1.1-d)/.6)*clamp((dir[1]-.3)*4),south=clamp((2-d)/.9)*clamp((-dir[1]-.45)*5);
  gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const base=(o,b,n,x)=>{const end=use(o,b,n,x);gl.uniformMatrix4fv(o.u('m'),false,m);gl.uniform3fv(o.u('eye'),eye);gl.uniform1f(o.u('dpr'),D);gl.uniform1f(o.u('t'),t%1000);return end};
  let end;
  gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
  end=base(P.halo,B.ball,3);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,B.bi);gl.drawElements(gl.TRIANGLES,bi.length,gl.UNSIGNED_SHORT,0);end();
  gl.depthMask(true);gl.cullFace(gl.BACK);
  end=base(P.ball,B.ball,3);gl.uniform1f(P.ball.u('near'),near);gl.drawElements(gl.TRIANGLES,bi.length,gl.UNSIGNED_SHORT,0);end();
  gl.disable(gl.CULL_FACE);gl.depthMask(false);
  end=base(P.grid,B.grid,3);gl.uniform1f(P.grid.u('k'),1-near);gl.drawArrays(gl.LINES,0,grid.length/3);end();
  end=base(P.pts,B.pts,4,true);gl.uniform1f(P.pts.u('near'),near);gl.uniform1f(P.pts.u('south'),south);gl.uniform1f(P.pts.u('size'),W>900?9:11);gl.drawArrays(gl.POINTS,0,pts.length/5);end();
  // сателитите се скриват, когато камерата е ниско над България
  const sky=clamp((d-.45)/.7);
  if(sky>0){
    end=base(P.paths,B.paths,3);gl.uniform1f(P.paths.u('k'),sky);gl.drawArrays(gl.LINES,0,paths.length/3);end();
    end=base(P.trail,B.trail,2);gl.uniform4fv(P.trail.u('q'),satQ);gl.uniform1fv(P.trail.u('sp'),satV);gl.uniform1f(P.trail.u('k'),sky);gl.drawArrays(gl.POINTS,0,trail.length/2);end();
    for(const q of sats.slice(0,3)){
      const u=q[3]+q[4]*(t%1000),c=orbit(q,u),z=unit(c),x=unit(sub(orbit(q,u+.01*Math.sign(q[4])),c)),y=cross(z,x),k=sky*clamp((Math.hypot(...sub(eye,c))-.3)/.4),S=.046;
      if(k<=0)continue;
      const w=new Float32Array([...mul(x,S),0,...mul(y,S),0,...mul(z,S),0,...c,1]);
      for(const [b,l,type,e] of [[B.tri,tri,gl.TRIANGLES,0],[B.edge,edge,gl.LINES,1]]){end=base(P.body,b,4);gl.uniformMatrix4fv(P.body.u('w'),false,w);gl.uniform1f(P.body.u('k'),k);gl.uniform1f(P.body.u('edge'),e);gl.drawArrays(type,0,l.length/4);end()}
    }
  }
  // първият лъч тръгва при кацането над Рожен, вторият лети заедно с камерата
  const a0=soft(clamp((p-.42)/.08)),a1=soft(clamp((p-.63)/.19));
  for(const w of [5,1]){end=base(P.arcs,B.arcs,4,true);gl.uniform1f(P.arcs.u('wide'),w);gl.uniform2f(P.arcs.u('on'),a0*1.02,a1*1.02);gl.uniform2f(P.arcs.u('off'),a0>0?1-clamp((p-.64)/.06):0,a1>0?1:0);gl.drawArrays(gl.POINTS,0,arcs.length/5);end()}
  const show=[soft(clamp((p-.1)/.08)),soft(clamp((p-.44)/.06)),soft(clamp((p-.78)/.05))];
  end=base(P.pins,B.pins,4);gl.uniform3fv(P.pins.u('on'),show);gl.drawArrays(gl.POINTS,0,3);end();
  labels.forEach(({e,p:q},i)=>{
    const c=[0,1,2,3].map(j=>m[j]*q[0]+m[4+j]*q[1]+m[8+j]*q[2]+m[12+j]),front=dot(q,unit(sub(eye,q)))>.08;
    const hide=i===1?p>.66:i===0?p>.7:false;
    e.style.opacity=front&&!hide&&c[3]>0?show[i].toFixed(2):0;
    e.style.transform=`translate(${((c[0]/c[3]+1)/2*W).toFixed(1)}px,${((1-c[1]/c[3])/2*H).toFixed(1)}px)`;
  });
}
// Рисува се само докато се вижда. Ако устройството не смогва, първо пада резкостта, после остава картина.
let id=0,last=0,slow=0,n=0;
const loop=t=>{
  draw(t);
  if(last&&!force){n++;if(t-last>45)slow++;if(n>=40){if(slow>24){if(max>1){max=1;size()}else{off();still();return}}n=slow=0}}
  last=t;id=requestAnimationFrame(loop);
};
const off=()=>{cancelAnimationFrame(id);id=0;last=0};
const io=new IntersectionObserver(([e])=>{off();if(e.isIntersecting&&!box.classList.contains('still'))id=requestAnimationFrame(loop)});
cv.addEventListener('webglcontextlost',()=>{off();io.disconnect();still()});
addEventListener('resize',()=>{if(cv.clientWidth!==W||cv.clientHeight!==H)size()});
size();draw(performance.now());box.classList.add('live');io.observe(box);
}
}
