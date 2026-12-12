import * as T from 'three'
import {physical as P,postures,exercises as E} from './sim/data.ts'
import type {Frame} from './sim/core.ts'

/** Parcae's local frame has the bow along +X and dorsal along +Y. */
export class Vessel {
 canvas=document.createElement('canvas')
 private renderer?:T.WebGLRenderer
 private scene=new T.Scene()
 private hull=new T.Group()
 private camera=new T.OrthographicCamera(-8,8,8,-8,.1,100)
 private fins:T.Group[]=[]
 private plume=new T.Group()
 private steam=new T.Group()
 private heat=new T.MeshBasicMaterial({color:0x55cee8})
 private last=''
 private deployed=.5
 private lastTime=0
 constructor(){
   const context=this.canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true})
   if(context){
     this.renderer=new T.WebGLRenderer({canvas:this.canvas,context,alpha:true,antialias:true,logarithmicDepthBuffer:true})
     this.renderer.setClearColor(0,0)
   }
   const key=new T.DirectionalLight(0xfff6e1,3.1)
   key.position.set(4,8,4)
   const rim=new T.DirectionalLight(0x86deff,4)
   rim.position.set(-4,2,-7)
   this.scene.add(this.hull,key,rim,new T.HemisphereLight(0xb5d9ff,0x37547b,1.5))
   this.construct()
 }
 private construct(){
   const hull=this.hull
   const ice=new T.MeshStandardMaterial({color:0xc1d1db,metalness:.43,roughness:.55})
   const panel=new T.MeshStandardMaterial({color:0x687b91,metalness:.58,roughness:.53})
   const coal=new T.MeshStandardMaterial({color:0x202e41,metalness:.4})
   const gold=new T.MeshStandardMaterial({color:0xe18431})
   const glass=new T.MeshBasicMaterial({color:0x87edff})
   const stripe=new T.MeshStandardMaterial({color:0x234c82,metalness:.42})
   const box=new T.BoxGeometry()
   const blocks=new Map<T.Group,Map<T.Material,T.Matrix4[]>>()
   const block=(group:T.Group,mat:T.Material,x:number,y:number,z:number,l:number,h:number,w:number,a=0)=>{
     if(!blocks.has(group))blocks.set(group,new Map())
     const parts=blocks.get(group)!
     if(!parts.has(mat))parts.set(mat,[])
     const m=new T.Matrix4().makeRotationY(a).scale(new T.Vector3(l,h,w)).setPosition(x,y,z)
     parts.get(mat)!.push(m)
   }
   const drum=(group:T.Group,mat:T.Material,x:number,y:number,z:number,a:number,b:number,l:number,n=8)=>{
     const mesh=new T.Mesh(new T.CylinderGeometry(a,b,l,n),mat)
     mesh.rotation.z=-Math.PI/2;mesh.rotation.x=Math.PI/n
     mesh.position.set(x,y,z);group.add(mesh)
   }
   // Pressure hull with segmented white cladding and an open truss towards the drive.
   drum(hull,coal,0,0,0,.67,.68,10)
   drum(hull,panel,4.92,0,0,.36,.73,1.64)
   drum(hull,ice,5.64,0,0,.27,.45,.65)
   block(hull,glass,5.98,0,0,.037,.17,.24)
   for(let j=0;j<10;j++){
     const x=-3.28+j*.79
     drum(hull,[1,2,6,9].includes(j)?stripe:ice,x,0,0,.77,.75,.74)
     block(hull,panel,x,.69,0,.65,.17,.89)
     block(hull,j===7?gold:ice,x,.79,0,.49,.09,.65)
   }
   for(const s of [-1,1]){
     block(hull,coal,.08,0,s*.71,8.4,.37,.13)
     for(let i=0;i<13;i++){
       const x=-3.5+i*.58
       block(hull,i%5===0?stripe:ice,x,.05,s*.8,.53,.47,.23)
       block(hull,i%4?panel:glass,x,.08,s*.925,.28,.09,.022)
     }
     block(hull,ice,4.52,.02,s*.54,1.88,.43,.38,s*.24)
     block(hull,coal,3.65,.29,s*.59,1.1,.18,.21)
     for(const y of [-.48,.48])block(hull,ice,.4,y,s*.55,7.7,.11,.13)
     for(const j of [-2.95,-.53]){
       const fin=new T.Group()
       this.fins.push(fin);hull.add(fin)
       fin.position.set(j,-.1,s*.89)
       block(fin,panel,0,0,s*1.52,1.94,.07,3.14)
       for(let i=0;i<5;i++){
         for(let a=0;a<4;a++){
           const z=s*(.38+i*.60)
           block(fin,a%3===1?stripe:coal,-.70+.47*a,.03,z,.435,.06,.54)
           block(fin,coal,-.70+.47*a,-.04,z,.44,.04,.54)
         }
         block(fin,this.heat,.02,.055,s*(.1+i*.60),1.82,.021,.022)
       }
       for(const a of [-1,1])block(fin,ice,a*.95,0,s*1.55,.055,.11,3.27)
       block(fin,gold,0,0,s*3.12,1.88,.14,.1)
     }
     block(hull,panel,-3.85,0,s*.85,2,.85,.56)
     for(let i=0;i<7;i++)block(hull,ice,-4.55+i*.22,.02,s*1.1,.115,.72,.18)
     drum(hull,coal,-4.92,0,s*.94,.39,.25,.95)
     drum(hull,glass,-5.42,0,s*.94,.21,.2,.06)
     block(hull,ice,1.38,.92,s*.45,1.46,.4,.35)
     block(hull,glass,1.68,.92,s*.635,.68,.07,.03)
     for(let i=0;i<4;i++)block(hull,panel,3+.10*i,.5,s*.48,.035,.53+i*.17,.04)
   }
   for(let i=0;i<7;i++)drum(hull,i%2?coal:panel,-3.8-i*.21,0,0,.91,.92,.18,12)
   drum(hull,coal,-5.48,0,0,.59,.87,.81,16)
   drum(hull,panel,-5.9,0,0,.9,.94,.14,16)
   drum(hull,glass,-6,0,0,.78,.78,.08,16)
   block(hull,coal,1.52,1,0,1.46,.67,.85)
   block(hull,glass,1.68,1.25,0,1.27,.11,.9)
   block(hull,ice,1.54,1.39,0,1.67,.19,.97)
   block(hull,ice,1.15,1.73,0,.19,.64,.13)
   block(hull,gold,1.15,2.13,0,.06,.22,.07)
   for(const [group,batches] of blocks){
     for(const [mat,matrices] of batches){
       const mesh=new T.InstancedMesh(box,mat,matrices.length)
       matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
       mesh.instanceMatrix.needsUpdate=true;group.add(mesh)
     }
   }
   hull.add(this.plume,this.steam)
   this.plume.position.x=-6.02
   for(let j=0;j<7;j++){
     const length=.9+j*.62
     const gas=new T.MeshBasicMaterial({color:j<2?0xcafaff:0x339eff,transparent:true,opacity:.5/(j+1),depthWrite:false,blending:T.AdditiveBlending})
     drum(this.plume,gas,-length/2,0,0,.55+.07*j,0,length,16)
   }
   for(const side of [-1,1]){
     const spray=new T.Mesh(new T.ConeGeometry(.7,3,12),new T.MeshBasicMaterial({color:0x99cfff,transparent:true,opacity:.42}))
     spray.position.set(0,side*2.3,0);spray.rotation.z=side===1?Math.PI:0;this.steam.add(spray)
   }
 }
 render(big:boolean,yaw:number,pitch:number,scale:number,x:number,y:number,w:number,h:number,s:Frame,time:number,reduced:boolean){
   const size=big?Math.min(w,h)*.99:clampSize(Math.min(w,h)*.22*scale**.35)
   const res=Math.floor(size*Math.min(devicePixelRatio||1,2))
   const target=postures[s.posture].wings
   const delta=(time-this.lastTime)*.001
   this.lastTime=time
   this.deployed=reduced?target:this.deployed+Math.sign(target-this.deployed)*Math.min(Math.abs(target-this.deployed),delta*1.35)
   const vent=s.t-s.ventedAt<E.coolingDuration
   const signature=[big,yaw,pitch,scale,x,y,res,s.posture,Math.round(this.deployed*100),Math.floor(s.heat/P.sink*50),vent].join(',')
   if(signature===this.last)return
   this.last=signature
   this.canvas.style.cssText='width:'+size+'px;height:'+size+'px;left:'+(x-size/2)+'px;top:'+(y-size/2)+'px'
   if(this.canvas.width!==res){
     if(this.renderer)this.renderer.setSize(res,res,false)
     else this.canvas.width=this.canvas.height=res
   }
   this.camera.position.set(0,28*Math.sin(pitch*Math.PI/180),28*Math.cos(pitch*Math.PI/180))
   this.camera.lookAt(0,0,0)
   this.camera.zoom=big?scale*1.08:1
   this.camera.updateProjectionMatrix()
   this.hull.rotation.y=(big?.68:.78)+yaw*Math.PI/180
   this.heat.color.setHSL(.54*(1-s.heat/P.sink),1,.58)
   for(const [i,fin] of this.fins.entries())fin.scale.z=this.deployed*(1+(i%2)*.03)
   this.plume.visible=s.posture!=='EMCON'
   this.plume.scale.x=s.posture==='Sprint'?1.8:s.posture==='Cruise'?.45:.87
   this.steam.visible=vent
   if(this.renderer)this.renderer.render(this.scene,this.camera)
   else this.software()
 }
 // Local files can run on machines without WebGL. Project the same triangles there.
 private software(){
   const ctx=this.canvas.getContext('2d')!,n=this.canvas.width/2
   this.hull.updateMatrixWorld()
   this.camera.updateMatrixWorld()
   const faces:{points:T.Vector3[],depth:number,color:string}[]=[]
   this.hull.traverseVisible(mesh=>{
     if(!(mesh instanceof T.Mesh))return
     const geo=mesh.geometry,idx=geo.index
     for(let i=0;i<(mesh instanceof T.InstancedMesh?mesh.count:1);i++){
       const m=new T.Matrix4()
       if(mesh instanceof T.InstancedMesh)mesh.getMatrixAt(i,m)
       m.premultiply(mesh.matrixWorld)
       const vertices=Array.from({length:geo.attributes.position.count},(_,j)=>new T.Vector3().fromBufferAttribute(geo.attributes.position,j).applyMatrix4(m).project(this.camera))
       for(let j=0;j<idx.count;j+=3){
         const points=[0,1,2].map(k=>vertices[idx.getX(j+k)])
         const [a,b,c]=points
         const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
         if(normal.z<0)continue
         faces.push({points,depth:(a.z+b.z+c.z)/3,color:mesh.material.color.clone().multiplyScalar(.65+normal.y*.27+normal.z*.3).getStyle()})
       }
     }
   })
   ctx.clearRect(0,0,2*n,2*n)
   for(const f of faces.sort((a,b)=>b.depth-a.depth)){
     ctx.fillStyle=f.color;ctx.beginPath()
     for(const p of f.points)ctx.lineTo(n+p.x*n,n-p.y*n)
     ctx.fill()
   }
 }
}
function clampSize(n:number){return Math.max(85,Math.min(220,n))}
