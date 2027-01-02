// 和主星图一样，用 WebGL2 实例画星光和线段。没有 WebGL2 时保留同一组投影与触控坐标。
export interface Light {
  begin(additive?:boolean):void;
  streak(x:number,y:number,u:number,v:number,width:number,ink:number,alpha:number):void;
  point(x:number,y:number,r:number,ink:number,alpha:number,kind?:number):void;
  stamp(texture:HTMLCanvasElement,x:number,y:number,size:number,angle:number):void;
  end():void;
}
export const soft=2,ray=3,ring=4;
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec4 coord;
layout(location=1)in vec4 rgba;
layout(location=2)in vec2 style;
uniform vec2 scale;
out vec2 local;
flat out vec4 ink;
flat out vec3 shape;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float r=style.x,kind=style.y;
  vec2 delta=coord.zw-coord.xy;
  vec2 pos;
  local=q*(r+1.);
  if(kind==0.){
    float len=length(delta);
    vec2 axis=delta/max(len,.00001);
    local.x=q.x*(len*.5+r+1.);
    pos=(coord.xy+coord.zw)*.5+axis*local.x+vec2(-axis.y,axis.x)*local.y;
    shape=vec3(kind,r,len*.5);
  }else if(kind==5.){
    pos=coord.xy+r*mat2(coord.z,coord.w,-coord.w,coord.z)*q;
    local=.5+.5*q;shape=vec3(kind,r,0.);
  }else{
    pos=coord.xy+local;shape=vec3(kind,r,0.);
  }
  gl_Position=vec4(pos*scale+vec2(-1.,1.),0.,1.);
  ink=rgba;
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 local;
flat in vec4 ink;
flat in vec3 shape;
uniform sampler2D motif;
out vec4 frag;
void main(){
  float k=shape.x,r=shape.y;
  if(k==5.){frag=texture(motif,local);return;}
  vec2 p=abs(local);
  if(k==0.)p.x=max(0.,p.x-shape.z);
  float d=length(p),a;
  if(k==2.)a=max(0.,1.-d/r);
  else if(k==3.)a=max(0.,1.-d/r)*exp(-min(p.x,p.y)*1.54);
  else if(k==4.)a=1.-smoothstep(0.,1.,abs(d-r));
  else a=1.-smoothstep(r-.57,r+.57,d);
  frag=vec4(ink.rgb,1.)*(ink.a*a);
}`;

function gpu(c:HTMLCanvasElement,gl:WebGL2RenderingContext):Light{
  const program=gl.createProgram()!;
  for(const [source,type] of [[vertex,gl.VERTEX_SHADER],[fragment,gl.FRAGMENT_SHADER]] as const){
    const shader=gl.createShader(type)!;
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'星光着色器');
  gl.useProgram(program);
  const scale=gl.getUniformLocation(program,'scale');
  const data=new Float32Array(10*10000);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===2?2:4,gl.FLOAT,false,40,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  const textures=[gl.createTexture(),gl.createTexture()];
  gl.bindTexture(gl.TEXTURE_2D,textures[0]);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  const sources:HTMLCanvasElement[]=[];
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.enable(gl.BLEND);
  let n=0,stamp=0;
  let pixelWidth=0,pixelHeight=0;
  function flush(){
    if(!n)return;
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n/10);
    n=0;
  }
  function put(x:number,y:number,u:number,v:number,r:number,color:number,alpha:number,k:number){
    if(n===data.length)flush();
    data[n++]=x;data[n++]=y;data[n++]=u;data[n++]=v;
    data[n++]=(color>>16)/255;data[n++]=((color>>8)&255)/255;data[n++]=(color&255)/255;
    data[n++]=alpha;data[n++]=r;data[n++]=k;
  }
  return {
    begin(additive){
      stamp=0;
      // 底片重排才读取 CSS 尺寸，避免每次提交星点前触发同步布局。
      if(pixelWidth!==c.width||pixelHeight!==c.height){
        pixelWidth=c.width;pixelHeight=c.height;
        gl.viewport(0,0,pixelWidth,pixelHeight);
        // 巡游底片在离屏画布上绘制，不能依赖 DOM 的 clientWidth。
        const ratio=Math.min(devicePixelRatio,2);
        gl.uniform2f(scale,2/Math.round(pixelWidth/ratio),-2/Math.round(pixelHeight/ratio));
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE,additive?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
    },
    streak(x,y,u,v,width,color,alpha){put(x,y,u,v,width*.5,color,alpha,0)},
    point(x,y,r,color,alpha,k=1){put(x,y,0,0,r,color,alpha,k)},
    stamp(source,x,y,size,angle){
      flush();
      gl.bindTexture(gl.TEXTURE_2D,textures[stamp]);
      if(sources[stamp]!==source){
        sources[stamp]=source;
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      }
      stamp++;
      put(x,y,Math.cos(angle),Math.sin(angle),size/2,0,1,5);
    },
    end:flush
  };
}

function fallback(c:HTMLCanvasElement):Light{
  const ctx=c.getContext('2d')!;
  const color=(n:number)=>'#'+n.toString(16).padStart(6,'0');
  return {
    begin(additive){
      const ratio=Math.min(devicePixelRatio,2);
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,c.width,c.height);
      ctx.scale(ratio,ratio);
      ctx.globalCompositeOperation=additive?'lighter':'source-over';
    },
    streak(x,y,u,v,width,ink,opacity){
      ctx.strokeStyle=color(ink);ctx.lineWidth=width;ctx.globalAlpha=opacity;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
    },
    point(x,y,r,ink,opacity,k){
      const col=color(ink);
      ctx.globalAlpha=opacity;ctx.fillStyle=col;
      if(k===ray){
        ctx.fillRect(x-r,y-.5,r*2,1);ctx.fillRect(x-.5,y-r,1,r*2);
      }else if(k===soft){
        const g=ctx.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,col);g.addColorStop(1,'transparent');
        ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
      }else if(k===ring){
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.lineWidth=1;ctx.strokeStyle=col;ctx.stroke();
      }else ctx.fillRect(x-r,y-r,r*2,r*2);
    },
    stamp(source,x,y,size,angle){
      ctx.save();ctx.globalAlpha=1;ctx.translate(x,y);ctx.rotate(angle);
      ctx.drawImage(source,-size/2,-size/2,size,size);ctx.restore();
    },
    end(){}
  };
}

export function lights(){
  let layer=document.createElement('canvas');
  let pen:Light;
  const gl=layer.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false});
  if(gl){
    try{pen=gpu(layer,gl)}
    catch(error){
      console.warn(error);
      layer=document.createElement('canvas');
      pen=fallback(layer);
    }
  }else pen=fallback(layer);
  return {layer,pen};
}
