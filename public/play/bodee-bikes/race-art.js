import * as T from './vendor/three.module.min.js';

const colorspace = T.SRGBColorSpace, cache = new Map();
const loader = new T.ImageLoader();
function tile(name, linear = false) {
  if (!cache.has(name)) {
    const blank=document.createElement('canvas');blank.width=blank.height=linear?512:768;
    const ctx=blank.getContext('2d');ctx.fillStyle=linear?'#8080ff':'#bbb';ctx.fillRect(0,0,blank.width,blank.height);
    const t=new T.CanvasTexture(blank);
    loader.load(new URL('./textures/' + name + '.webp', import.meta.url).href,image=>{ctx.drawImage(image,0,0,blank.width,blank.height);t.needsUpdate=true;});
    if (!linear) t.colorSpace = colorspace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    cache.set(name, t);
  }
  return cache.get(name);
}

const meters = {stucco:4.5,stone:3.6,asphalt: 3.6, concrete: 3.8, trail: 7, brick: 2.9, panel: 3.3};
const relief = {stucco:.42,stone:.72,asphalt: .48, concrete: .52, brick: .7, panel: .66};
export function surface(options, name, box = false) {
  const m = new T.MeshStandardMaterial(options);
  if (!name) return m;
  m.map = tile(name);
  if (relief[name]) {
    m.normalMap = tile(name + '-normal', true);
    m.normalScale.setScalar(relief[name]);
  }
  if (box) {
    // Keep brick and corrugation close to real-world size on instanced boxes.
    m.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vec3 nrm=abs(normal);
        vec3 dims=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
        #ifdef USE_INSTANCING
          dims*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        #endif
        vec2 span=nrm.x>.5 ? dims.zy : nrm.y>.5 ? dims.xz : dims.xy;
        vec2 tileScale=span/${meters[name].toFixed(3)};
        vMapUv*=tileScale;
        #ifdef USE_NORMALMAP
          vNormalMapUv*=tileScale;
        #endif
      `);
    };
    m.customProgramCacheKey = () => 'curbline-scaled-box-' + name;
  }
  return m;
}
export function surfaceMeters(name) { return meters[name] ?? 1; }

let shades;
function gradients() {
  if (shades) return shades;
  const make = (rgb, stops) => {
    const c = document.createElement('canvas'); c.width=c.height=128;
    const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64,64,0,64,64,64);
    for (const [f,a] of stops) g.addColorStop(f,`rgba(${rgb},${a})`);
    ctx.fillStyle=g; ctx.fillRect(0,0,128,128);
    const t = new T.CanvasTexture(c); t.colorSpace=colorspace; return t;
  };
  shades = {
    contact: make('10,12,15',[[0,.80],[.33,.59],[.64,.25],[.96,0],[1,0]]),
    glow: make('255,172,83',[[0,.47],[.25,.20],[.65,.06],[1,0]]),
    halo: make('255,175,104',[[0,.32],[.10,.24],[.30,.09],[.81,.012],[1,0]])
  };
  return shades;
}
const plane = new T.PlaneGeometry(2,2);
// Bake the soft body shadow and both tyre patches into one small map.
// The plane has local +Y pointing to the rear, so +Z is toward the top.
let bikeShade;
function bikeFootprint(){
  if(bikeShade)return bikeShade;
  const c=document.createElement('canvas');c.width=128;c.height=256;
  const ctx=c.getContext('2d');
  function spot(x,z,w,h,alpha){
    ctx.save();ctx.translate(64+x*100,128-z*100);ctx.scale(w*100,h*100);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(9,11,17,'+alpha+')');
    g.addColorStop(.5,'rgba(9,11,17,'+alpha*.49+')');
    g.addColorStop(1,'rgba(9,11,17,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  spot(-.066,-.09,.562,1.16,.59);
  spot(0,0,.28,.94,.38);
  for(const z of [-.61,.63]){
    spot(0,z,.155,.395,.65);
    spot(0,z,.068,.186,.98);
  }
  bikeShade=new T.CanvasTexture(c);bikeShade.colorSpace=colorspace;
  return bikeShade;
}
export function placeBikeShadow(mesh,p,ground,heading,pitch,height=p.y){
  const rise=Math.max(0,height-ground);
  const settled=rise<.08;
  mesh.material.map=settled?bikeFootprint():gradients().contact;
  mesh.material.opacity=Math.max(.12,.84-rise*.24);
  mesh.position.set(p.x-rise*.24,ground+.034,p.z-rise*.33);
  mesh.rotation.set(-Math.PI/2-(settled?pitch:0),heading,0,'YXZ');
  mesh.scale.set(.64+rise*.21,1.28+rise*.22,1);
}
export function contactShadow() {
  const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({
    map:gradients().contact, transparent:true, depthWrite:false, polygonOffset:true,polygonOffsetFactor:-2
  }));
  mesh.rotation.order='YXZ';mesh.rotation.x=-Math.PI/2;
  return mesh;
}
const pools = new Map();
export function dockLamp(parent, p) {
  if (!pools.has('pool')) {
    pools.set('pool',new T.MeshBasicMaterial({map:gradients().glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.69,polygonOffset:true,polygonOffsetFactor:-1}));
    pools.set('halo',new T.SpriteMaterial({map:gradients().halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.65}));
  }
  const o=new T.Mesh(plane,pools.get('pool'));
  o.rotation.set(-Math.PI/2+p.pitch,p.a,0,'YXZ');o.position.set(p.x,p.y+.031,p.z);o.scale.set(4.8,5.4,1);parent.add(o);
  const light=new T.Sprite(pools.get('halo'));light.position.set(p.x,p.y+4.55,p.z);light.scale.set(2.65,2.65,1);parent.add(light);
}

export function makeWater(color, night) {
  const m = new T.MeshStandardMaterial({color, roughness:.27,side:T.DoubleSide});
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vDockWater;\n'+s.vertexShader;
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDockWater=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vDockWater;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=vDockWater.xz;
      float ripple=sin(q.y*7.1+2.15*sin(q.x*.72+q.y*.37))+sin(q.y*13.8-q.x*1.5)*.32+sin(q.x*3.3+q.y*4.8)*.25;
      float broken=sin(q.x*.97+sin(q.y*.63)*2.2)*.5+.5;
      float glint=smoothstep(.88,1.28,ripple)*mix(.26,1.,broken);
      diffuseColor.rgb*=.87+.074*ripple+.14*glint;
      diffuseColor.rgb+=glint*${night ? 'vec3(.035,.040,.065)' : 'vec3(.024,.054,.063)'};
    `);
  };
  m.customProgramCacheKey=()=> night?'dock-water-night':'dock-water-day';
  return m;
}

