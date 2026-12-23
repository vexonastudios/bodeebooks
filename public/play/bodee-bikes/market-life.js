import * as T from './vendor/three.module.min.js';
import {contactShadow} from './race-art.js';
import {footpaths,pavement} from './district.js';

// One batch for the walking rig and one for all foot shadows. Pose comes
// from distance travelled, so paused pedestrians and action replays match.
const residents=[
 [0x252422,0xb77550,0x457c8f,0x24374b],
 [0x342118,0xd5936d,0xeac392,0x744437],
 [0x241712,0x9c5837,0xb74232,0x25405b],
 [0x4c3c30,0xcc895c,0x406558,0x333340],
 [0x543122,0xe0aa80,0xf1cc74,0x1f4554],
 [0x201f1c,0x844832,0xa1b5b9,0x544135]
];
export const marketWalker=i=>i===1||i===4||i>=12;
export function crowd(parent){
 const list=footpaths.map((_,i)=>i).filter(marketWalker);
 const bodies=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshLambertMaterial(),list.length*42);
 const shade=contactShadow(),shadows=new T.InstancedMesh(shade.geometry,shade.material,list.length);
 const limb=new T.Object3D(),local=new T.Object3D(),axis=new T.Vector3(),vertical=new T.Vector3(0,1,0),color=new T.Color();
 const transform=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(new T.Vector3(),1.05);
 parent.add(bodies,shadows);
 for(const mesh of [bodies,shadows]){
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.count=0;
 }
 let n=0;
 function place(col){
   limb.updateMatrix();transform.multiplyMatrices(local.matrix,limb.matrix);
   bodies.setMatrixAt(n,transform);bodies.setColorAt(n++,color.setHex(col));
 }
 function part(col,x,y,z,w,h,d,pitch=0){
   limb.position.set(x,y,z);limb.scale.set(w,h,d);limb.rotation.set(pitch,0,0);place(col);
 }
 function link(col,x,y,z,u,v,t,r){
   axis.set(u-x,v-y,t-z);
   limb.position.set((x+u)/2,(y+v)/2,(z+t)/2);
   limb.scale.set(r,axis.length()*.5+r*.69,r*.98);
   limb.quaternion.setFromUnitVectors(vertical,axis.normalize());place(col);
 }
 return (people,cam)=>{
   n=0;shadows.count=0;
   frustum.setFromProjectionMatrix(transform.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   for(const [j,i] of list.entries()){
     const person=people[i],path=footpaths[i];
     const {x,z,facing,stride}=person;
     const d=Math.hypot(x-cam.position.x,z-cam.position.z);
     bounds.center.set(x,.92,z);
     if(d>48||!frustum.intersectsSphere(bounds))continue;
     const [hair,skin,shirt,trousers]=residents[j],shoe=0x332c27;
     const step=Math.sin(stride),bounce=.031*Math.cos(stride*2),hip=.868+bounce;
     const scale=[.97,1.02,1,.95,.98,1.03][j];
     const height=pavement(x,z);
     shade.position.set(x+.12,height+.047,z-.085);shade.scale.set(.64,.48,1);shade.updateMatrix();
     shadows.setMatrixAt(shadows.count++,shade.matrix);
     const turn=Math.min(1,Math.max(0,((path.span||12)-Math.abs(z-path.center))/.18));
     local.position.set(x,height,z);local.scale.setScalar(scale);
     local.rotation.y=(facing<0?Math.PI:0)*turn+(1-turn)*Math.PI*.5;
     local.updateMatrix();
     const lean=.025*Math.cos(stride);
     part(trousers,0,hip,.002,.166,.136,.113);
     part(shirt,lean,hip+.299,.019,.201,.32,.126,-.05);
     part(shirt,lean*.6,hip+.136,.012,.172,.17,.118);
     part(skin,lean,hip+.57,.028,.066,.102,.071);
     part(skin,lean,hip+.694,.046,.108,.147,.115,-.09);
     part(hair,lean,hip+.765,.007,.119,.101,.126,-.25);
     if(d<23){
       part(skin,lean,hip+.685,.154,.025,.025,.032);
       for(const side of [-1,1]){
         part(skin,lean+side*.099,hip+.69,.034,.021,.036,.027);
         part(hair,lean+side*.04,hip+.707,.148,.019,.01,.011);
       }
       if(j%2){
         part(hair,lean,hip+.635,-.042,.125,.189,.087,.1);
         part(hair,lean,hip+.83,-.053,.066,.077,.073);
       }else{
         part(0x314155,lean,hip+.794,.022,.128,.078,.137);
         part(0x283445,lean,hip+.756,.142,.118,.014,.097);
       }
     }
     if(j%3===2){
       part(0x365057,lean,hip+.31,-.12,.173,.237,.097);
       part(0x784a28,lean,hip+.23,-.199,.129,.1,.033);
       for(const side of [-1,1])link(0x2f3539,lean+side*.153,hip+.54,-.078,lean+side*.133,hip+.37,.11,.019);
     }
     for(const s of [-1,1]){
       const swing=s*step,lift=Math.max(0,Math.cos(stride)*s);
       const ankle=.082+.135*lift,foot=.30*swing,knee=(hip+ankle)*.5+.015;
       const bend=foot*.48+.057+.109*lift;
       link(trousers,s*.084,hip,0,s*.101,knee,bend,.085);
       link(trousers,s*.101,knee,bend,s*.11,ankle,foot,.064);
       part(shoe,s*.11,ankle-.018,foot+.044,.074,.064,.143,lift*.4);
       if(d<23)part(0xd9d6ca,s*.11,ankle-.058,foot+.044,.074,.021,.143,lift*.4);
       const arm=lean+s*.196,elbow=hip+.245,hand=hip+.046+.075*Math.abs(swing);
       link(shirt,arm*.91,hip+.475,.011,arm+s*.026,elbow,-swing*.119,.072);
       link(skin,arm+s*.026,elbow,-swing*.119,arm+s*.04,hand,.087-swing*.235,.046);
       part(skin,arm+s*.04,hand-.052,.087-swing*.235,.043,.076,.044);
     }
   }
   bodies.count=n;
   if(n){
     bodies.instanceMatrix.needsUpdate=true;bodies.instanceColor.needsUpdate=true;
     shadows.instanceMatrix.needsUpdate=true;
   }
 };
}
