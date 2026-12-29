{
// Логопериодична антена: в началото е от светещи линии, при скрол металните части долитат и се сглобяват.
// Дължините на прътите следват f = c / 2L за 50–1000 MHz. Това е схематичен модел, не чертеж на истинската антена.
// Моделът се описва в build(): за друг модел (например от STL) се подава списък от части със същите полета.
const box=document.getElementById('about'), mhz=document.getElementById('mhz'), range=mhz.textContent, mhzUnit=range.split(' ').pop();
Scene(box,document.getElementById('ant'),S=>{
const {gl,prog,buf,use}=S;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k, soft=k=>k*k*(3-2*k);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
const N=18, T=20**(-1/(N-1)), mesh=[], lines=[], foot=-2.9;

// връх: място, нормала, откъде долита, ред на сглобяване, материал (0 алуминий, 1 стомана, 2 пластмаса, 3 злато, 10+ прът)
function vert(p,n,o,q,m){mesh.push(...p,...n,...o,q,m)}
function tube(a,b,r0,r1,seg,o,q,m){
  const d=unit(sub(b,a)),x=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),y=cross(d,x),at=(c,r,t)=>add(add(c,x,Math.cos(t)*r),y,Math.sin(t)*r);
  for(let i=0;i<seg;i++){
    const t=i*2*Math.PI/seg,u=(i+1)*2*Math.PI/seg,n=at([0,0,0],1,t),w=at([0,0,0],1,u),A=at(a,r0,t),B=at(a,r0,u),C=at(b,r1,u),D=at(b,r1,t);
    vert(A,n,o,q,m);vert(B,w,o,q,m);vert(C,w,o,q,m);vert(A,n,o,q,m);vert(C,w,o,q,m);vert(D,n,o,q,m);
    vert(b,d,o,q,m);vert(D,d,o,q,m);vert(C,d,o,q,m);const e=d.map(v=>-v);vert(a,e,o,q,m);vert(B,e,o,q,m);vert(A,e,o,q,m);
  }
}
function block(c,s,o,q,m){
  for(let k=0;k<3;k++)for(const g of [-1,1]){
    const n=[0,0,0];n[k]=g;const u=(k+1)%3,v=(k+2)%3,P=(i,j)=>{const p=[...c];p[k]+=g*s[k];p[u]+=i*s[u];p[v]+=j*s[v];return p};
    const f=[P(-1,-1),P(1,-1),P(1,1),P(-1,1)];for(const i of g>0?[0,1,2,0,2,3]:[0,2,1,0,3,2])vert(f[i],n,o,q,m);
  }
}
const line=(a,b,al,q)=>lines.push([a,b,al,q]);
function frame(c,s,q){
  const P=(i,j,k)=>[c[0]+i*s[0],c[1]+j*s[1],c[2]+k*s[2]];
  for(const i of [-1,1])for(const j of [-1,1]){line(P(-1,i,j),P(1,i,j),.55,q);line(P(i,-1,j),P(i,1,j),.55,q);line(P(i,j,-1),P(i,j,1),.55,q)}
}
function build(){
  const rods=[];let z=0;
  for(let i=0;i<N;i++){const L=3*T**i;rods.push({L,z});z+=L*.21}
  const len=z;for(const r of rods)r.z-=len*.45;
  const a0=rods[0].z-.14,a1=rods[N-1].z+.14,mid=(a0+a1)/2,half=(a1-a0)/2;
  // мачтата се вдига отдолу нагоре
  const m=.11,up=y=>.30*(y-foot)/(-.34-foot);
  const bar=(a,b,r,k)=>{const q=up(Math.min(a[1],b[1])),o=[a[0]*7,.25,a[2]*7];tube(a,b,r,r,6,o,q,1);line(a,b,k,q)};
  for(const [x,w] of [[-m,-m],[m,-m],[m,m],[-m,m]])for(let y=foot;y<-.36;y+=.64)bar([x,y,w],[x,Math.min(y+.64,-.34),w],.0125,.42);
  for(let y=-.34,i=0;y>foot+.2;y-=.32,i++){const s=i%2?1:-1;
    for(const [a,b] of [[[-m*s,y,-m],[m*s,y-.32,-m]],[[m*s,y,m],[-m*s,y-.32,m]],[[-m,y,-m*s],[-m,y-.32,m*s]],[[m,y,m*s],[m,y-.32,-m*s]]])bar(a,b,.006,.26)}
  // ротатор и скоби
  block([0,-.345,0],[.17,.014,.17],[0,1.2,0],.31,1);tube([0,-.335,0],[0,-.17,0],.115,.105,28,[0,1.4,0],.34,2);
  tube([0,-.262,0],[0,-.248,0],.121,.121,28,[0,1.5,0],.36,3);block([0,-.155,0],[.15,.014,.15],[0,1.6,0],.38,1);
  frame([0,-.25,0],[.16,.1,.16],.35);
  for(const s of [-1,1]){block([s*.062,-.06,0],[.012,.10,.07],[s*1.2,0,0],.42,1)}
  // двете успоредни греди и изолаторите между тях
  for(const s of [-1,1]){block([0,s*.07,mid],[.032,.02,half],[0,0,s*4.5],.44,0);frame([0,s*.07,mid],[.032,.02,half],.46);for(const e of [a0,a1])block([0,s*.07,e],[.036,.024,.008],[0,0,s*4.5],.47,2)}
  for(let i=0;i<=6;i++){const q=a0+.06+(a1-a0-.12)*i/6;block([0,0,q],[.014,.05,.014],[0,.9,0],.5+.01*i,2);line([0,-.05,q],[0,.05,q],.5,.5)}
  // прътите, от най-дългия към най-късия; половинките са на двете греди, на кръст
  rods.forEach((d,i)=>{const s=i%2?1:-1,q=.55+.45*i/(N-1),r=.015-.0055*i/(N-1);
    for(const g of [1,-1]){const y=.07*s*g,x=g*d.L/2,o=[g*2.6,0,0];
      tube([g*.03,y,d.z],[x,y,d.z],r,r*.8,12,o,q,10+i);tube([g*.028,y,d.z],[g*.062,y,d.z],r*1.9,r*1.7,14,o,q,3);
      tube([x-g*.004,y,d.z],[x+g*.012,y,d.z],r*1.05,r*.9,12,o,q,2);line([g*.035,y,d.z],[x,y,d.z],.62,q)}});
  // кабелът и конекторът в късия край
  tube([0,0,a1-.02],[0,0,a1+.05],.022,.022,16,[0,0,2],.98,3);
  // обтяжки и кръгове по земята: остават линии
  for(let i=0;i<3;i++){const t=i*2.094+.5;line([0,-1.1,0],[Math.cos(t)*1.9,foot,Math.sin(t)*1.9],.2,9)}
  for(const r of [.8,1.9,3.2])for(let i=0;i<48;i++){const t=i*Math.PI/24,u=t+Math.PI/24;line([Math.cos(t)*r,foot,Math.sin(t)*r],[Math.cos(u)*r,foot,Math.sin(u)*r],.15,9)}
  return a1;
}
const a1=build(), BM=buf(mesh), count=mesh.length/11;
const quads=l=>l.flatMap(([a,b,k,q])=>[[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]].flatMap(([e,s])=>[...a,...b,e,s,k,q]));
const lq=quads(lines), BL=buf(lq), BR=gl.createBuffer();

const metal=prog(`attribute vec3 a,n,o;attribute vec2 q;uniform mat4 m,v;uniform float b,at;varying vec3 N,P;varying float M,K,G;
 void main(){K=clamp((b*1.32-q.x)/.30,0.,1.);float e=1.-K;vec3 p=a+o*e*e*e;N=mat3(v)*n;vec4 w=v*vec4(p,1.);P=w.xyz;M=q.y;
 G=q.y>9.5?exp(-pow(q.y-10.-at,2.)/1.1):0.;gl_Position=K<=0.?vec4(9.,9.,9.,1.):m*vec4(p,1.);}`,
`varying vec3 N,P;varying float M,K,G;
 vec3 env(vec3 r,float s){
  vec3 c=mix(vec3(.030,.042,.070),vec3(.24,.32,.46),smoothstep(-.7,1.,r.y));
  c+=vec3(2.1,1.98,1.8)*smoothstep(.70-s,.97,dot(r,normalize(vec3(-.45,.75,.50))));
  c+=vec3(.34,.46,.70)*smoothstep(.60-s,1.,dot(r,normalize(vec3(.95,.15,-.45))));
  c+=vec3(.65,.80,1.05)*smoothstep(.16+s,.0,abs(r.y-.25))*smoothstep(-.1,.7,r.z);
  c+=vec3(.42,.29,.12)*smoothstep(.5-s,.95,dot(r,normalize(vec3(-.8,-.45,.2))));return c;}
 void main(){vec3 n=normalize(N),v=normalize(-P),r=normalize(reflect(-v,n)+vec3(P.xy*.16,0.));float f=pow(1.-max(dot(n,v),0.),5.);
 vec3 f0=vec3(.80,.83,.87);float s=.18,d=.10;
 if(M>.5&&M<1.5){f0=vec3(.42,.46,.52);s=.30;d=.10;}else if(M>1.5&&M<2.5){f0=vec3(.045);s=.35;d=.035;}else if(M>2.5&&M<3.5){f0=vec3(.98,.70,.28);s=.15;d=.12;}
 vec3 c=env(r,s)*mix(f0,vec3(1.),f);float l=max(dot(n,normalize(vec3(-.45,.75,.50))),0.);c+=f0*d*(.6+2.2*l);
 float flash=smoothstep(.45,.85,K)*(1.-smoothstep(.85,1.,K));
 c+=vec3(.35,.62,1.2)*flash*.9+vec3(2.6,1.6,.50)*G;
 c=c/(1.+c*.45);float A=smoothstep(0.,.25,K);gl_FragColor=vec4(pow(c,vec3(.88))*A,A);}`);
const glow=prog(`attribute vec3 a,z;attribute vec4 e;uniform mat4 m;uniform vec2 px;uniform float b,all,wide;varying float s;varying float k;
 void main(){vec4 A=m*vec4(a,1.),B=m*vec4(z,1.);vec2 d=(B.xy/B.w-A.xy/A.w)*px;float l=length(d);d=l>.001?d/l:vec2(1.,0.);
 vec4 p=e.x<.5?A:B;p.xy+=(vec2(-d.y,d.x)*e.y+d*(e.x*2.-1.)*.5)*wide/px*p.w;s=e.y;gl_Position=p;
 float K=e.w>5.?0.:clamp((b*1.32-e.w)/.30,0.,1.);k=e.z*all*(1.-smoothstep(.55,1.,K))*clamp(1.9-p.w*.13,.3,1.4);}`,
`uniform vec3 col;uniform float wide;varying float s,k;void main(){float d=abs(s)*wide;float c=smoothstep(1.3,.3,d)*1.1+exp(-d*.55)*.34*(1.-abs(s));gl_FragColor=vec4(col*c*k,0.);}`);

let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const rays=Array.from({length:34},()=>({x:(rnd()-.5)*6,y:(rnd()-.5)*4+.4,o:rnd(),l:.5+rnd()*.9,v:.6+rnd()*.7}));
const L={a:3,z:3,e:4};
let shown='';
return now=>{
  const {W,H,D}=S,small=W<=900,p=S.p(),t=now/1000;
  const made=clamp((p-.06)/.66),work=soft(clamp((p-.72)/.06)),run=clamp((p-.76)/.22);
  const yaw=mix(-.95,.62,soft(p))+Math.sin(t*.25)*.05,pitch=mix(.34,.10,p);
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const R=small?Math.min(W*.25,H*.23):Math.min(W*.15,H*.2)*(1+.14*soft(p)),ox=small?0:mix(.47,.52,p),oy=small?.12:1-2*mix(.38,.44,p),E=7;
  // изглед: камерата е на 7 единици, мястото на екрана е (ox, oy)
  // q=−x·sy+z·cy, x'=x·cy+z·sy, y'=y·cp−q·sp, дълбочина d=y·sp+q·cp; окото гледа по −z
  const V=new Float32Array([cy,sy*sp,sy*cp,0, 0,cp,-sp,0, sy,-cy*sp,-cy*cp,0, 0,0,-E,1]);
  const fx=2*R*E/W,fy=2*R*E/H,n=1.5,f=16,Q=[fx,0,0,0,0,fy,0,0,-ox,-oy,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0],M=new Float32Array(16);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=Q[k*4+j]*V[i*4+k];M[i*4+j]=s}
  const at=(N-1)*(1-run);
  gl.viewport(0,0,W*D,H*D);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
  let end=use(metal,BM,{a:3,n:3,o:3,q:2});
  gl.uniformMatrix4fv(metal.u('m'),false,M);gl.uniformMatrix4fv(metal.u('v'),false,V);gl.uniform1f(metal.u('b'),made);gl.uniform1f(metal.u('at'),work>0?at:99);
  if(made>0)gl.drawArrays(gl.TRIANGLES,0,count);end();
  gl.depthMask(false);
  const wide=(small?7:9)*D,draw=(b,c,col,all)=>{end=use(glow,b,L);gl.uniformMatrix4fv(glow.u('m'),false,M);gl.uniform2f(glow.u('px'),W*D/2,H*D/2);gl.uniform1f(glow.u('b'),made);gl.uniform1f(glow.u('all'),all);gl.uniform1f(glow.u('wide'),wide);gl.uniform3fv(glow.u('col'),col);gl.drawArrays(gl.TRIANGLES,0,c);end()};
  draw(BL,lq.length/10,[.50,.70,1],1);
  // лъчите от Слънцето летят към готовата антена
  if(work>0){
    const now=[];
    for(const q of rays){const u=(q.o+t*.16*q.v)%1,z=mix(6,a1-.4,u),s=1-u*.55,k=work*Math.sin(u*Math.PI)*.8;if(k>.02)now.push([[q.x*s,q.y*s,z],[q.x*s,q.y*s,z+q.l],k,9])}
    const r=quads(now);gl.bindBuffer(gl.ARRAY_BUFFER,BR);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(r),gl.DYNAMIC_DRAW);
    draw(BR,r.length/10,[1,.80,.42],1);
  }
  const v=work>.5?'≈ '+Math.round(150/(3*T**at)/10)*10+' '+mhzUnit:range;if(v!==shown)mhz.textContent=shown=v;
};
});
}