export function makeSky() {
  const sky = new T.Mesh(new T.SphereGeometry(155,28,14),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{top:{value:new T.Color()},base:{value:new T.Color()},night:{value:0},port:{value:0}},
    vertexShader:'varying vec3 skyV;void main(){skyV=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
    fragmentShader:`
      varying vec3 skyV; uniform vec3 top,base; uniform float night,port;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(skyV);
        float w=smoothstep(-.12,.76,d.y);
        float sun=max(0.,dot(d,normalize(vec3(-.43,.12,.90))));
        vec3 rgb=mix(base,top,w);
        vec2 uv=d.xz/max(.105,d.y+.23)*vec2(2.5,4.4)+vec2(2.7,-4.5);
        float n=noise(uv)*.57+noise(uv*2.05+2.)*.30+noise(uv*4.1+1.)*.13;
        float cloud=smoothstep(.55,.80,n)*smoothstep(-.015,.20,d.y);
        rgb=mix(rgb,mix(vec3(.31,.32,.36)+pow(sun,8.)*vec3(.46,.24,.14),vec3(.075,.085,.14),night),cloud*.64);
        rgb+=(1.-night)*(vec3(.30,.15,.062)*pow(sun,16.)+vec3(1.25,.76,.33)*smoothstep(.9989,.9996,sun));
        if(port>.5){
          // Layer the headlands behind the working harbor. As altitude
          // falls, the visible strip of ocean shrinks toward the horizon.
          float u=atan(d.x,d.z),horizon=-.012-cameraPosition.y*.00036;
          float ridge=noise(vec2(u*6.,1.5))*.115+noise(vec2(u*27.,4.))*.032;
          float coast=horizon+ridge-.028;
          rgb=mix(rgb,vec3(.34,.46,.53)+.28*pow(sun,6.),1.-smoothstep(coast-.005,coast+.003,d.y));
          float shore=horizon+ridge*.7-.052+noise(vec2(u*81.,1.))*.009;
          rgb=mix(rgb,vec3(.21,.34,.4)+.15*pow(sun,9.),1.-smoothstep(shore-.002,shore+.002,d.y));
          if(d.y<horizon){
            float sparkle=noise(vec2(u*18.,d.y*850.));
            float glint=pow(max(0.,dot(d,normalize(vec3(-.43,-.14,.9)))),30.);
            rgb=mix(vec3(.025,.22,.27),vec3(.13,.52,.59),sparkle*.37+.46);
            rgb+=vec3(.85,.60,.33)*glint*(.2+.9*smoothstep(.56,.76,sparkle));
            rgb=mix(rgb,vec3(.63,.72,.75),.43*exp((d.y-horizon)*23.));
          }
        }
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  // Only shade the pixels left open after drawing opaque scenery.
  sky.renderOrder=50;sky.frustumCulled=false;
  return sky;
}
export function courseLighting(scene, sky, fill, sun, name, theme) {
  const night=name==='harbor'||!!theme.night, sunCoords=night?[-30,43,64]:[-34,30,71];
  sky.material.uniforms.base.value.setHex(theme.sky);
  sky.material.uniforms.top.value.setHex(theme.top??{paseo:0x5896b0,canal:0x567890,yard:0x68798c,pines:0x6b98ad,harbor:0x101725}[name]);
  sky.material.uniforms.night.value=Number(night);
  sky.material.uniforms.port.value=Number(name==='cerro');
  scene.fog=new T.FogExp2(theme.fog,theme.density??(name==='pines'?.0103:night?.0076:.0068));
  fill.color.setHex(night?theme.fill??0x95b4df:0xb9cddd);
  fill.groundColor.setHex(night?0x4f455b:0x736658);
  fill.intensity=night?1.56:1.85;
  sun.color.setHex(theme.night?theme.sun:night?0xb4caff:theme.sun);
  sun.intensity=night?1.06:2.45;
  sun.position.set(...sunCoords);
}
