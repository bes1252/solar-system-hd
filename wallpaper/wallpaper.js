'use strict';

const $ = id => document.getElementById(id);
const view = {
  width:0, height:0, ratio:1, scale:1, x:0, y:0, time:0,
  roll:-.235, pitch:.46, yaw:0, fade:1, orbits:true, belt:true
};
const settings = {names:true, speed:1, today:false, paused:false, sleeping:false, fps:30};
const camera = {
  zoom:1, goal:1, panX:0, panY:0, targetX:0, targetY:0,
  body:-1, next:-1, progress:0, focus:0, twist:0, angle:0,
  closeZoom:1, closeGoal:1
};
const pointer = {x:-999, y:-999, inside:false, drag:null, hover:-1};
const labels = bodies.map(body=>{
  const label=document.createElement('span');
  label.hidden=true;
  label.className='name';
  label.textContent=body.name;
  $('names').appendChild(label);
  return label;
});
const haloMark=document.createElement('div');
haloMark.id='halo';
haloMark.hidden=true;
$('names').appendChild(haloMark);

let paintObjects, skyMap, bodiesOnScreen=[], labelBoxes=[], pathKey='', lastFrame=0;
let directionDate=0, directions=[], actualWeight=0, controlsUntil=0, messageUntil=0;
let shownHint='', toolHint='', lastFade=-1;
const speeds=[.25,.5,1,2,4];
const displayDate=()=>new Date().toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});

function normalize(x,y,z) {
  const size=Math.hypot(x,y,z)||1;
  return [x/size,y/size,z/size];
}

function resize(){
  view.width=innerWidth;
  view.height=innerHeight;
  view.ratio=Math.min(devicePixelRatio||1,Math.sqrt(8294400/(innerWidth*innerHeight)));
  for(const name of ['space','paths','sky']){
    $(name).width=Math.round(innerWidth*view.ratio);
    $(name).height=Math.round(innerHeight*view.ratio);
  }
  pathKey='';
  if(skyMap)paintSky($('sky'),skyMap);
}

function showControls(message='',duration=3400){
  controlsUntil=performance.now()+duration;
  if(message){
    shownHint=message;
    messageUntil=controlsUntil;
  }
  $('controls').classList.add('reveal');
}

function refreshControls(){
  $('speed').textContent=settings.speed+'×';
  $('pause').classList.toggle('paused',settings.paused);
  $('pause').setAttribute('aria-label',settings.paused?'Resume motion':'Pause motion');
  $('today').setAttribute('aria-pressed',String(settings.today));
  $('today').setAttribute('aria-label',settings.today?'Return to animated orbits':"Show today's planet positions");
  $('orbits').setAttribute('aria-pressed',String(view.orbits));
  $('orbits').disabled=camera.next>=0;
  $('labels').setAttribute('aria-pressed',String(settings.names));
  $('detail').hidden=camera.next<0 || !settings.names;
}

function updateControls(now){
  const reveal=now<controlsUntil || $('controls').matches(':hover');
  if($('controls').classList.contains('reveal')!==reveal)$('controls').classList.toggle('reveal',reveal);
  const text=toolHint || (now<messageUntil ? shownHint : settings.today ? 'Today  ·  '+displayDate() : '');
  if($('hint').textContent!==text)$('hint').textContent=text;
}

function details(index){
  const body=bodies[index];
  $('category').textContent=body.type;
  $('objectName').textContent=body.name;
  $('counter').textContent=(index+1)+' / '+bodies.length;
  $('facts').replaceChildren();
  $('detail').style.setProperty('--accent',body.color);
  for(const [name,value] of body.facts){
    const row=document.createElement('div');
    const key=document.createElement('dt'), number=document.createElement('dd');
    key.textContent=name;
    number.textContent=value;
    row.append(key,number);
    $('facts').appendChild(row);
  }
}

function selectBody(index,help=true){
  camera.next=index;
  if(index>=0){
    details(index);
    if(help)showControls('Drag to spin   ·   Scroll to zoom   ·   Click space to return',3700);
  } else {
    controlsUntil=0;
    messageUntil=0;
  }
  refreshControls();
}

function resetView(){
  selectBody(-1);
  camera.goal=1;
  camera.targetX=camera.targetY=0;
  view.yaw=0;
  view.pitch=.46;
  showControls();
}

