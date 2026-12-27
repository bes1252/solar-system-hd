'use strict';

// Analytic spheres with an orthographic camera. All angles, ring intersections,
// occultations and material coordinates are evaluated in object space.
const quadVertex = `#version 300 es
layout(location = 0) in vec2 corner;
uniform vec2 viewport;
uniform vec2 center;
uniform float radius;
uniform float extent;
out vec2 surface;
void main(){
    surface = vec2(corner.x, -corner.y) * extent;
    vec2 p = (center + corner * radius * extent) / viewport;
    gl_Position = vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
}`;

const sphereFragment = `#version 300 es
precision highp float;
in vec2 surface;
uniform int body;
uniform float time;
uniform float meridian;
uniform float tilt;
uniform float elevation;
uniform float opacity;
uniform float pixel;
uniform vec3 light;
uniform sampler2D albedo;
uniform sampler2D clouds;
uniform sampler2D night;
uniform sampler2D rings;
out vec4 frag;
const float pi=3.14159265359;

vec2 coordinates(vec3 n) {
    return vec2(0.5 + atan(n.x,n.z)/(2.*pi) + meridian, .5-asin(clamp(n.y,-1.,1.))/pi);
}

vec4 sun(float r, vec3 normal){
    float angle = atan(surface.y,surface.x)/(2.*pi);
    float h = max(0.,r-1.);
    float u = angle + time*.001;
    vec3 stream = texture(albedo, vec2(u*4., .49 + .07*sin(angle*18.85)-h*.27+time*.008)).rgb;
    float rays = texture(albedo, vec2(u*2., .36-h*.09 + stream.g*.05)).g;
    float filament = smoothstep(.44,.94,rays+.42*(stream.g-.5));
    float flare = exp(-h*(16.-8.*filament)) * (.16+1.6*filament*filament);
    float edge = exp(-h*58.);
    float falloff = 1.-smoothstep(.85,1.58,h);
    vec3 glow = vec3(1.,.26,.025)*flare+vec3(1.,.68,.22)*edge;
    glow += vec3(.71,.22,.022)*exp(-h*3.1)*(.5+.45*rays);
    vec4 result = vec4(glow*falloff,clamp((edge+.5*flare)*falloff,0.,1.));
    if(r < 1.+pixel){
        vec2 uv=coordinates(normal);
        vec3 plasma = texture(albedo,uv).rgb;
        float fine = texture(albedo,uv*2.+vec2(-time*.003, time*.001)).g;
        float heat = .82*plasma.g + .29*fine + .16*normal.z;
        vec3 photosphere = mix(vec3(1.,.20,.005),vec3(1.,.81,.20),smoothstep(.27,.76,heat));
        photosphere += vec3(.03,.24,.68)*smoothstep(.72,1.18,heat);
        photosphere += vec3(.12,.28,.22)*pow(1.-normal.z,3.);
        result = mix(result,vec4(photosphere,1.),1.-smoothstep(1.-pixel,1.+pixel,r));
    }
    return result;
}

vec4 ringSample(float dist){
    float t = (dist-1.10)/1.26;
    vec4 map = texture(rings,vec2(clamp(t,0.,1.),.5));
    float inside = smoothstep(0.,.04,t)*(1.-smoothstep(.96,1.,t));
    return vec4(map.rgb*1.65+vec3(.09,.065,.037),map.a*inside);
}

void main(){
    float c=cos(tilt), s=sin(tilt);
    mat2 roll = mat2(c,-s,s,c);
    vec2 xy = roll * surface;
    float r=length(xy);
    float z=sqrt(max(0.,1.-dot(xy,xy)));
    vec3 normal=normalize(vec3(xy,z));
    if(body==0){
        frag = sun(r,normal)*opacity;
        return;
    }
    vec3 l=vec3(roll*light.xy,light.z);
    float ce=cos(elevation), se=sin(elevation);
    vec3 axis=vec3(0.,ce,se);
    vec3 local=vec3(normal.x,dot(normal,axis),-se*normal.y+ce*normal.z);
    float incidence=dot(normal,l);
    float lit=clamp(incidence,0.,1.);
    float terminator=smoothstep(-.16,.22,incidence);
    vec3 air=vec3(.8,.71,.62);
    float haze=.15;
    if(body==2){air=vec3(1.,.63,.19);haze=.52;}
    if(body==3){air=vec3(.16,.56,1.);haze=1.;}
    if(body==4){air=vec3(1.,.38,.14);haze=.44;}
    if(body==5 || body==6){air=vec3(1.,.8,.61);haze=.33;}
    if(body==7){air=vec3(.31,.91,1.);haze=.52;}
    if(body==8){air=vec3(.18,.48,1.);haze=.71;}
    float thickness=max(pixel,.002);
    float coverage=1.-smoothstep(1.-thickness*.63,1.+thickness*.63,r);
    vec3 rimLight=air*(.15+.85*terminator);
    vec3 scattering=rimLight*haze*exp(-max(0.,r-1.)*39.)*.54;
    vec4 result=vec4(scattering,0.);
    if(r<1.+thickness){
        vec2 uv=coordinates(local);
        vec3 tex=texture(albedo,uv).rgb;
        vec3 emission=vec3(0.);
        float average=dot(tex,vec3(.299,.587,.114));
        tex=mix(vec3(average),tex,1.19);
        if(body==3){
            float water=smoothstep(.015,.18,tex.b-tex.r);
            tex=mix(tex,tex*vec3(.30,.83,1.32),water);
            vec2 cloudUV=uv+vec2(.02+time*.00055,0.);
            float cloud=texture(clouds,cloudUV).r;
            float cloudShadow=texture(clouds,cloudUV+vec2(.002,-.001)).r;
            tex*=1.-.4*cloudShadow;
            tex=mix(tex,vec3(1.),min(1.,cloud*1.36));
            vec3 cities=texture(night,uv).rgb;
            emission=max(vec3(0.),cities-vec3(.014,.028,.08))*vec3(2.,1.6,1.1)*(1.-terminator)*(1.-.49*cloud);
            float spec=pow(max(0.,dot(normal,normalize(l+vec3(0.,0.,1.)))),40.);
            emission+=vec3(.95,.83,.62)*spec*water*(1.-cloud)*.44;
        }
        if(body==5)tex=(tex-.4)*1.24+.4;
        if(body==8)tex*=vec3(1.05,1.17,1.27);
        float diffuse=pow(lit,.53);
        vec3 radiance=tex*(vec3(.052,.073,.131)+vec3(1.22,1.17,1.12)*diffuse);
        radiance+=tex*vec3(.18,.072,.026)*smoothstep(-.08,.12,incidence)*(1.-diffuse);
        if(body==6 && abs(dot(axis,l))>.001){
            float d=-dot(axis,normal)/dot(axis,l);
            if(d>0.) radiance*=1.-.67*ringSample(length(normal+l*d)).a;
        }
        radiance+=emission+rimLight*haze*(.63*pow(1.-z,3.)+.17*pow(1.-z,1.2));
        radiance+=vec3(.06,.12,.19)*pow(1.-z,4.);
        result=mix(result,vec4(radiance,1.),coverage);
    }
    if(body==6 || body==7){
        vec3 p=vec3(xy,-xy.y*ce/se);
        float dist=length(p);
        if(dist>1.08 && dist<2.39 && (r>1. || p.z>z)){
            vec4 bands=ringSample(dist);
            if(body==7){
                float thin=abs(dist-1.85);
                bands=vec4(.47,.80,.88,.34*(1.-smoothstep(.005,.012+pixel,thin)));
            }
            float along=dot(p,l);
            float shadow=along<0. ? smoothstep(.95,1.03,length(p-l*along)) : 1.;
            vec3 color=bands.rgb*mix(vec3(.12,.16,.22),vec3(1.12,1.07,1.00),shadow);
            result=vec4(color*bands.a,bands.a)+result*(1.-bands.a);
        }
    }
    frag=result*opacity;
}`;

