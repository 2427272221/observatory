// 只影响录屏用的本地标签页。固定日期保证两端行星、星官与整点钟可对照。
export function skyClock(){
  const RealDate=Date,start=+new RealDate(2026,11,28,20,59,55);
  window.filmMs=0;
  window.Date=class extends RealDate{
    constructor(...args){super(...(args.length?args:[start+window.filmMs]))}
    static now(){return start+window.filmMs}
  };
}

// 以真实鼠标或 CDP 触点驱动。位置在每个动作开始时重新读取。
export function skyControls(page,session,center,phone,width,height){
  const left=[width*.18,height*.5],right=[width*.84,height*.53];
  const path=[
    [0,right],[.55,'#soundscape'],[.68,'down'],[.85,'up'],
    [1.6,'#inspect-sky'],[1.76,'down'],[1.92,'up'],
    [3.05,'[aria-label="参宿"]'],[3.21,'down'],[3.38,'up'],
    [4.55,'[aria-label="尾宿"]'],[4.71,'down'],[4.88,'up'],
    [5.98,'[data-sky-weather=rain]'],[6.12,'down'],[6.27,'up'],
    [6.96,'#close-sky'],[7.08,'down'],[7.23,'up'],
    [8,left],[9.4,right],[10.35,left],
    [11.1,'[data-id=life]'],[11.3,'down'],[12.12,[width*.72,height*.47]],
    [12.81,[width*.38,height*.62]],[13.07,'up'],
    [13.72,'#home'],[13.84,'down'],[14.01,'up'],
    [14.77,'#weather'],[14.89,'down'],[15.06,'up'],
    [16.28,right],[17.45,left],[18.32,[width*.34,height*.68]],
    [19.05,'#weather'],[19.18,'down'],[19.34,'up'],
    [20.6,right],[21.83,left],
    [22.55,'#weather'],[22.67,'down'],[22.84,'up'],
    [23.28,'#weather'],[23.4,'down'],[23.56,'up'],
    [24.31,'#soundscape'],[24.42,'down'],[24.58,'up'],[25.33,right],[26,right]
  ];
  let last=path.shift(),next,held=false;
  const send=(type,[x,y])=>session.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x,y}]
  });
  return async t=>{
    if(!path.length)return;
    const [at,target]=path[0];
    if(target==='down'||target==='up'){
      if(t<at)return;
      held=target==='down';
      if(phone)await send(held?'touchStart':'touchEnd',last[1]);
      else await page.mouse[target]();
      last=[at,last[1]];path.shift();return;
    }
    if(!next)next=typeof target==='string'?await center(target):target;
    const mix=.5-.5*Math.cos(Math.PI*Math.min(1,(t-last[0])/(at-last[0])));
    const point=last[1].map((v,i)=>v+mix*(next[i]-v));
    if(!phone)await page.mouse.move(...point);
    else if(held)await send('touchMove',point);
    if(t>=at){last=[at,next];path.shift();next=undefined}
  };
}

export function checkTour(marks,assert){
  assert.equal(marks[0].sound,'false');
  assert.equal(marks.at(-1).sound,'false');
  assert.ok(marks.filter(s=>s.t>=1&&s.t<24.25).every(s=>s.sound==='true'));
  assert.ok(marks.some(s=>s.dialog&&s.lodge==='参'));
  assert.ok(marks.some(s=>s.dialog&&s.lodge==='尾'));
  assert.ok(marks.every(s=>!s.world));
  assert.ok(marks.some(s=>s.dragging));
  for(const [t,state] of [[8,'rain'],[16,'snow'],[20,'fog'],[24,'clear']]){
    const s=marks.find(m=>m.t===t);
    assert.equal(s.weather,state);assert.ok(!s.dialog);
  }
}
