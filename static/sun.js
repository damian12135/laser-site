{
// Слънцето до космическото време. Колко е бурно, задават изригванията за 24 часа от NOAA (space.py, data-flares):
// число от 0 до 5 за всяко, цялата част е класът A, B, C, M, X. Местата на дъгите са условни. Визуализация, не снимка.
const box=document.querySelector('.pinbox');
const fl=JSON.parse(box.querySelector('.now').dataset.flares), act=Math.min(1,Math.max(0,((fl[0]??1)-1)/3.4));
Scene(box,document.getElementById('sun'),S=>{
const {gl,prog,buf,use}=S;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), soft=k=>k*k*(3-2*k);
let seed=77;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// дъгите: разпръснати по двата пояса на активност, където са и истинските петна
const spots=fl.map((f,i)=>{const la=(i%2?-1:1)*(.18+.35*rnd()),lo=i*2.4+.5+rnd()*.4;return {c:[Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)*Math.cos(lo)],k:clamp((f-.5)/3.8,.08,1)}});
const loops=[];
for(const {c,k} of spots){
  const e=unit(cross([0,1,0],c)),n=cross(c,e),h=.05+.36*k*k+.07*k,w=h*.55;
  for(let s=0;s<9;s++){const r=.72+.5*rnd(),tw=(rnd()-.5)*.9,d=[0,1,2].map(i=>e[i]*Math.cos(tw)+n[i]*Math.sin(tw)),x=(rnd()-.5)*w*.6;
    for(let j=0;j<70;j++){const u=(j+rnd())/70;loops.push(...c.map((v,i)=>v+n[i]*x),...d.map(v=>v*w*r),...[h*r,u,k])}}
}
const dust=[];for(let i=0;i<5200;i++){const y=1-2*(i+.5)/5200,r=Math.sqrt(1-y*y),a=i*2.399963;dust.push(r*Math.sin(a),y,r*Math.cos(a),rnd(),rnd())}
const B={quad:buf([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),loops:buf(loops),dust:buf(dust)};
const noise=`float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+1.7;a*=.5;}return s;}`;
const cnt=Math.max(1,spots.length), big=2.6;
const P={
 body:prog(`attribute vec2 a;uniform vec2 c,r;varying vec2 u;void main(){u=a*${big.toFixed(1)};gl_Position=vec4(c+u*r,0.,1.);}`,
 `varying vec2 u;uniform mat3 rot;uniform float t,act,e,px;uniform vec4 sp[${cnt}];${noise}
 vec3 ramp(float b){vec3 c=mix(vec3(.16,.030,.004),vec3(.80,.27,.03),smoothstep(.05,.42,b));c=mix(c,vec3(1.,.66,.20),smoothstep(.36,.72,b));return mix(c,vec3(1.,.95,.78),smoothstep(.70,1.25,b));}
 void main(){float r=length(u);vec3 col=vec3(0.);float A=0.;
 if(r<1.){float z=sqrt(1.-r*r);vec3 n=rot*vec3(u,z),g=n+vec3(41.3,17.7,29.1);
  float w=fb(g*2.9+t*.030);float f=fb(g*6.4+w*2.1-t*.022);float fil=pow(1.-abs(2.*fb(g*10.5+w*3.+f*1.2+t*.03)-1.),5.);
  float reg=smoothstep(.60-.14*act,.76-.10*act,fb(g*2.1));
  float b=.10+f*.62+fil*(.16+.10*act)+reg*(.16+.46*act)*(.5+fil)-smoothstep(.36,.26,w)*.16;
  for(int i=0;i<${cnt};i++){float d=1.-dot(n,sp[i].xyz);b+=sp[i].w*(.75*exp(-d*260.)+.30*exp(-d*60.))*(.85+.15*sin(t*2.+float(i)*2.));}
  b+=pow(1.-z,2.6)*.42;float edge=smoothstep(1.,1.-px*1.6,r);col=ramp(b)*edge*e;A=edge*e;}
 vec2 d=u/max(r,.001);float o=max(r-1.,0.);
 float ray=fb(vec3(d*2.3+23.7,t*.035+o*.35+5.)),fine=fb(vec3(d*7.+31.1,t*.05-o*.8+9.));
 float cor=exp(-o*(6.2-2.6*act))*(.20+.85*ray*ray*1.6)+exp(-o*2.1)*.13*(.4+act)*ray*(.6+fine)+exp(-o*34.)*.55;
 cor*=smoothstep(${big.toFixed(1)},1.5,r);
 col+=mix(vec3(1.,.42,.08),vec3(1.,.72,.34),exp(-o*7.))*cor*(1.-A)*e;gl_FragColor=vec4(col,A);}`),
 loops:prog(`attribute vec3 a,d;attribute vec3 q;uniform mat3 inv;uniform vec2 c,r;uniform float t,dpr,e;varying float k;
 void main(){float u=fract(q.y+t*(.05+.05*q.z)),s=sin(u*3.14159);vec3 p=normalize(a+d*cos(u*3.14159))*(1.+q.x*s);p=inv*p;
 float hid=p.z<0.&&length(p.xy)<1.005?0.:1.;k=hid*e*(.30+.55*q.z)*(.55+.45*s);gl_Position=vec4(c+p.xy*r,0.,1.);gl_PointSize=dpr*(1.7+1.5*q.z);}`,
 'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d)*k;gl_FragColor=vec4(vec3(1.,.80,.46)*a,0.);}'),
 dust:prog(`attribute vec3 a;attribute vec2 q;uniform mat3 inv;uniform vec2 c,r;uniform float t,dpr,e,act;varying float k;
 void main(){vec3 n=inv*a;float far=1.-e;
 // докато блокът влиза, частиците се събират в сфера; после малка част отлитат като слънчев вятър
 float wind=step(q.y,.10+.28*act),l=fract(q.x+t*(.035+.07*act)*(.5+q.y));
 float R=1.01+far*far*(.4+2.6*q.x)+wind*e*l*1.5;vec3 p=n*R;float ang=far*far*1.6*(q.x-.3);p.xy=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*p.xy;
 float hid=p.z<0.&&length(p.xy)<1.?mix(1.,0.,e):1.;
 k=hid*mix(.75*smoothstep(0.,.25,e+.12),wind*(1.-l)*smoothstep(0.,.08,l)*.75,e);gl_Position=vec4(c+p.xy*r,0.,1.);gl_PointSize=dpr*(1.3+1.3*q.x);}`,
 'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d)*k;gl_FragColor=vec4(vec3(1.,.68,.28)*a,0.);}')
};
const sp=new Float32Array(cnt*4);spots.forEach((s,i)=>sp.set([...s.c,s.k],i*4));
return now=>{
  const {W,H,D}=S,small=W<=900,p=S.p(),t=(now/1000)%4000,e=soft(clamp(S.enter()+p*1.5-.4)); // събира се, докато блокът влиза и още малко след като спре
  const R=(small?Math.min(W*.34,H*.2):Math.min(W*.24,H*.33))*(1+.09*p),c=small?[.22,.34]:[.42,.02],r=[2*R/W,2*R/H];
  const y=-.5+p*1.5+t*.018,x=.12,cy=Math.cos(y),sy=Math.sin(y),cx=Math.cos(x),sx=Math.sin(x);
  const m=[cy,0,-sy, sy*sx,cx,cy*sx, sy*cx,-sx,cy*cx], inv=[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
  gl.viewport(0,0,W*D,H*D);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const go=(o,b,parts,type,n)=>{const end=use(o,b,parts);gl.uniform2fv(o.u('c'),c);gl.uniform2fv(o.u('r'),r);gl.uniform1f(o.u('t'),t);gl.uniform1f(o.u('e'),e);gl.uniform1f(o.u('act'),act);gl.uniform1f(o.u('dpr'),D);gl.uniformMatrix3fv(o.u('inv'),false,inv);
    if(o===P.body){gl.uniformMatrix3fv(o.u('rot'),false,m);gl.uniform1f(o.u('px'),1/(R*D));gl.uniform4fv(o.u('sp[0]'),sp)}
    gl.drawArrays(type,0,n);end()};
  if(e>0)go(P.body,B.quad,{a:2},gl.TRIANGLES,6);
  if(loops.length)go(P.loops,B.loops,{a:3,d:3,q:3},gl.POINTS,loops.length/9);
  go(P.dust,B.dust,{a:3,q:2},gl.POINTS,dust.length/5);
};
},[1.5,1.25]);
}
