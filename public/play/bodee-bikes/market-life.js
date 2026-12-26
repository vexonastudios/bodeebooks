import {requestModel} from './street-models.js';
import {pedestrian} from './walker-rig.js';
import * as T from './vendor/three.module.min.js';
import {contactShadow} from './race-art.js';
import {footpaths,pavement} from './district.js';

// Share profiled clothing, limb and accessory meshes across the crowd. Pose comes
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
export function crowd(parent,load=requestModel){
 const rigs=[];
 const keys=['linen','bucket','varsity','green','ochre','flatcap'];
 // Prioritize the two walkers near the intersection.
 for(const j of [2,4,0,3,5,1,6,7,8])load(keys[j%keys.length],source=>{
   const rig=pedestrian(keys[j%keys.length],source);
   rig.mesh.visible=false;parent.add(rig.mesh);rigs[j]=rig;
 });
 const list=footpaths.map((_,i)=>i).filter(marketWalker);
 const fabric=new T.MeshLambertMaterial();
 // Radii along the cuff, elbow, shoulder and the hem, waist, chest and collar.
 function profile(points,n){
   return new T.InstancedMesh(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),10),fabric,list.length*n);
 }
 const jackets=profile([[0,-1],[.86,-1],[.92,-.94],[.81,-.65],[.81,-.27],[.9,.27],[1,.66],[.86,.8],[.44,.965],[.29,.99],[0,1]],2);
 const limbs=profile([[0,-1],[.55,-.97],[.7,-.87],[.79,-.35],[.96,.32],[1,.73],[.78,.94],[0,1]],10);
 const bodies=new T.InstancedMesh(new T.SphereGeometry(1,8,5),fabric,list.length*60);
 const shade=contactShadow(),shadows=new T.InstancedMesh(shade.geometry,shade.material,list.length*3);
 const batches=[bodies,limbs,jackets,shadows];
 const limb=new T.Object3D(),local=new T.Object3D(),axis=new T.Vector3(),vertical=new T.Vector3(0,1,0),color=new T.Color();
 const transform=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(new T.Vector3(),1.05);
 parent.add(...batches);
 for(const mesh of batches){
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.count=0;
 }
 function place(col,mesh=bodies){
   limb.updateMatrix();transform.multiplyMatrices(local.matrix,limb.matrix);
   mesh.setMatrixAt(mesh.count,transform);mesh.setColorAt(mesh.count++,color.setHex(col));
 }
 function part(col,x,y,z,w,h,d,pitch=0,mesh=bodies){
   limb.position.set(x,y,z);limb.scale.set(w,h,d);limb.rotation.set(pitch,0,0);place(col,mesh);
 }
 function link(col,x,y,z,u,v,t,r){
   axis.set(x-u,y-v,z-t);
   limb.position.set((x+u)/2,(y+v)/2,(z+t)/2);
   limb.scale.set(r,axis.length()*.5+r*.69,r*.98);
   limb.quaternion.setFromUnitVectors(vertical,axis.normalize());place(col,r>.035?limbs:bodies);
 }
 return (people,cam)=>{
   for(const mesh of batches)mesh.count=0;
   frustum.setFromProjectionMatrix(transform.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   for(const [j,i] of list.entries()){
     const person=people[i],path=footpaths[i];
     const {x,z,facing,stride}=person;
     const d=Math.hypot(x-cam.position.x,z-cam.position.z);
     bounds.center.set(x,.92,z);
     const rig=rigs[j];
     if(d>48||!frustum.intersectsSphere(bounds)){
       if(rig)rig.mesh.visible=false;
       continue;
     }
     const [hair,skin,shirt,trousers]=residents[j%residents.length],shoe=0x332c27;
     const step=Math.sin(stride),bounce=.021*Math.cos(stride*2),hip=.873+bounce;
     const scale=[.97,1.02,1,.95,.98,1.03][j%residents.length];
     const height=pavement(x,z);
     shade.rotation.z=0;shade.position.set(x+.12,height+.047,z-.085);shade.scale.set(.64,.48,1);shade.updateMatrix();
     shadows.setMatrixAt(shadows.count++,shade.matrix);
     const turn=Math.min(1,Math.max(0,((path.span||12)-Math.abs(z-path.center))/.18));
     local.position.set(x,height,z);local.scale.setScalar(scale);
     local.rotation.y=(facing<0?Math.PI:0)*turn+(1-turn)*Math.PI*.5;
     local.updateMatrix();
     if(rig){
       rig.pose(x,height,z,local.rotation.y,stride,d,turn,person.look,person.greeting);
       if(d<18)for(const {s,offset} of rig.feet){
         // The skin pose and contact patches use the same forward displacement.
         shade.position.set(s*.09,.054,offset).applyMatrix4(local.matrix);
         shade.scale.set(.145,.207,1);shade.rotation.z=-local.rotation.y;
         shade.updateMatrix();shadows.setMatrixAt(shadows.count++,shade.matrix);
       }
       continue;
     }
     const lean=.017*Math.cos(stride),close=d<18;
     part(trousers,0,hip,.002,.166,.129,.119);
     part(shirt,lean,hip+.286,.016,j%2?.193:.217,.266,.139,.046,jackets);
     if(close){
       part(0xf4e4c6,lean,hip+.532,.028,.095,.025,.092);
       if(j%2===0){
         link(0x512920,lean,hip+.524,.127,lean,hip+.044,.135,.009);
         for(const side of [-1,1])part(0x45261d,lean+side*.091,hip+.165,.12,.057,.006,.008);
         part(0xffdb9b,lean+.083,hip+.397,.132,.032,.023,.006);
       }else{
         part(0xddbb7e,lean,hip+.04,.01,.178,.019,.123);
         part(0xfcddaa,lean,hip+.038,.134,.033,.022,.009);
       }
     }
     part(skin,lean,hip+.57,.028,.066,.102,.071);
     part(skin,lean,hip+.694,.046,.108,.147,.115,-.09);
     part(hair,lean,hip+.765,.007,.119,.101,.126,-.25);
     if(d<23){
       part(skin,lean,hip+.635,.089,.08,.088,.069);
       part(skin,lean,hip+.684,.154,.018,.034,.024,-.32);
       part(0x834b3a,lean,hip+.632,.152,.028,.005,.007);
       part(hair,lean,hip+.724,-.036,.108,.106,.095);
       for(const side of [-1,1]){
         part(skin,lean+side*.099,hip+.69,.034,.021,.036,.027);
         part(hair,lean+side*.04,hip+.728,.149,.024,.006,.009);
         part(0x221d19,lean+side*.042,hip+.704,.152,.012,.008,.008);
         if(j%3===2){
           part(0x232d33,lean+side*.048,hip+.703,.151,.049,.033,.015);
           link(0x231811,lean+side*.086,hip+.706,.15,lean+side*.11,hip+.705,.037,.008);
         }
       }
       if(j%2){
         part(hair,lean,hip+.635,-.042,.125,.189,.087,.1);
         part(hair,lean,hip+.83,-.053,.066,.077,.073);
       }else{
         part(j===2?0xc2a377:0x314155,lean,hip+.794,.022,.123,.078,.137);
         part(j===2?0x937852:0x283445,lean,hip+.756,.12,j===2?.175:.118,.014,.104);
       }
     }
     if(j%3===2){
       part(0x365057,lean,hip+.31,-.12,.173,.237,.097);
       part(0x784a28,lean,hip+.23,-.199,.129,.1,.033);
       for(const side of [-1,1])link(0x2f3539,lean+side*.153,hip+.54,-.078,lean+side*.133,hip+.37,.11,.019);
     }
     for(const s of [-1,1]){
       const swing=s*step,lift=Math.max(0,Math.cos(stride)*s);
       const ankle=.086+.106*lift,foot=.276*swing,knee=(hip+ankle)*.5+.02;
       const bend=foot*.48+.057+.109*lift;
       link(trousers,s*.084,hip,0,s*.101,knee,bend,.095);
       link(trousers,s*.101,knee,bend,s*.11,ankle,foot,.079);
       part(shoe,s*.11,ankle-.018,foot+.044,.074,.064,.143,lift*.4);
       if(close){
         part(0xece0ca,s*.11,ankle-.061,foot+.044,.076,.023,.146,lift*.4);
         part(0xd1b999,s*.11,ankle+.012,foot+.09,.051,.009,.041,lift*.42);
         shade.position.set(s*.11,.055,foot+.045).applyMatrix4(local.matrix);
         shade.scale.set(.145,.205,1);shade.rotation.z=-local.rotation.y;shade.updateMatrix();
         shadows.setMatrixAt(shadows.count++,shade.matrix);
       }
       const arm=lean+s*.196,elbow=hip+.245,hand=hip+.046+.075*Math.abs(swing);
       link(shirt,arm*.91,hip+.455,.011,arm+s*.026,elbow,-swing*.119,.082);
       if(close)part(shirt,arm*.97,hip+.405,.016,.078,.097,.093);
       link(j%2===0?shirt:skin,arm+s*.026,elbow,-swing*.119,arm+s*.04,hand,.087-swing*.235,j%2?.051:.064);
       part(skin,arm+s*.04,hand-.052,.087-swing*.235,.041,.077,.046);
       if(close&&s===1&&j%2===1){
         const y=hand-.052,z=.087-swing*.235;
         for(const sign of [-1,1])link(0x6d4533,.26,y,z,.29,y-.149,z+.089*sign,.012);
         part(0xc5834d,.297,y-.283,z,.076,.149,.17,0,jackets);
       }
     }
   }
   for(const mesh of batches)mesh.visible=mesh.count>0;
   for(const mesh of batches)if(mesh.count){
     mesh.instanceMatrix.needsUpdate=true;
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   }
 };
}
