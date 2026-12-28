// Общото за трите 3D сцени (antenna.js, globe.js, sun.js): WebGL, размер, скрол и пестене.
// Рисува се само сцената, която се вижда. Ако устройството не смогва, първо пада резкостта,
// после остава картината .pic. Без WebGL картината стои от началото.
window.Scene=(box,cv,make,dpr=[2,1.75])=>{
  const force=document.documentElement.dataset.scenes==='full'; // само за проверки
  const still=()=>box.classList.add('still');
  const weak=!force&&(navigator.connection?.saveData||navigator.deviceMemory<=1);
  const gl=weak?null:cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return still();
  let max=9,id=0,last=0,slow=0,n=0;
  const S={gl,W:0,H:0,D:1,
    // дял от скрола през блока и колко от него е влязъл отдолу
    p(){const r=box.getBoundingClientRect(),run=r.height-innerHeight;return run>10?Math.min(1,Math.max(0,-r.top/run)):.3},
    enter(){return Math.min(1,Math.max(0,1-box.getBoundingClientRect().top/innerHeight))},
    prog(v,f){
      const p=gl.createProgram(),c={};
      for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,'precision highp float;'+f]]){
        const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);
        if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));
        gl.attachShader(p,h);
      }
      gl.linkProgram(p);
      return {p,u:n=>c[n]??=gl.getUniformLocation(p,n)};
    },
    buf(a,t=gl.ARRAY_BUFFER){const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,t===gl.ARRAY_BUFFER?new Float32Array(a):new Uint16Array(a),gl.STATIC_DRAW);return b},
    // включва програма и полета {име: брой числа}, подредени едно след друго; връща изключването
    use(o,b,parts){
      gl.useProgram(o.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);
      const st=4*Object.values(parts).reduce((a,v)=>a+v),on=[];let off=0;
      for(const [k,v] of Object.entries(parts)){const a=gl.getAttribLocation(o.p,k);if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,v,gl.FLOAT,false,st,off);on.push(a)}off+=v*4}
      return ()=>on.forEach(a=>gl.disableVertexAttribArray(a));
    }
  };
  const size=()=>{S.W=cv.clientWidth;S.H=cv.clientHeight;S.D=Math.min(devicePixelRatio||1,dpr[S.W<900?1:0],max);cv.width=S.W*S.D;cv.height=S.H*S.D};
  size();
  const draw=make(S), stop=()=>{cancelAnimationFrame(id);id=last=0};
  const loop=t=>{
    draw(t);
    if(last&&!force){
      n++;if(t-last>45)slow++;
      if(n>=40){if(slow>24){if(max>1){max=1;size()}else{stop();return still()}}n=slow=0}
    }
    last=t;id=requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e])=>{stop();if(e.isIntersecting&&!box.classList.contains('still'))id=requestAnimationFrame(loop)}).observe(box);
  cv.addEventListener('webglcontextlost',()=>{stop();still()});
  addEventListener('resize',()=>{if(cv.clientWidth!==S.W||cv.clientHeight!==S.H)size()});
  draw(performance.now());box.classList.add('live');
};
