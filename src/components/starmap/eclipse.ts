import {clamp,mix,random,smooth,tau} from './math';
import {idleSteps,quiet} from './motion';

// 先把吸积盘的多层细线、背光弧、日冕烙在一块底片上。每帧只投射星迹和移动底片。
function* corona(size:number){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=size;
  const c=sheet.getContext('2d',{willReadFrequently:true})!,rng=random(83);
  c.translate(size/2,size/2);c.scale(size/1000,size/1000);
  const halo=c.createRadialGradient(0,0,98,0,0,442);
  halo.addColorStop(0,'#ffffdb');halo.addColorStop(.094,'#fda950bd');
  halo.addColorStop(.34,'#c557392f');halo.addColorStop(1,'#8654af00');
  c.fillStyle=halo;c.fillRect(-500,-500,1000,1000);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<510;i++){
    if(i%32===0)yield;
    const k=rng(),span=142+k*342;
    c.strokeStyle=i%6?'#ff9942':'#fff6cb';c.globalAlpha=.008+(1-k)*.19*rng();
    c.lineWidth=.3+1.7*rng();c.beginPath();
    c.moveTo(-span,0);
    c.bezierCurveTo(-112,-15-k*21,-188,-148-k*64,0,-133-k*67);
    c.bezierCurveTo(158,-126-k*84,130,-28,span,0);c.stroke();
    c.beginPath();c.ellipse(0,0,span,17+k*28,0,0,tau);c.stroke();
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.fillStyle='#010107';c.strokeStyle='#ffdf9a';c.lineWidth=2.5;
  c.beginPath();c.arc(0,0,109,0,tau);c.fill();c.stroke();
  c.strokeStyle='#fc9a52';c.lineWidth=1;
  c.beginPath();c.arc(0,0,102,0,tau);c.stroke();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<300;i++){
    if(i%48===0)yield;
    const a=rng(),span=174+a*285;
    c.globalAlpha=(1-a)*.16;c.lineWidth=.5+rng()*1.6;
    c.strokeStyle=i%2?'#ef7a34':'#ffdeb3';
    c.beginPath();c.ellipse(0,0,span,18+a*29,0,0,Math.PI);c.stroke();
  }
  return sheet;
}