function moveCamera(dt){
  const k=1-Math.exp(-dt*12);
  for(const [key,goal] of [['zoom','goal'],['closeZoom','closeGoal'],['panX','targetX'],['panY','targetY']]){
    camera[key]=Math.abs(camera[key]-camera[goal])<.0004 ? camera[goal] : mix(camera[key],camera[goal],k);
  }
  if(camera.next<0 || camera.body!==camera.next){
    camera.progress=Math.max(0,camera.progress-dt*1.6);
    if(camera.progress===0){
      camera.body=camera.next;
      camera.closeZoom=camera.closeGoal=1;
      camera.twist=camera.angle=0;
    }
  }
  if(camera.body>=0 && camera.next===camera.body)camera.progress=Math.min(1,camera.progress+dt*1.08);
  camera.focus=smooth(camera.progress);
  const portrait=view.width/view.height<1.10;
  view.roll=portrait? -1.32 : -.235;
  const vertical=Math.hypot(Math.sin(view.roll),Math.cos(view.roll)*view.pitch);
  const horizontal=Math.hypot(Math.cos(view.roll),Math.sin(view.roll)*view.pitch);
  const fit=Math.min(view.width/(1770*horizontal+122),view.height/(1780*vertical+158));
  view.scale=fit*camera.zoom;
  view.x=view.width*(.5+camera.panX);
  view.y=view.height*(.474+camera.panY);
  view.fade=1-smooth(Math.min(camera.progress*1.55,1));
  if(lastFade!==view.fade){
    $('paths').style.opacity=view.fade;
    $('sky').style.opacity=mix(.66,1,view.fade);
    $('names').style.opacity=view.fade;
    lastFade=view.fade;
  }
  const key=[view.scale,view.pitch,view.x,view.y,view.orbits].join('/');
  if(pathKey!==key && view.fade>0){
    paintPaths($('paths'),view);
    pathKey=key;
  }
}

function updateOrbits(dt){
  const now=Date.now();
  if(Math.abs(now-directionDate)>60000 || !directionDate){
    directions=bodies.map((_,index)=>index?currentDirection(index,now):0);
    directionDate=now;
  }
  actualWeight=clamp(actualWeight+(settings.today?dt:-dt)*.9,0,1);
  if(!settings.paused){
    view.time+=dt*settings.speed;
    if(!settings.today)for(let i=1;i<bodies.length;i++){
      const body=bodies[i];
      const period=125*(body.orbit/173)**1.39;
      body.phase=(body.phase-dt*settings.speed*TAU/period)%TAU;
    }
  }
}

function project(body,id){
  const focused=camera.body===id;
  const f=focused?camera.focus:0;
  const delta=directions[id]-body.phase;
  const phase=body.phase+smooth(actualWeight)*Math.atan2(Math.sin(delta),Math.cos(delta))+view.yaw;
  const along=Math.cos(phase);
  const depth=Math.sin(phase);
  const c=Math.cos(view.roll),s=Math.sin(view.roll);
  const dx=along*c-depth*view.pitch*s;
  const dy=along*s+depth*view.pitch*c;
  const px=view.x+view.scale*body.orbit*dx;
  const py=view.y+view.scale*body.orbit*dy;
  const portrait=view.width/view.height<1.10;
  const fx=portrait || !settings.names ? .5 : .663;
  const fy=portrait && settings.names ? .305 : .465;
  const closeSize=portrait ? Math.min(view.height*.205,view.width*.35) : Math.min(view.height*.307,view.width*.198);
  const ringFit = id===6 ? Math.min(closeSize*.79,view.width*.138)
    : id===7 ? Math.min(closeSize*.83,view.height*.227) : closeSize;
  const detailRadius=ringFit*camera.closeZoom;
  const radius=body.size*view.scale*(id===0?1:1+.105*depth);
  const intensity=.34-depth*.47;
  const baseLight=normalize(-dx,dy,intensity);
  const targetLight=normalize(-.89,.32,.52);
  const light=normalize(...baseLight.map((v,k)=>mix(v,targetLight[k],f)));
  const baseRotation=[.16,.22,.02,-.04,.26,-.12,.07,.29,-.03][id];
  const tilt=body.tilt*rad+(id===6?-.10:0);
  const elevation=id===6 ? .333 : id===7 ? -.25 : .07;
  return {
    id, map:body.map, x:mix(px,view.width*fx,f), y:mix(py,view.height*fy,f),
    radius:mix(radius,detailRadius,f), depth:id===0?0:depth*body.orbit,
    opacity:focused?1:view.fade, light, tilt:tilt+camera.angle*f,
    rotation:baseRotation-view.time/body.spin+camera.twist*f,
    elevation:id===0?0:elevation
  };
}

function addMoon(objects){
  const earth=objects[3];
  const f=camera.body===3?camera.focus:0;
  const angle=1.1-view.time*.064;
  const distance=earth.radius*mix(2.07,1.35,f);
  const side=Math.sin(angle);
  const x=distance*Math.cos(angle);
  const y=distance*side*.48;
  objects.push({
    ...earth, id:9, map:'moon', radius:earth.radius*.265,
    x:earth.x+x*.96+y*.28, y:earth.y+y*.96-x*.28,
    depth:earth.depth+side*22, tilt:.12, rotation:angle/TAU,
  });
}