const beltVertex = `#version 300 es
layout(location=0) in vec4 orbit;
uniform vec2 viewport;
uniform vec2 center;
uniform float scale;
uniform float pitch;
uniform float roll;
uniform float yaw;
uniform float time;
uniform float opacity;
uniform float ratio;
out vec4 shade;
void main(){
    float a=orbit.y+yaw-time*.014*pow(467./orbit.x,1.5);
    float c=cos(roll),s=sin(roll);
    vec2 p=vec2(orbit.x*cos(a),orbit.x*sin(a)*pitch+orbit.z);
    p = mat2(c,s,-s,c)*p;
    vec2 clip=(center+scale*p)/viewport;
    gl_Position=vec4(clip.x*2.-1.,1.-2.*clip.y,0.,1.);
    gl_PointSize=clamp(orbit.w*scale*ratio,1.,5.*ratio);
    float alpha=opacity*clamp(.14+.24*orbit.w,.12,.78);
    shade=vec4(mix(vec3(.64,.73,.85),vec3(.95,.78,.61),fract(orbit.x*19.)),alpha);
}`;

const beltFragment = `#version 300 es
precision mediump float;
in vec4 shade;
out vec4 frag;
void main(){
    float fade = 1.-smoothstep(.16,.52,length(gl_PointCoord-.5));
    frag=vec4(shade.rgb,1.)*shade.a*fade;
}`;