// 每条轨迹是一小块沿切线旋转的矩形。在局部坐标中求圆弧边缘，保留原来六档线宽与配色。
function trails(canvas:HTMLCanvasElement,stars:number[][]){
  const gl=canvas.getContext('webgl2',{antialias:false,depth:false,stencil:false});
  if(!gl)return;
  const program=gl.createProgram()!;
  const shader=(type:number,source:string)=>{
    const s=gl.createShader(type)!;
    gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s);gl.deleteShader(s);
  };
  shader(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    layout(location=0)in vec4 star;
    uniform vec4 view;
    uniform vec4 phase;
    out vec2 local;
    flat out vec4 arc;
    void main(){
      float k=clamp(phase.x*(1.03+star.z*.49),0.,1.);
      float r=mix(star.y*phase.z,.095*phase.w,k);
      float halfArc=.0025+.075*k;
      float angle=star.x+k*k*4.2+phase.y*1.5*star.z+halfArc;
      vec2 radial=vec2(cos(angle),sin(angle));
      float grade=floor(star.w*6.);
      float width=.275+.13*grade;
      vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
      local=vec2(r,0.)+q*vec2(width+1.+r*(1.-cos(halfArc)),r*sin(halfArc)+1.);
      vec2 point=view.zw+mat2(radial,vec2(-radial.y,radial.x))*local;
      gl_Position=vec4((point/view.xy*2.-1.)*vec2(1.,-1.),0.,1.);
      arc=vec4(r,tan(halfArc),width,grade);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 local;
    flat in vec4 arc;
    uniform float rise;
    out vec4 color;
    void main(){
      float d=abs(length(local)-arc.x);
      float coverage=clamp(arc.z+.5-d,0.,1.)-max(.5-arc.z-d,0.);
      float alpha=rise*coverage*clamp(.5+local.x*arc.y-abs(local.y),0.,1.);
      vec3 rgb=arc.w>=4.?vec3(188.,220.,255.):vec3(255.,218.,158.);
      color=vec4(rgb/255.,1.)*alpha;
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  gl.useProgram(program);
  const view=gl.getUniformLocation(program,'view'),phase=gl.getUniformLocation(program,'phase'),alpha=gl.getUniformLocation(program,'rise');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(stars.flat()),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(0,1);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return (x:number,y:number,depth:number,rise:number,t:number)=>{
    const w=canvas.width,h=canvas.height,shade=rise*.55;
    gl.viewport(0,0,w,h);
    gl.clearColor(shade/255,3*shade/255,14*shade/255,shade);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(view,w,h,x,y);gl.uniform1f(alpha,rise);
    gl.uniform4f(phase,depth,t,Math.hypot(w,h)*.62,Math.min(w,h));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,stars.length);
  };
}

export function eclipse(stamp:()=>boolean){
  const root=document.getElementById('eclipse') as HTMLDialogElement;
  const moon=document.getElementById('touch-moon')!,stage=document.getElementById('stage')!;
  let canvas=root.querySelector('canvas')!;
  const note=root.querySelector<HTMLElement>('[role=status]')!;
  const rng=random(125);
  let last=0,count=0,frame=0,timer=0;
  const stars=Array.from({length:680},()=>[rng()*tau,Math.sqrt(rng()),rng(),rng()]);
  let cancel=()=>{},job:ReturnType<typeof corona>|undefined;
  let disc:HTMLCanvasElement|undefined,orbit:ReturnType<typeof trails>;
  let pixels=0,initialized=false;
  function init(){
    if(initialized)return;
    initialized=true;canvas.width=canvas.height=1;
    orbit=trails(canvas,stars);
    if(orbit)orbit(0,0,0,0,0);
    else if(!canvas.getContext('2d')){
      const fresh=canvas.cloneNode() as HTMLCanvasElement;
      canvas.replaceWith(fresh);canvas=fresh;
    }
  }
  function advance(size:number){
    if(size!==pixels){
      disc=undefined;pixels=size;job=corona(size);
    }
    if(disc)return false;
    const piece=job!.next();
    if(piece.done){
      // 从 CPU 画布一次性复制到可合成画布，避免在第五击集中上传吸积盘。
      const ready=document.createElement('canvas');
      ready.width=ready.height=size;
      ready.getContext('2d')!.drawImage(piece.value,0,0);
      disc=ready;job=undefined;return false;
    }
    return true;
  }
  const resolution=(w:number,h:number)=>Math.min(1550,Math.ceil(Math.min(w,h)*1.6));
  function warm(){
    cancel();
    if(root.open||quiet())return;
    cancel=idleSteps(()=>{
      if(root.open||quiet())return false;
      if(!initialized){init();return true}
      return advance(resolution(innerWidth,innerHeight));
    });
  }
  function restore(){
    disc?.remove();delete stage.dataset.eclipsed;
    stage.style.removeProperty('transform');stage.style.removeProperty('opacity');
  }
  function finish(){
    clearTimeout(timer);cancelAnimationFrame(frame);
    restore();root.close();canvas.width=canvas.height=1;
    moon.focus({preventScroll:true});
    warm();
  }
  root.oncancel=e=>{e.preventDefault();finish()};
  root.querySelector('button')!.onclick=finish;
  function play(){
    const bounds=moon.getBoundingClientRect();
    const mx=bounds.x+bounds.width/2,my=bounds.y+bounds.height/2;
    const saved=stamp();
    note.querySelector('span')!.textContent=saved?'月食 · 集星册留印':'月食 · 此印仅本页可见';
    root.showModal();note.hidden=true;
    cancel();
    function seal(){
      note.hidden=false;canvas.hidden=true;
      restore();
      timer=window.setTimeout(finish,1450);
    }
    if(quiet()){seal();return}
    init();
    const pen=orbit?null:canvas.getContext('2d');
    if(!orbit&&!pen){seal();return}
    stage.dataset.eclipsed='';
    canvas.hidden=false;
    const w=root.clientWidth,h=root.clientHeight;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const size=Math.min(w,h),reach=Math.hypot(w,h)*.62;
    while(advance(resolution(w,h))){/* 访客在首次预热完成前已叩满五次 */}
    const plate=disc!;
    plate.className='corona';plate.style.width=plate.style.height=size+'px';
    plate.style.opacity='0';canvas.after(plate);
    const start=performance.now();
    function draw(now:number){
      const t=clamp((now-start)/4160);
      if(t>=1||quiet()){seal();return}
      const pull=smooth(.08,.51,t),release=smooth(.56,1,t),depth=pull-release;
      const rise=smooth(0,.32,t)*(1-smooth(.69,1,t));
      const x=mix(mx,w*.5,rise),y=mix(my,h*.5,rise);
      stage.style.transform='rotate('+depth*87+'deg) scale('+(1-depth*.992)+')';
      stage.style.opacity=String(1-smooth(.43,.88,depth));
      if(orbit)orbit(x,y,depth,rise,t);
      else{
        const c=pen!;
        c.clearRect(0,0,w,h);
        c.fillStyle='rgba(1,3,14,'+rise*.55+')';c.fillRect(0,0,w,h);
        c.save();c.translate(x,y);
        c.globalAlpha=rise;
        const paths=Array.from({length:6},()=>new Path2D());
        for(const [angle,r,d,glint] of stars){
          const k=clamp(depth*(1.03+d*.49));
          const distance=r*reach*(1-k)+k*size*.095;
          const u=angle+k*k*4.2+t*1.5*d;
          const path=paths[Math.floor(glint*6)];
          path.moveTo(Math.cos(u)*distance,Math.sin(u)*distance);
          path.arc(0,0,distance,u,u+.005+.15*k);
        }
        for(const [i,path] of paths.entries()){
          c.strokeStyle=i>=4?'#bcdcff':'#ffda9e';
          c.lineWidth=.55+i*.26;
          c.stroke(path);
        }
        c.restore();
      }
      plate.style.opacity=String(rise);
      plate.style.transform='translate3d('+(x-size/2)+'px,'+(y-size/2)+'px,0) rotate('+(-.12-.24*t)+'rad) scale('+rise*(1.12+.53*depth)+')';
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  moon.onclick=()=>{
    const now=performance.now();
    count=now-last<780?count+1:1;last=now;
    // 连击途中只分配星迹缓冲区。未触发月食时既不旋转星图，也不盖印。
    if(count===3&&!quiet()&&orbit){
      canvas.width=innerWidth;canvas.height=innerHeight;
      orbit(0,0,0,0,0);
    }
    if(count===5){count=0;play()}
  };
  document.addEventListener('pointerdown',e=>{if(e.target!==moon)count=0},true);
  window.addEventListener('resize',warm);
  return {warm,get open(){return root.open}};
}
