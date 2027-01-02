import {flowVertex,flowFragment,type Quadrants} from './quadrants';
import {valleyView,fogTop,moonlight,traceWidth} from './landscape';
import {weatherFragment,weatherVertex} from './weather';
import {patterns} from './catalog';
import {engrave,hoops,lathe,pose,ringFragment,ringVertex} from './engraving';
import {crossing,smooth,track,type Frame} from './math';
import {dust,fineDust,skyDustCount,dustFragment,dustVertex,makeLights,spriteFragment,spriteVertex} from './stars';

const plane=`#version 300 es
out vec2 uv;
void main(){
  vec2 a=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(a*2.-1.,0.,1.);
  uv=vec2(a.x,1.-a.y);
}`;
const backdrop=`#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 pan,light,celestial,climate;
uniform vec3 seasonTint,zenith,horizon;
uniform vec4 sun;
uniform vec2 pole;
uniform sampler2D river,atlas,haze,banks;
uniform vec2 disc;
out vec4 frag;
void main(){
  vec2 p=uv-.5;
  vec3 stars=texture(river,p*pan.xy+.5+pan.zw).rgb;
  vec3 c=mix(vec3(.007,.014,.04),stars*vec3(.69,.75,.91)+vec3(.003,.009,.029),light.x);
  float vignette=max(0.,1.-1.73*dot(p,p));
  c*=.67+.36*vignette;
  c+=vec3(.071,.112,.206)*uv.y*uv.y*light.x;
  // 夜空仍用原星河、星表和天球旋转。日间在同一个像素内改绘山水天光。
  float strength=light.w,grad=uv.y*uv.y;
  float veil=texture(haze,vec2(uv.x*.84+climate.w,uv.y*.86+.03)).a;
  vec2 q=(uv-pole)*celestial.xy;
  vec2 at=mat2(celestial.z,-celestial.w,celestial.w,celestial.z)*q+.5;
  vec4 point=texture(atlas,clamp(at,0.,1.));
  c+=strength*(seasonTint*(.25+.75*grad)+point.rgb*point.a*(.82-.22*climate.z));
  float lit=1.-sun.w;
  if(lit>.001){

    vec2 d=(uv-disc)*vec2(1.16,1.);
    float shine=exp(-length(d)*4.9);
    float rim=exp(-pow(abs(uv.y-.615)*5.3,2.));
    vec3 air=mix(zenith,horizon,smoothstep(.015,.82,uv.y));
    // 晨光从雾中透出，晚霞分为藕紫、朱砂和杏黄三层。
    air+=rim*(vec3(.19,.028,-.019)*sun.z+vec3(.125,.051,.024)*sun.x);
    air+=shine*(vec3(.46,.34,.17)*sun.y+vec3(.92,.378,.096)*sun.z+vec3(.58,.43,.29)*sun.x);
    float drift=climate.w-.08;
    vec4 bank=texture(banks,vec2(.90*uv.x+.05+drift*.54,uv.y));
    float ribbon=texture(haze,vec2(.73*uv.x+.15-drift,(uv.y-.255)*2.18)).a;
    float high=bank.r;
    vec3 soft=mix(vec3(.43,.585,.766),vec3(1.,.944,.85),high);
    vec3 ember=mix(vec3(.335,.17,.36),vec3(1.,.575,.377),high);
    ember+=vec3(.26,.23,.073)*high*(.33+shine);
    vec3 ink=(bank.rgb*sun.y+soft*sun.x+ember*sun.z)/max(.001,lit);
    float m=bank.a*mix(.78,1.,sun.y);
    air=mix(air,ink,m*(1.-shine*.76));
    air=mix(air,mix(vec3(.94,.973,.998),vec3(1.,.667,.41),sun.z),
            min(.68,.18*ribbon+.13*veil+sun.x*(.39*veil+.48*ribbon+.21*grad)));
    // 给金环留下一块冷色天心，避免象牙白的题签在日云上丢失。
    vec2 offset=(uv-pole)*celestial.xy;
    float center=1.-smoothstep(.11,.32,length(offset));
    air*=.80+.20*vignette-.27*center;
    // 召出四象时降低天空的曝光，保留流云的色相和高光余量。
    air*=1.-.63*climate.y;
    c=mix(c,air,strength*lit);
  }
  float sea=texture(haze,vec2(.14+uv.x*.74-climate.w*.72,(uv.y-.59)*2.98)).a;
  c=mix(c,mix(vec3(.35,.46,.62),horizon,lit),sea*strength*(.24+.38*sun.x+.2*climate.z));
  c=mix(c,vec3(.49,.61,.69),climate.z*strength*(.06+.38*grad+.39*veil));
  c+=vec3(.91,.57,.24)*light.y*(.135+.42*vignette);
  c+=vec3(.69,.54,.36)*light.z*vignette*vignette;
  frag=vec4(c,1.);
}`;

