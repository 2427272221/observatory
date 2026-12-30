// 只在验收页注入。记录每次眼光的峰值时刻，并在亮起时取一次真实帧缓冲。
export function observeOpening(){
  const gl=WebGL2RenderingContext.prototype,upload=gl.bufferSubData,draw=gl.drawArraysInstanced;
  window.flashes={};
  let eye;
  gl.bufferSubData=function(target,offset,data,...rest){
    if(this.canvas.id==='sky'&&data.length===72){
      window.cloudAlpha=Array.from({length:8},(_,i)=>data[i*8+6]);
      eye=data[70]>.55?data.slice(64,72):null;
    }
    return upload.call(this,target,offset,data,...rest);
  };
  gl.drawArraysInstanced=function(...args){
    draw.apply(this,args);
    if(!eye||args[3]!==9||this.canvas.id!=='sky')return;
    const id=['east','south','west','north'][eye[7]-8];
    const x=eye[0]/this.canvas.clientWidth,y=eye[1]/this.canvas.clientHeight;
    const alpha=eye[6];
    const previous=window.flashes[id];
    eye=null;
    if(previous?.alpha>=alpha)return;
    let rgba=previous?.rgba;
    if(!rgba&&alpha>.84){
      const pixel=new Uint8Array(4);
      this.readPixels(Math.floor(this.drawingBufferWidth*x),Math.floor(this.drawingBufferHeight*(1-y)),
        1,1,this.RGBA,this.UNSIGNED_BYTE,pixel);
      rgba=[...pixel];
    }
    window.flashes[id]={alpha,ms:performance.now(),x,y,rgba};
  };
}