function pick(x,y){
  if(camera.next>=0 || camera.progress>.18)return -1;
  for(let i=bodiesOnScreen.length-1;i>=0;i--){
    const obj=bodiesOnScreen[i];
    const distance=Math.hypot(x-obj.x,y-obj.y);
    if(distance<=Math.max(14,obj.radius+6))return obj.id===9?3:obj.id;
    if(obj.id===6){
      const dx=x-obj.x,dy=y-obj.y;
      const u=dx*Math.cos(obj.tilt)-dy*Math.sin(obj.tilt);
      const v=dx*Math.sin(obj.tilt)+dy*Math.cos(obj.tilt);
      if(Math.hypot(u,v/Math.sin(obj.elevation))<2.34*obj.radius)return 6;
    }
  }
  for(const box of labelBoxes){
    if(x>box.x && x<box.x+box.w && y>box.y && y<box.y+box.h)return box.id;
  }
  return -1;
}

function positionNames(){
  const hover=pointer.inside && !pointer.drag ? pick(pointer.x,pointer.y) : -1;
  pointer.hover=hover;
  $('scene').classList.toggle('on-body',hover>=0);
  haloMark.hidden=hover<0;
  labelBoxes=[];
  const height=Math.max(11,Math.min(innerWidth*.0082,17));
  const order=bodiesOnScreen.filter(o=>o.id<9).sort((a,b)=>(b.id===hover)-(a.id===hover)||b.radius-a.radius);
  for(const obj of order){
    const id=obj.id, label=labels[id], hot=hover===id;
    const r=obj.radius;
    const w=height*(bodies[id].name.length*.86+1.4);
    const h=height*1.65;
    const bottom=r*(id===6 ? 1.32 : id===7 ? 1.92 : 1)+h*.92;
    if(hot){
      const d=(r+8)*2;
      haloMark.style.cssText='width:'+d+'px;height:'+d+'px;transform:translate('+(obj.x-d/2)+'px,'+(obj.y-d/2)+'px)';
    }
    const visible=(hot || (settings.names && id!==0)) && view.fade>0 && obj.x>-r && obj.x<innerWidth+r && obj.y>-r && obj.y<innerHeight+r;
    const anchors=[ [obj.x,obj.y+bottom],[obj.x,obj.y-bottom],[obj.x+r+w*.64,obj.y],[obj.x-r-w*.64,obj.y] ];
    let position=null;
    if(visible)for(const [x,y] of anchors){
      if(x<w/2 || x>innerWidth-w/2 || y<h*.6 || y>innerHeight*.938-h/2)continue;
      if(!hot && order.some(other=>other.id!==id && Math.hypot(Math.max(0,Math.abs(other.x-x)-w/2),Math.max(0,Math.abs(other.y-y)-h/2))<other.radius+3))continue;
      if(!hot && labelBoxes.some(box=>Math.abs(box.x+box.w/2-x)<(box.w+w)*.5 && Math.abs(box.y+box.h/2-y)<h))continue;
      position={x,y};
      break;
    }
    label.hidden=!position;
    if(!position)continue;
    const {x,y}=position;
    labelBoxes.push({id,x:x-w/2,y:y-h/2,w,h});
    label.classList.toggle('hot',hot);
    const snap=value=>Math.round(value*view.ratio)/view.ratio;
    label.style.transform='translate('+snap(x-90)+'px,'+snap(y-11)+'px)';
  }
}

function frame(now){
  requestAnimationFrame(frame);
  if(settings.sleeping || document.hidden){lastFrame=now;return}
  if(now-lastFrame<1000/settings.fps-.7 && lastFrame)return;
  const dt=lastFrame?Math.min(.1,(now-lastFrame)/1000):0;
  lastFrame=now;
  updateOrbits(dt);
  moveCamera(dt);
  const objects=bodies.map(project);
  addMoon(objects);
  objects.sort((a,b)=>a.depth-b.depth);
  bodiesOnScreen=objects;
  paintObjects(view,objects);
  positionNames();
  updateControls(now);
}

async function start(){
  const maps=await loadMaps();
  skyMap=maps.stars_milky_way;
  resize();
  let canvas=$('space');
  try {
    paintObjects=solarRenderer(canvas,maps);
  } catch(error) {
    console.error(error);
    const replacement=canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas=replacement;
  }
  if(!paintObjects)paintObjects=canvasRenderer(canvas,maps);
  canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{paintObjects=solarRenderer(canvas,maps)});
  window.addEventListener('resize',resize);
  refreshControls();
  showControls('Click a planet   ·   Drag to rotate   ·   Scroll to zoom',5900);
  frame(performance.now());
}
