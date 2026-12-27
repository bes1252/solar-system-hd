'use strict';

function halo(ctx,x,y,radius,stops) {
  const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
  for(const [offset,color] of stops)gradient.addColorStop(offset,color);
  ctx.fillStyle=gradient;
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}

// Render the sky once per resize, with a stable distribution of foreground stars.
function paintSky(canvas,map) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const w=canvas.width, h=canvas.height;
  const unit=Math.max(.65,Math.min(w/1920,h/1080));
  const random=seededRandom(623451);
  ctx.fillStyle='#02040b';
  ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.translate(.44*w,.44*h);
  ctx.rotate(-.53);
  const size=Math.max(w*2.35,h*3.1);
  ctx.globalCompositeOperation='lighter';
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(map,-size*.5,-size*.25,size,size*.5);
  ctx.globalAlpha=.54;
  ctx.drawImage(map,-size*.5,-size*.25,size,size*.5);
  ctx.restore();
  ctx.globalCompositeOperation='lighter';
  halo(ctx,w*.79,h*.12,w*.48,[[0,'#1c355635'],[.46,'#0c234419'],[1,'#0b183100']]);
  halo(ctx,w*.11,h*.76,w*.41,[[0,'#32234e35'],[1,'#1d144300']]);
  for(let i=0;i<Math.max(1800,w*h/780);i++){
    const x=random()*w, y=random()*h;
    const intensity=random()**5;
    const radius=(.22+intensity*.89)*unit;
    const color=random()<.22 ? '#ffe4be' : random()<.45 ? '#9ecaff' : '#e5eeff';
    if(intensity>.88){
      halo(ctx,x,y,radius*6,[[0,color+'65'],[.42,color+'14'],[1,color+'00']]);
      if(random()<.18){
        ctx.fillStyle=color+'3a';
        ctx.fillRect(x-radius*4,y-.35,radius*8,.7);
        ctx.fillRect(x-.35,y-radius*4,.7,radius*8);
      }
    }
    ctx.globalAlpha=.24+intensity*.74;
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(x,y,radius,0,TAU);
    ctx.fill();
    ctx.globalAlpha=1;
  }
  ctx.globalCompositeOperation='source-over';
  halo(ctx,w*.5,h*.48,Math.hypot(w*.5,h*.52),[[0,'#01040a00'],[.65,'#01040b12'],[1,'#01040c9a']]);
}

function paintPaths(canvas,view) {
  const {x,y,scale,ratio,roll,pitch}=view;
  const ctx=canvas.getContext('2d');
  ctx.resetTransform();
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.scale(ratio,ratio);
  ctx.translate(x,y);
  ctx.rotate(roll);
  ctx.scale(scale,scale);
  if(view.orbits){
    ctx.lineWidth=Math.max(.68,1/ratio)/scale;
    for(const body of bodies.slice(1)){
      const radius=body.orbit;
      const tint=ctx.createLinearGradient(0,-radius*pitch,0,radius*pitch);
      tint.addColorStop(0,'rgba(169,196,233,.17)');
      tint.addColorStop(.52,'rgba(190,212,236,.31)');
      tint.addColorStop(1,'rgba(177,208,238,.41)');
      ctx.strokeStyle=tint;
      ctx.beginPath();
      ctx.ellipse(0,0,radius,radius*pitch,0,0,TAU);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation='lighter';
  halo(ctx,0,0,635,[[0,'#ffb32eff'],[.13,'#ff850092'],[.2,'#fb65144b'],[.37,'#dc460e20'],[.64,'#ac3a0b0b'],[1,'#aa360000']]);
  ctx.globalCompositeOperation='source-over';
}

// A lower-cost Canvas rendering path is also available on systems without WebGL.
function canvasRenderer(canvas,maps){
  const ctx=canvas.getContext('2d');
  function rings(obj,front){
    ctx.save();
    ctx.rotate(-obj.tilt);
    ctx.scale(1,Math.sin(obj.elevation));
    for(let i=116;i<230;i++){
      if(i>=191 && i<199)continue;
      ctx.strokeStyle='rgba(236,209,171,'+(.35+.17*Math.sin(i*3)+.21*Math.sin(i*.22))+')';
      ctx.lineWidth=obj.radius*.015;
      ctx.beginPath();
      ctx.arc(0,0,obj.radius*i/100,front?0:Math.PI,front?Math.PI:TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
  return (view,objects)=>{
    ctx.setTransform(view.ratio,0,0,view.ratio,0,0);
    ctx.clearRect(0,0,view.width,view.height);
    for(const obj of objects){
      if(obj.opacity<.001)continue;
      const r=obj.radius;
      ctx.save();
      ctx.globalAlpha=obj.opacity;
      ctx.translate(obj.x,obj.y);
      if(obj.id===6)rings(obj,false);
      if(obj.id===0)halo(ctx,0,0,r*2.3,[[0,'#ffe899'],[.43,'#ffad38'],[.52,'#ff6c003c'],[1,'#ff8b0000']]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0,0,r,0,TAU);
      ctx.clip();
      ctx.save();
      ctx.rotate(-obj.tilt);
      const offset=(((obj.rotation+.5)%1)+1)%1;
      for(let j=-1;j<=1;j++){
        ctx.drawImage(maps[obj.map],r*4*(j-offset),-r,4*r,2*r);
      }
      ctx.restore();
      if(obj.id){
        const angle=Math.atan2(-obj.light[1],obj.light[0]);
        ctx.rotate(angle);
        const shade=ctx.createLinearGradient(-r,0,r,0);
        shade.addColorStop(0,'#010615fa');
        shade.addColorStop(.32,'#070e22cd');
        shade.addColorStop(.7,'#13132410');
        shade.addColorStop(1,'#ffdd9b29');
        ctx.fillStyle=shade;
        ctx.fillRect(-r,-r,r*2,r*2);
        halo(ctx,0,0,r,[[0,'#9bceff00'],[.89,'#9bceff00'],[1,'#a9cfee66']]);
      }
      ctx.restore();
      if(obj.id===6)rings(obj,true);
      ctx.restore();
    }
  };
}
