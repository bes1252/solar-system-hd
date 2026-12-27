'use strict';

function zoomBy(multiplier, x=view.width/2, y=view.height*.474){
  if(camera.next>=0){
    camera.closeGoal=clamp(camera.closeGoal*multiplier,.55,2.1);
  }else{
    const goal=clamp(camera.goal*multiplier,.68,4.0);
    const ratio=goal/camera.goal;
    const limit=Math.max(0,(goal-1)*.52);
    camera.targetX=clamp(camera.targetX*ratio+(x/view.width-.5)*(1-ratio),-limit,limit);
    camera.targetY=clamp(camera.targetY*ratio+(y/view.height-.474)*(1-ratio),-limit,limit);
    camera.goal=goal;
  }
}

function togglePlayback(){
  settings.paused=!settings.paused;
  refreshControls();
  showControls(settings.paused?'Motion paused':'Motion resumed',1700);
}

function toggleToday(){
  settings.today=!settings.today;
  refreshControls();
  showControls(settings.today?'Approximate positions  ·  '+displayDate():'Animated orbits',3200);
}

function advance(step){
  const current=camera.next<0?(step>0?-1:0):camera.next;
  selectBody((current+step+bodies.length)%bodies.length,false);
}

const actions={
  home:resetView,
  back:()=>selectBody(-1),
  prev:()=>advance(-1),
  next:()=>advance(1),
  in:()=>zoomBy(1.25),
  out:()=>zoomBy(.8),
  pause:togglePlayback,
  speed:()=>{
    settings.speed=speeds[(speeds.indexOf(settings.speed)+1)%speeds.length];
    settings.paused=false;
    showControls(settings.today?'Surface rotation  ·  '+settings.speed+'×':'Animation speed  ·  '+settings.speed+'×',1900);
  },
  today:toggleToday,
  orbits:()=>{view.orbits=!view.orbits},
  labels:()=>{settings.names=!settings.names}
};
for(const [id,action] of Object.entries(actions)){
  const button=$(id);
  button.addEventListener('click',()=>{
    action();
    refreshControls();
    toolHint='';
    button.blur();
  });
  button.addEventListener('pointerenter',()=>{
    if(button.closest('nav'))toolHint=button.getAttribute('aria-label');
  });
  button.addEventListener('pointerleave',()=>{toolHint=''});
}
$('controls').addEventListener('pointerleave',()=>{toolHint='';showControls('',1800)});

const scene=$('scene');
function track(event){
  pointer.x=event.clientX;
  pointer.y=event.clientY;
  pointer.inside=true;
}
scene.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  track(event);
  pointer.drag={x:pointer.x,y:pointer.y,id:pick(pointer.x,pointer.y),moved:false};
  if(scene.hasPointerCapture && !scene.hasPointerCapture(event.pointerId)){
    try{scene.setPointerCapture(event.pointerId)}catch{}
  }
});
scene.addEventListener('pointermove',event=>{
  track(event);
  if(pointer.y>innerHeight*.79 && Math.abs(pointer.x-innerWidth*.5)<Math.max(230,innerWidth*.22)){
    showControls('',2400);
  }
  const drag=pointer.drag;
  if(!drag)return;
  if(!(event.buttons&1)){endDrag();return}
  const dx=pointer.x-drag.x,dy=pointer.y-drag.y;
  if(!drag.moved && Math.hypot(dx,dy)<5)return;
  drag.moved=true;
  scene.classList.add('dragging');
  if(camera.next>=0){
    camera.twist-=dx/Math.max(200,view.height*1.65);
    camera.angle=clamp(camera.angle-dy*.006,-1.15,1.15);
  }else{
    view.yaw+=dx*.004;
    view.pitch=clamp(view.pitch-dy*.0018,.19,.95);
  }
  drag.x=pointer.x;
  drag.y=pointer.y;
});
function endDrag(){
  pointer.drag=null;
  scene.classList.remove('dragging');
}
scene.addEventListener('pointerup',event=>{
  if(event.button!==0 || !pointer.drag)return;
  const {moved,id}=pointer.drag;
  endDrag();
  if(moved)return;
  if(camera.next>=0){
    const target=bodiesOnScreen.find(obj=>obj.id===camera.body);
    if(!target || Math.hypot(event.clientX-target.x,event.clientY-target.y)>target.radius*1.01){
      selectBody(-1);
    }else{
      settings.names=!settings.names;
      refreshControls();
    }
  }else if(id>=0){
    selectBody(id);
  }else{
    showControls('Click a planet   ·   Drag to rotate   ·   Scroll to zoom',3300);
  }
});
scene.addEventListener('pointercancel',endDrag);
scene.addEventListener('lostpointercapture',endDrag);
scene.addEventListener('pointerleave',()=>{pointer.inside=false});
window.addEventListener('blur',endDrag);
window.addEventListener('wheel',event=>{
  event.preventDefault();
  zoomBy(Math.exp(clamp(-event.deltaY*(event.deltaMode ? .04 : .0018),-.35,.35)),event.clientX,event.clientY);
},{passive:false});
window.addEventListener('keydown',event=>{
  if(event.altKey || event.ctrlKey || event.metaKey)return;
  if(event.target.tagName==='BUTTON' && ['Enter',' '].includes(event.key))return;
  const shortcuts={Escape:resetView,' ':togglePlayback,'+':actions.in,'=':actions.in,'-':actions.out,
    ArrowRight:actions.next,ArrowLeft:actions.prev,l:actions.labels,o:actions.orbits,t:toggleToday};
  if(shortcuts[event.key]){
    event.preventDefault();
    shortcuts[event.key]();
    refreshControls();
    showControls();
  }
});

// Lively calls these functions as properties change, including at startup.
window.livelyPropertyListener=(name,value)=>{
  switch(name){
    case 'showNames': settings.names=Boolean(value);break;
    case 'showOrbits': view.orbits=Boolean(value);break;
    case 'showBelt': view.belt=Boolean(value);break;
    case 'positionMode': settings.today=Number(value)===1;break;
    case 'motionRate': settings.speed=speeds[Number(value)]||1;break;
    case 'frameLimit': settings.fps=[15,24,30,60][Number(value)]||30;break;
    case 'startView': selectBody(Number(value)-1,false);break;
    case 'resetView': resetView();break;
  }
  refreshControls();
};
window.livelyWallpaperPlaybackChanged=data=>{
  const event=typeof data==='string'?JSON.parse(data):data;
  settings.sleeping=event.IsPaused;
  lastFrame=0;
};
start().catch(error=>console.error('Solar System HD',error));