function program(gl, vertex, fragment) {
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const id = gl.createProgram();
  gl.attachShader(id,compile(gl.VERTEX_SHADER,vertex));
  gl.attachShader(id,compile(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  const result = {id};
  for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(id,i).name;
    result[name]=gl.getUniformLocation(id,name);
  }
  return result;
}

function solarRenderer(canvas, maps) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,powerPreference:'low-power'});
  if (!gl) return null;
  const shader=program(gl,quadVertex,sphereFragment);
  const debris=program(gl,beltVertex,beltFragment);
  const atlas={};
  for(const [name,img] of Object.entries(maps)){
    if(name==='stars_milky_way') continue;
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    atlas[name]=texture;
  }
  function geometry(values, size) {
    const array=gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,size,gl.FLOAT,false,0,0);
    return array;
  }
  const quad=geometry([-1,-1,1,-1,-1,1,1,1],2);
  const random=seededRandom(230);
  const rocks=[];
  for(let i=0;i<3200;i++){
    let radius=465+(random()+random()-1)*42;
    if(radius>479 && radius<485)radius+=9;
    rocks.push(radius,random()*TAU,(random()+random()-1)*13,.32+1.94*Math.pow(random(),3));
  }
  const belt=geometry(rocks,4);
  gl.useProgram(shader.id);
  for (const [unit,key,map] of [[0,'albedo','sun'],[1,'clouds','earth_clouds'],[2,'night','earth_nightmap'],[3,'rings','saturn_ring_alpha']]){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,atlas[map]);
    gl.uniform1i(shader[key],unit);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);

  return function render(view,objects) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if(view.belt && view.fade>0){
      gl.useProgram(debris.id);
      gl.bindVertexArray(belt);
      gl.uniform2f(debris.viewport,view.width,view.height);
      gl.uniform2f(debris.center,view.x,view.y);
      for(const field of ['scale','pitch','roll','yaw','time','ratio'])gl.uniform1f(debris[field],view[field]);
      gl.uniform1f(debris.opacity,view.fade);
      gl.drawArrays(gl.POINTS,0,rocks.length/4);
    }
    gl.useProgram(shader.id);
    gl.bindVertexArray(quad);
    gl.uniform2f(shader.viewport,view.width,view.height);
    gl.uniform1f(shader.time,view.time);
    for(const obj of objects){
      if(obj.opacity<.001) continue;
      const extent=obj.id===0 ? 2.6 : (obj.id===6 || obj.id===7) ? 2.4 : 1.22;
      const margin=obj.radius*extent;
      if(obj.x+margin<0 || obj.y+margin<0 || obj.x-margin>view.width || obj.y-margin>view.height) continue;
      gl.bindTexture(gl.TEXTURE_2D,atlas[obj.map]);
      gl.uniform1i(shader.body,obj.id);
      gl.uniform2f(shader.center,obj.x,obj.y);
      gl.uniform1f(shader.radius,obj.radius);
      gl.uniform1f(shader.extent,extent);
      gl.uniform1f(shader.pixel,1/(obj.radius*view.ratio));
      gl.uniform1f(shader.tilt,obj.tilt);
      gl.uniform1f(shader.elevation,obj.elevation);
      gl.uniform1f(shader.meridian,obj.rotation);
      gl.uniform1f(shader.opacity,obj.opacity);
      gl.uniform3fv(shader.light,obj.light);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
  };
}