// 每层只访问落在其投影范围内的山脊与雾纹。雾在中景背后流动，山前不做整屏泛白。
const mountainFS=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D farView,skyline,crag,slope,pines,mist,moonStroke;
uniform vec2 gleam;
uniform vec3 ridgeInk;
uniform sampler2D banks;
uniform float stream;
uniform vec3 zenith,horizon;
uniform vec4 sun;
uniform vec4 layers[5],breeze[4];
uniform float weight;

out vec4 frag;
vec2 localUV(int i){
  vec4 p=layers[i];
  return (uv-vec2(.5,.42)-p.xy)*p.zw+vec2(.5,.42);
}
vec3 mountain(vec3 col,sampler2D art,vec2 q,vec3 wash){
  if(q.y<.2)return col;
  // 保留轮廓与松枝，只取少量明暗作皴纹，逐层由远青过渡到近墨。
  vec4 ridge=texture(art,vec2(q.x,(q.y-.2)*1.25));
  float grain=min(.54,dot(ridge.rgb,vec3(.24,.66,.10)));
  vec3 ink=wash*(1.-.48*smoothstep(.32,1.,q.y))+vec3(.16,.18,.21)*grain;
  float depth=clamp(wash.b*4.4,0.,1.);
  float slope=1.-smoothstep(.41,1.07,q.y);
  vec3 forest=mix(vec3(.028,.095,.156),ridgeInk,.19+.51*depth);
  vec3 rock=mix(forest,horizon,.082+.35*depth);
  rock*=.47+.51*slope;
  rock+=vec3(.226,.21,.173)*grain;
  rock+=vec3(.198,.082,.043)*sun.z*depth;
  ink=mix(ink,rock,1.-sun.w);
  return mix(col,ink,ridge.a);
}
vec3 foggy(vec3 col,int i,vec2 q){
  vec4 wind=breeze[i];
  vec2 p=vec2((q.x+.08-wind.x)/1.16,(q.y-wind.y)/.29);
  if(p.y<=0.||p.y>=1.)return col;
  vec4 haze=texture(mist,p);
  return mix(col,mix(vec3(.39,.47,.57),horizon,1.-sun.w),haze.a*wind.z);
}
void main(){
  float y=uv.y;
  vec3 col=mix(vec3(.021,.049,.108),vec3(.19,.305,.414),smoothstep(.04,.45,y));
  col+=vec3(.19,.105,.032)*exp(-pow(abs(y-.468)*9.,2.));
  col=mix(col,mix(zenith,horizon,smoothstep(.035,.54,y)),1.-sun.w);
  vec4 cloud=texture(banks,vec2(.06+uv.x*.88+.027*sin(stream*.13),y*1.68));
  vec3 hue=mix(cloud.rgb,mix(vec3(.39,.164,.311),vec3(1.,.72,.387),cloud.r),sun.z);
  col=mix(col,hue,(1.-sun.w)*cloud.a*.82);
  col+=vec3(.28,.112,.021)*sun.z*exp(-length((uv-vec2(.74,.2))*5.));
  vec2 p;
  // 一次合成。月光跟随远山，雾和近山均能遮住笔锋。
  p=localUV(0);
  col=foggy(mountain(col,farView,p,vec3(.105,.166,.236)),0,p);
  p=localUV(1);
  col=mountain(col,skyline,p,vec3(.064,.108,.173));
  vec2 q=vec2((p.x-.5)*gleam.x+.5,(p.y-.27)/.22);
  if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){
    vec4 pen=texture(moonStroke,q);
    col+=pen.rgb*pen.a*gleam.y;
  }
  col=foggy(col,1,p);
  p=localUV(2);
  col=foggy(mountain(col,crag,p,vec3(.032,.064,.122)),2,p);
  p=localUV(3);
  col=foggy(mountain(col,slope,p,vec3(.017,.036,.081)),3,p);
  col=mountain(col,pines,localUV(4),vec3(.009,.018,.044));
  float edge=1.-.7*dot(uv-.5,uv-.5);
  frag=vec4(col*edge,1.)*(weight*smoothstep(.01,.316,y));
}`;

export async function createSky(canvas:HTMLCanvasElement,first:Frame,flow:Quadrants){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',depth:true,stencil:false});
  if(!gl)throw Error('WebGL2 unavailable');
  const base=import.meta.env.BASE_URL.endsWith('/')?import.meta.env.BASE_URL:import.meta.env.BASE_URL+'/';
  const image=new Image();
  image.src=base+'art/river.webp';
  const texture=(source:TexImageSource,unit:number)=>{
    const handle=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,handle);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,unit===1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    if(unit===1)gl.generateMipmap(gl.TEXTURE_2D);
    return handle;
  };
  function pipeline(g:WebGL2RenderingContext,vs:string,fs:string){
    const program=g.createProgram()!;
    for(const [type,source] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]] as const){
      const shader=g.createShader(type)!;
      g.shaderSource(shader,source);g.compileShader(shader);g.attachShader(program,shader);g.deleteShader(shader);
    }
    g.linkProgram(program);
    const vao=g.createVertexArray();
    g.bindVertexArray(vao);
    const buffers=(array:Float32Array,sizes:number[],instanced:boolean,dynamic=false)=>{
      const buffer=g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER,buffer);
      g.bufferData(g.ARRAY_BUFFER,array,dynamic?g.DYNAMIC_DRAW:g.STATIC_DRAW);
      const stride=sizes.reduce((s,n)=>s+4*n,0);
      let offset=0;
      sizes.forEach((size,i)=>{
        g.enableVertexAttribArray(i);
        g.vertexAttribPointer(i,size,g.FLOAT,false,stride,offset);
        if(instanced)g.vertexAttribDivisor(i,1);
        offset+=4*size;
      });
      return buffer;
    };
    const keys:Record<string,WebGLUniformLocation>={};
    function ready(){
      if(!g.getProgramParameter(program,g.LINK_STATUS)){
        throw Error([g.getProgramInfoLog(program),...g.getAttachedShaders(program)!.map(s=>g.getShaderInfoLog(s))].join('\n'));
      }
      for(let i=0;i<g.getProgramParameter(program,g.ACTIVE_UNIFORMS);i++){
        const name=g.getActiveUniform(program,i)!.name;
        keys[name]=g.getUniformLocation(program,name)!;
      }
    }
    function use(){g.useProgram(program);g.bindVertexArray(vao);return keys}
    return {buffers,ready,use};
  }
  const wisps=pipeline(gl,flowVertex,flowFragment);
  const vapor=wisps.buffers(flow.data,[4,4],true,true);
  texture(flow.atlas,10);
  const hills=pipeline(gl,plane,mountainFS);
  const mist=new Image();
  mist.src=base+'art/mist.webp';
  const ranges=[...document.querySelectorAll<HTMLImageElement>('.range img'),mist];
  const banks=document.getElementById('cloud-texture') as HTMLImageElement;
  const pixels=Promise.all([image,banks,...ranges].map(source=>source.decode()));
  const sky=pipeline(gl,plane,backdrop);
  const precipitation=pipeline(gl,weatherVertex,weatherFragment);
  const ring=pipeline(gl,ringVertex,ringFragment);
  const mesh=lathe();
  ring.buffers(mesh.vertices,[2,4],false);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
  const cloud=pipeline(gl,dustVertex,dustFragment);
  const pts=dust();
  cloud.buffers(pts,[3,3],true);
  const sprite=pipeline(gl,spriteVertex,spriteFragment);
  const lights=makeLights();
  const live=sprite.buffers(new Float32Array(12288),[3,3,3,3],true,true);
  let sector=Math.floor(first.longitude/15);
  let glyphs=texture(engrave(sector),1);
  await pixels;
  texture(image,0);
  for(const pipe of [sky,ring,cloud,sprite,hills,precipitation,wisps])pipe.ready();
  gl.uniform1i(wisps.use().wisps,10);
  const mountains=hills.use();
  ranges.forEach((source,i)=>{
    texture(source,i+2);
    gl.uniform1i(mountains[['farView','skyline','crag','slope','pines','mist'][i]],i+2);
  });
  texture(document.getElementById('moon-trace') as HTMLCanvasElement,9);
  gl.uniform1i(mountains.moonStroke,9);
  const backdropKeys=sky.use();
  gl.uniform1i(backdropKeys.atlas,8);
  gl.uniform1i(backdropKeys.haze,7);
  texture(banks,11);gl.uniform1i(backdropKeys.banks,11);gl.uniform1i(hills.use().banks,11);
  const empty=document.createElement('canvas');empty.width=empty.height=1;
  let current=first.atlas;
  const starTexture=texture(current??empty,8);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  const washes=[[.012,.043,.029],[.009,.026,.058],[.065,.029,.004],[.028,.035,.061]];
  const offsets=new Float32Array(20),wind=new Float32Array(16);
  function valley(f:Frame,weight:number){
    if(!gl)return;
    const width=f.w/f.h<=1.2?1.32:1.2;
    for(let i=0;i<5;i++){
      const v=valleyView(f,i);
      offsets.set([v.x,v.y,1/(v.scale*width),1/v.scale],i*4);
      if(i<4)wind.set([v.wind/width,v.lift+fogTop[i],[.72,.84,.78,.57][i],0],i*4);
    }
    gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const keys=hills.use();
    gl.uniform4fv(keys.sun,f.sun);gl.uniform3fv(keys.zenith,f.zenith);gl.uniform3fv(keys.horizon,f.horizon);
    gl.uniform1f(keys.stream,f.time);gl.uniform3fv(keys.ridgeInk,f.ridge);
    gl.uniform2f(keys.gleam,width/traceWidth(f),moonlight(f.time)*(.71+.29*f.sun[3]));
    gl.uniform4fv(keys['layers[0]'],offsets);gl.uniform4fv(keys['breeze[0]'],wind);
    gl.uniform1f(keys.weight,weight);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.uniform1i(ring.use().script,1);
  let primed=false;
  const prior=[0,0,0];
  let width=0,height=0,level=-1;
  return (f:Frame)=>{
    const {w,h,intro:t,view,eye,travel}=f;
    const density=[.52,1,1.35][f.quality];
    if(width!==w||height!==h||level!==f.quality){
      level=f.quality;
      width=w;height=h;
      const ratio=Math.min(devicePixelRatio*(level===0?.72:level===1?1:1.18),[1,1.5,2][level],Math.sqrt([397000,746000,1480000][level]/(w*h)));
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      gl.viewport(0,0,canvas.width,canvas.height);
    }
    if(sector!==Math.floor(f.longitude/15)){
      sector=Math.floor(f.longitude/15);
      gl.deleteTexture(glyphs);glyphs=texture(engrave(sector),1);
    }
    const dx=2/w,dy=2/h;
    const fly=t<6.35,glow=Math.max(0,...f.glow);
    const step=fly?track(t+.024):eye.map((v,i)=>(v-prior[i])*.64);
    if(fly)for(let k=0;k<3;k++)step[k]-=eye[k];
    prior.splice(0,3,...eye);
    const flash=crossing.reduce((s,c)=>s+Math.exp(-(((t-c-.14)/.16)**2))*.33+
      Math.exp(-(((t-c-.72)/.14)**2))*.13,0);
    const lens=(u:Record<string,WebGLUniformLocation>)=>{
      gl.uniform3fv(u.eye,eye);gl.uniformMatrix3fv(u.view,false,view);
      gl.uniform4f(u.lens,dx*f.focal,dy*f.focal,f.cx*dx-1,1-f.cy*dy);
    };
    gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    const bg=sky.use();
    const scale=.845+.08*smooth(0,6,t)-.1*travel;
    gl.uniform4f(bg.pan,scale*Math.min(1,w/h*.6),scale*Math.min(1,h/w/.6),
      Math.sin(f.yaw)*.035+.00063*eye[0]+f.driftX*.005,.028*f.pitch-.00038*eye[1]+.005*f.driftY);
    if(f.atlas&&current!==f.atlas){
      gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,starTexture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,f.atlas);current=f.atlas;
    }
    const skyFade=smooth(2.7,6.4,t)*(patterns[f.destination]?.id==='visual'?1:1-smooth(.03,.54,travel));
    gl.uniform4fv(bg.sun,f.sun);gl.uniform3fv(bg.zenith,f.zenith);gl.uniform3fv(bg.horizon,f.horizon);
    gl.uniform4f(bg.light,smooth(.02,3.05,t)*(1-.26*glow),flash,f.warp*.75,skyFade);
    gl.uniform2f(bg.disc,w/h<=1.2?.865:.868,w/h<=1.2?.16:.25);
    gl.uniform2f(bg.pole,f.cx/w,f.cy/h);
    gl.uniform4f(bg.celestial,w/(4*f.radius),h/(4*f.radius),Math.cos(f.spin),Math.sin(f.spin));
    const summon=Math.max(flow.data[6],flow.data[22],flow.data[38],flow.data[54]);
    gl.uniform4f(bg.climate,f.daylight,smooth(.42,.89,summon),f.fog+.25*f.rain+.18*f.snow,.08+.036*Math.sin(f.time*.135)-.044*f.wind);
    gl.uniform3fv(bg.seasonTint,washes[f.season]);
    // 山谷下方已经完全不透明，只保留天际雾带所需的星空。
    if(f.world===1){
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0,Math.floor(canvas.height*.68),canvas.width,Math.ceil(canvas.height*.32));
      gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);
      valley(f,1);return;
    }
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);
    if(!primed||flow.data[70]>0||summon>.025){
      gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE);
      gl.uniform2f(wisps.use().px,dx,-dy);
      gl.bindBuffer(gl.ARRAY_BUFFER,vapor);gl.bufferSubData(gl.ARRAY_BUFFER,0,flow.data);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,flow.data[70]>0?9:8);
    }
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    if(!primed||(skyFade>0&&f.rain+f.snow>.002)){
      const air=precipitation.use();
      gl.uniform4f(air.air,w,h,f.time,f.gust);
      for(const snow of [0,1]){
        if(primed&&(snow?f.snow:f.rain)<.002)continue;
        gl.uniform4f(air.weather,skyFade*f.rain,skyFade*f.snow,f.wind,snow);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(density*(snow?(f.mobile?136:410):(f.mobile?210:680))));
      }
    }
    gl.enable(gl.DEPTH_TEST);
    const band=ring.use();lens(band);
    gl.uniform3fv(band['captions[0]'],f.captions);
    gl.uniform4f(band.captionBox,w/canvas.width,h/canvas.height,...f.captionHalf);
    gl.uniform1f(band.viewportHeight,h);
    gl.uniform1f(band.lodgeLight,f.lodges);
    gl.uniform1f(band.dayGold,f.daylight);
    const fade=(1-.64*glow)*(1-smooth(.06,.58,travel));
    for(const [i,m] of hoops.entries()){
      const p=pose(f,i);
      if(p.reveal*fade<.002)continue;
      gl.uniform4f(band.tilt,p.x,p.y,p.c,p.s);
      gl.uniform4f(band.shape,m.r,m.w/2,m.h/2,p.gap);
      gl.uniform3f(band.axis,p.z,p.spin,i);
      gl.uniform4f(band.tone,p.reveal,p.pulse,f.time*.54+i,fade);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
    }
    gl.depthMask(false);
    gl.blendFunc(gl.ONE,gl.ONE);
    const motes=cloud.use();lens(motes);
    gl.uniform2f(motes.px,dx,dy);
    gl.uniform3fv(motes.stepEye,step.slice(0,3));
    const dustCount=level===2?fineDust:Math.round(skyDustCount*density);
    gl.uniform1f(motes.density,dustCount);
    gl.uniform3f(motes.charge,f.gather,f.flare,f.streak);
    gl.uniform1f(motes.destination,t<5.9?0:f.destination);
    gl.uniform4f(motes.clock,t+f.time,t,f.warp,travel);
    const cursor=f.cursor;
    const gravityActive=cursor[0]>=0&&cursor[1]>=0;
    gl.uniform4f(motes.gravity,cursor[0]/w*2-1,1-cursor[1]/h*2,.42,gravityActive?1:0);
    gl.uniform4f(motes.weights,smooth(.13,2.9,t)*(1-.52*glow)*(1-f.world)*(1-.66*skyFade)*(1-(1-f.sun[3]) * skyFade),smooth(.12,.85,t)*(1-smooth(4.1,5.9,t)),
      Math.max(smooth(.09,.77,t)*(1-smooth(2.7,4,t)),smooth(.31,.74,travel)*(1-f.world)),f.mobile?.8:1);
    // 落稳后，穿环与世界跃迁两组星尘均已熄灭。
    if(t<6.4||f.destination>=0||f.sun[3]>.001||f.gather+f.flare>0)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,t>=5.9&&f.destination<0?dustCount:pts.length/6);
    const geometry=lights(f);
    const s=sprite.use();
    gl.uniform2f(s.px,dx,-dy);
    gl.bindBuffer(gl.ARRAY_BUFFER,live);gl.bufferSubData(gl.ARRAY_BUFFER,0,geometry);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,geometry.length/12);
    if((f.world>0&&patterns[f.destination]?.id==='visual')||!primed){valley(f,f.world);primed=true}
  };
}
