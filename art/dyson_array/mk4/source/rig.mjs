// Dyson Array Series • editable subassemblies in an X/Z ground plane, -Z front.
// Use 100 construction divisions across a deck, then convert to model units.
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {atlas} from './texture.mjs'
const tier=4
if(![4,5].includes(tier))throw Error('Pass a tier from 4 or 5')
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
for(const x of ['assets','build'])mkdirSync(x,{recursive:true})
const title=tier===4?'Stellar Dyson Array':'Singularity Dyson Array'
const size=[0,5,7,15,19,25][tier]*16, height=[0,3,5,9,12,15][tier]*16, factor=size/100,H=height/factor
const parts=tier===4?6:20, output=[0,1024,4096,16384,65536,262144][tier]
const R=n=>Math.round(n*1e8)/1e8,rad=Math.PI/180,pair=[-1,1],zero=[0,0,0],sin=x=>Math.sin(rad*x),cos=x=>Math.cos(rad*x)
const cubes=[],bones=[],drivers=[]
function bone(name,parent=null,origin=zero,rotation=zero){
 if(bones.find(b=>b.name===name))throw Error(name)
 bones.push({name,parent,origin:origin.map(R),rotation:rotation.map(R)})
 return name
}
function box(bone,name,center,size,paint,rotation=zero,origin=center){
 if(size.some(e=>!isFinite(e)||e<=0))throw Error(name+' '+size)
 const q={bone,name,from:center.map((x,i)=>R(x-size[i]*.5)),to:center.map((x,i)=>R(x+size[i]*.5)),paint,origin:origin.map(R),rotation:rotation.map(R)}
 cubes.push(q)
 return q
}
function rod(g,n,p,q,w,h,m,extra=0){
 const v=q.map((x,i)=>x-p[i]),l=Math.hypot(...v)
 box(g,n,p.map((x,i)=>(x+q[i])*.5),[w,h,l+extra],m,[-Math.asin(v[1]/l)/rad,Math.atan2(v[0],v[2])/rad,0])
}
const P=(t,r,y)=>[r*sin(t),y,r*cos(t)]
function around(g,n,t,r,y,w,h,d,m){
 box(g,n,P(t,r,y),[w,h,d],m,[0,t,0])
}
function disc(g,n,y,h,r,m,x=0,z=0,count=4){
 for(let j=0;j<count;j++)box(g,n+' '+(j+1),[x,y,z],[r*2*Math.tan(Math.PI/(count*2)),h-.006*j,2*r],m,[0,j*180/count,0])
}
function stack(g,n,rows){
 for(const [y,h,r,m] of rows)disc(g,n+' '+y,y,h,r,m)
}
function drive(g,kind,sample){drivers.push({g,kind,sample});return g}
const turn=(g,u)=>drive(g,'rotations',t=>[0,u*t,0])
const swivel=(g,a,phase=0)=>drive(g,'rotations',t=>[0,a*Math.sin(t*2*Math.PI+phase),0])
const track=(g,range,phase=0)=>drive(g,'rotations',t=>[range*(.5-.5*Math.cos(t*2*Math.PI+phase)),0,0])
const grow=(g,lo,phase=0,axes=[1,1,1],cycles=1)=>drive(g,'scales',t=>axes.map(e=>e?lo+(1-lo)*(.5+.5*Math.cos(2*Math.PI*cycles*t+phase)):1))
const flower=tier===4
const root=bone('root'),base=bone('foundation',root),mounts=bone('anchor_frames',root),core=bone('collector',root)
const B=tier<3?4.6:3.65
const frontPanel=m=>({wall:'steel',north:m,south:m})
function foot(g,x,z,w,d,y=B){
 const tile=(n,v,W,h,D,m,u=0,a=0)=>box(g,n,[x+u,y+v,z+a],[W,h,D],m)
 const r=w/12
 tile('Flanged sole',r*.69,w,r*1.38,d,'graphite')
 tile('Body',r*2.32,w*.87,r*2.14,d*.85,'steel')
 tile('Shoulder',r*3.66,w*.73,r*.97,d*.72,'trim')
 for(const s of pair){
  tile('Socket face',r*2.35,w*.46,r*1.95,r*.65,'graphite',0,s*d*.42)
  tile('Charge indicator',r*2.35,w*.19,r*1,r*.64,tier<3?'warm':'lit',0,s*(d*.42+r*.35))
  tile('Anchor lug',r*1.68,w*.18,r*2.6,d*.6,'foot',w*.38*s)
 }
}
function pad(){
 // Three rectangular deck sections and four diagonal corner blocks make a chamfered plinth.
 const bevel=tier<=2?4:tier===3?18:14,inner=50-bevel
 const top={wall:'foot',up:'deck',down:'graphite'}
 box(base,'Foundation spine',zero.map((_,i)=>i===1?B/2:0),[100-2*bevel,B,99.24],top)
 for(const s of pair){
  box(base,'Foundation apron',[s*(49.81-bevel/2),B/2,0],[bevel-.38,B,2*inner],top)
 }
 for(const s of pair)for(const t of pair){
  box(base,'Diagonal filler',[inner*s,B/2,inner*t],[bevel*Math.SQRT2,B-.05,bevel*Math.SQRT2],top,[0,s*t*45,0])
 }
 // A tiled working surface, cable raceways and paired edge lights.
 const m=2*inner,n=tier<3?3:4
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const W=m/n
  box(base,'Inlaid paving',[(i+.5)*W-inner,B-.012,(j+.5)*W-inner],[W-.1,.105,W-.1],top)
 }
 for(let j=0;j<4;j++){
  const a=j*90,diag=a+45,d=(100-bevel)/Math.SQRT2
  const along=(label,t,r,x,y,w,h,l,c)=>box(base,label,[r*sin(t)+x*cos(t),y,r*cos(t)-x*sin(t)],[w,h,l],c,[0,t,0])
  along('Plinth beam',a,48.38,0,B*.54,m-.12,B*.82,2.98,'foot')
  along('Curb',a,48.19,0,B+.14,m,.55,2.46,'steel')
  along('Flush edge',a,49.82,0,B*.54,m-.3,1.19,.20,'graphite')
  along('Corner skirt',diag,d-1.4,0,B*.55,Math.SQRT2*bevel-.45,B*.91,2.6,'steel')
  along('Corner bezel',diag,d-1.7,0,B+.125,Math.SQRT2*bevel-1.55,.5,1.6,'trim')
  along('Corner strip',diag,d-.01,0,B*.52,bevel*.98,.85,.28,tier===1?'warm':'lit')
  const count=tier<3?7:5
  for(let i=0;i<count;i++){
   const offset=m*(i+.5)/count-inner
   const color=i%2===0?'warm':tier<=2?'hazard':'lit'
   along('Guide stripe',a,48.3,offset,B+.49,(i%2===0?.33:.53)*m/count,.17,1.45,color)
   along('Recessed marker',a,49.946,offset,B*.55,2.9,.55,.108,i%2?'lit':'warm')
  }
  if(tier>=3)for(const sign of pair){
   along('Splice plate',diag,d-1.95,sign*bevel*.39,B+.28,2,.81,2.17,'foot')
   along('Landing light',diag,d-1.97,sign*bevel*.39,B+.77,.83,.24,1.33,'warm')
  }
 }
}
pad()

const id=n=>String(n).padStart(2,'0')
const lasers=[],folds=[]
const yawName='sun_azimuth'
const receiver=flower?'petal_carriage':'ring_carriage'
const getBone=n=>bones.find(b=>b.name===n)
const smooth=x=>.5-.5*cos(180*Math.min(1,Math.max(0,x)))
const s3=x=>[x,x,x].map(R)
const legsY=B+3.68,riserY=B+9.55
const pivot=flower?flowerDeck():37.2
const sky=bone(yawName,root,[0,pivot,0])
const fixed=bone('deck_fittings',root)
getBone(mounts).origin=[0,legsY,0]
getBone(core).origin=[0,riserY,0]
if(flower){
 for(const n of [receiver,'drive_ring','warped_light'])if(getBone(n))getBone(n).parent=sky
 const turret=bone('optical_turret',sky,[0,pivot,0])
 for(const c of cubes){
  if(c.bone===core&&c.name.startsWith('Field hub')&&c.from[1]>pivot)c.bone=turret
 }
 for(let i=0;i<6;i++){
  const n='petal_'+id(i+1)
  folds.push([n,0,-(i%2?28:60)-getBone(n).rotation[0],i%2])
 }
 for(const b of bones)if(b.name.startsWith('field_pylon_'))b.parent=fixed
 const feet={}
 for(const b of [...bones])if(b.name.startsWith('sector_')){
  const k=b.name.slice(-2)
  feet[k]=bone('footing_'+k,fixed,[0,B,0],b.rotation)
 }
 for(const c of cubes){
  const k=c.bone.slice(-2)
  if(c.bone===core&&c.to[1]<=riserY+.76)c.bone=fixed
  if(feet[k]&&/^(outrigger_|sector_|anchor_)/.test(c.bone)&&c.to[1]<=legsY+1.42)c.bone=feet[k]
 }
}else buildOrbit()
outputTerminal()
// Open sockets face the machine front. The panel gate and its contact tabs stay on the platform.
function outputTerminal(){
 const g=bone('energy_output',fixed,[0,B,-43.5])
 const unit=(n,y,w,h,z,d,m,x=0)=>box(g,n,[x,B+y,z],[w,h,d],m)
 unit('Output trunk',.41,4.21,.77,-27,26.16,'foot')
 unit('Power channel',.85,1.4,.16,-27,25.26,'lit')
 unit('Mounting sole',.56,11.05,1.1,-43.45,7.32,'graphite')
 unit('Junction',2.86,9.6,3.87,-43.66,6.82,'steel')
 unit('Deck lock',5.04,10.17,1.02,-43.61,6.82,{wall:'trim',up:'vent'})
 unit('Ferrule',2.9,6.12,4.04,-47,1.6,'graphite')
 unit('Coupling',2.93,5.6,3.25,-47.83,.74,'lit')
 unit('Port',2.93,5.02,2.78,-48.16,.51,'black')
 for(let k=-1;k<=1;k++)unit('Power contact',2.91,.71,1.72,-48.55,.6,'gold',k*1.41)
 for(const s of pair){
  unit('Status indicator',3.04,.69,2.94,-47.21,.55,'hot',s*3.88)
  unit('Bezel',3,1.1,4.49,-44.06,6.2,'alloy',s*4.78)
  unit('Energy guide',5.6,.73,.22,-43.8,4.48,'lit',s*3.42)
 }
}
function sphere(g,cy,r0,stacks,black){
 const step=2*r0/stacks
 for(let i=0;i<stacks;i++){
  const y=(i+.5)*step-r0, rr=Math.sqrt(r0*r0-y*y)
  const mat=black?(Math.abs(y)<.74*r0?'vacuum':'umbra'):'plasma'+(i%4)
  disc(g,black?'Event horizon':'Plasma latitude',cy+y,step+.048,rr,mat,0,0,black?8:5)
 }
}
function flowerDeck(){
 const five=true,four=false
 const N=parts, r=five?10.4:10, L=five?38:four?38:40, p=five?3.25:four?16:1.25
 // The extreme vertex is the outboard corner of the rear petal's pilot light.
 const hTop=(L*sin(p)+6.65*cos(p))*cos(slope(0))+(sin(30)*1.78+cos(30)*(r+L*cos(p)-6.65*sin(p)))*sin(slope(0))
 const y=four?34.75:five?H-hTop:38.2
 const cradle=four?null:bone(five?'petal_carriage':'panel_carriage',root,[0,y,0],[-slope(0),0,0])
 if(cradle){
  drive(cradle,'rotations',t=>[slope(0)-slope(t),0,0])
  stack(cradle,'Gimbal collar',[[y-1.31,.89,9.44,'foot'],[y-.58,.6,9.32,'lit'],[y+.31,1.28,9.54,'steel'],[y+1.11,.37,9.18,'trim']])
 }
 const hinge=bone('drive_ring',core,[0,y,0])
 stack(core,'Power transfer',[
  [B+1.05,2.1,13.6,'graphite'],[B+2.57,1,12.9,'trim'],[B+4.91,3.7,11.65,'foot'],
  [B+7.46,1.4,10.7,'steel'],[B+8.52,.76,9.71,'lit'],[B+9.57,1.38,9.98,'graphite'],
  [(y+10)/2,y-18.5,6.74,'black'],[y-5.39,1.51,8.1,'steel'],[y-4.28,.73,8,'neon'],
  [y-3.3,1.28,8.45,'graphite'],[y-.86,3.62,four?9.15:7.17,'steel'],[y+1.36,.9,four?8.83:6.98,'trim']])
 for(let i=0;i<8;i++){
  const a=i*45
  around(core,'Converter pack',a,12.02,B+4.25,5.4,5.81,3.5,frontPanel(i%2?'vent':'display'))
  around(core,'Converter crown',a,12.06,B+7.21,5.58,.87,3.83,'steel')
  around(core,'Busbar',a,6.77,(y+9.11)*.5,2.96,y-18.66,1.97,'steel')
  around(core,'Power riser',a,7.788,(y+9.11)*.5,1.31,y-20.05,.27,'lit')
  around(core,'Power trace',a,7.97,(y+9.11)*.5,.38,y-21.35,.13,'hot')
  if(four)around(core,'Sensor',a,8.96,y-.5,3.89,3.52,1.5,frontPanel('pin'))
 }
 miniatureSun(y)
 for(let i=0;i<N;i++){
  const a=i*360/N+(four?0:five?30:45), k=String(i+1).padStart(2,'0')
  const g=bone('sector_'+k,mounts,zero,[0,a,0])
  const mount=cradle?bone('crown_socket_'+k,cradle,[0,y,0],[0,a,0]):g
  box(mount,'Fork',[0,y-(four?1.51:.61),r-.32],[four?5.5:6,four?5.72:4.02,five?5.5:5.18],'graphite')
  box(mount,'Bearing',[0,y,r],[four?6.4:8.5,3.48,3.69],'trim')
  for(const s of pair){
   box(mount,'Journal',[s*(four?2.76:4.09),y,r],[four?1.07:1.27,3.14,3.3],{wall:'foot',east:'pin',west:'pin'})
   box(mount,'Witness',[s*(four?2.76:4.05),y+1.64,r],[.74,.16,1.76],'lit')
  }
  const bearing=null
  const wing=bone((five?'petal_':'wing_')+k,mount,[0,y,r],bearing?bearing(0):[-p,0,0])
  if(bearing)drive(wing,'rotations',t=>bearing(t).map((v,j)=>v-bearing(0)[j]))
  if(five)petal(g,wing,k,y,r,L,{a,p})
 }
 return y
}
function slope(t){return 20.5-4.25*(.5-.5*cos(t*360))}
// The stay is pinned to the fixed mast below the slewing bearing, leaving the whole upper deck free.
function stay(g,k,A){
 const end=[0,28.05,10.58]
 const point=(x,t)=>[x,A[1]+(end[1]-A[1])*t,A[2]+(end[2]-A[2])*t]
 const v=bone('compression_stay_'+k,g,A)
 for(const q of [A,end])box(v,'Clevis',q,[5.26,3.17,4.29],{wall:'foot',east:'pin',west:'pin'})
 for(const sign of pair){
  const x=sign*1.37
  rod(v,'Chrome sleeve',point(x,.035),point(x,.94),1.72,2.03,'chrome')
  rod(v,'Compression cylinder',point(x,.12),point(x,.53),2.03,2.89,'steel')
  rod(v,'Joint lamp',point(x,.4),point(x,.46),2.22,3.08,'lit')
  rod(v,'Piston collar',point(x,.74),point(x,.86),2.06,2.58,'trim')
 }
}
function miniatureSun(y){
 const cy=y+9.42
 stack(core,'Field hub',[[15.42,1.64,8.04,'trim'],[17.05,1.65,8.05,'foot'],[24.51,1.52,8.13,'steel'],[25.51,.74,8.21,'lit'],
 [y+2.39,1.44,6.38,'graphite'],[y+3.17,.68,5.47,'lit'],[y+3.79,.72,3.51,'steel']])

 const g=bone('stellar_focus','drive_ring',[0,cy,0])
 turn(g,360)
 sphere(g,cy,5.11,15,false)
 const lens=bone('warped_light',core,[0,cy,0],[0,0,14])
 drive(lens,'rotations',t=>[5*sin(360*t),0,7*cos(360*t)])
 for(let j=0;j<3;j++){
  const a=j*120
  const arc=(t,r)=>[sin(a)*r*cos(t),cy+r*sin(t),cos(a)*r*cos(t)]
  for(let k=0;k<10;k++){
   const t=-42+k*8.4,q=u=>arc(u,5.13+1.31*cos90(u))
   function cos90(deg){return cos(deg/42*90)}
   rod(g,'Solar prominence',q(t),q(t+8.4),.25,.23,k%3?'hot':'helium',.1)
  }
 }
 for(let j=0;j<4;j++){
  for(let k=0;k<6;k++){
   const a=j*90+k*11
   rod(lens,'Coronal stream',P(a,7.12,cy),P(a+11,7.12,cy),.39,.22,k%3===2?'hot':'lit',.12)
  }
 }
 const sparks=bone('shear_orbit',lens,[0,cy,0])
 turn(sparks,-360)
 for(let i=0;i<12;i++){
  const t=i*30
  around(sparks,'Solar flare',t,7.88,cy+.66*sin(3*t),i%2?1.42:.5,.36,.38,i%2?'hot':'lit')
 }
 for(let i=0;i<4;i++){
  const a=i*90+45, q=bone('field_pylon_'+(i+1),mounts,zero,[0,a,0])
  foot(q,0,52.78,7.65,7.31)
  rod(q,'Service conduit',[0,B+.26,13.21],[0,B+.26,50.11],1.95,.64,'foot')
  box(q,'Pylon',[0,9.62,52.78],[4.33,7.73,4.21],frontPanel('hatch'))
  box(q,'Inset diode',[0,9.48,54.94],[1.35,4.9,.29],'neon')
  for(const s of pair)box(q,'Upright',[s*2.08,9.95,52.78],[1,7.39,5.11],'steel')
  box(q,'Cap',[0,13.78,52.78],[5.01,1.33,5.08],'graphite')
  box(q,'Lens',[0,14.62,52.78],[3.94,.55,4.14],'lit')
  const tip=bone('beacon_'+(i+1),q,[0,14.82,52.78])
  grow(tip,.46,Math.PI*i*.5,[1,1,1],2)
  box(tip,'Emitter',[0,15.69,52.78],[2.47,1.74,2.47],'lit',[0,45,0])
  box(tip,'Flash',[0,16.96,52.78],[1.34,1.42,1.34],'hot')
 }
}
function petal(g,w,k,y,r,L,bearing){
 // Six feet at the same proportional radius as the Stellar Focus outriggers.
 const F=40.55, z0=11.97, y0=25.95, ay=9.96
 const b=bone('outrigger_'+k,g,[0,B,F])
 const padGroup=bone('anchor_'+k,b,[0,B,F])
 foot(padGroup,0,F,12.85,12.36)
 box(padGroup,'Load pad',[0,8.29,F],[8.71,1.02,8.2],'graphite')
 box(padGroup,'Ankle block',[0,ay,F],[7.8,4.39,6.87],frontPanel('hatch'))
 box(padGroup,'Ankle beacon',[0,ay,44.17],[3.11,.87,.49],'hot')
 box(padGroup,'Outside bumper',[0,6.02,F+5.29],[8.21,2.51,.79],frontPanel('vent'))
 box(padGroup,'Foot light',[0,6.01,F+5.73],[4.9,.65,.32],'lit')
 const hingePaint={wall:'foot',east:'pin',west:'pin'}
 for(const s of pair){
  box(padGroup,'Ankle cheek',[s*3.93,ay,F],[1.74,5.34,5.38],hingePaint,[45,0,0])
  box(padGroup,'Pivot cap',[s*4.84,ay,F],[.64,3.83,3.83],{wall:'trim',west:'pin',east:'pin'})
  box(padGroup,'Corner fluke',[s*4.83,6.81,45.02],[2.04,3.55,2.06],{wall:'steel',up:'pin'})
  box(padGroup,'Edge marker',[s*4.85,6.99,46.1],[1.27,.65,.32],'lit')
 }
 const upper=bone('shoulder_'+k,b,[0,y0,z0])
 box(upper,'Tower saddle',[0,y0,z0],[7.48,6.11,7.87],hingePaint)
 box(upper,'Inboard cap',[0,y0+2.64,z0-.81],[7.77,1.29,5.64],{wall:'steel',up:'vent'})
 for(const s of pair){
  box(upper,'Axle head',[s*3.82,y0,z0],[1.04,4.71,4.71],{wall:'trim',east:'pin',west:'pin'},[45,0,0])
  box(upper,'Bias lamp',[s*4.41,y0,z0],[.36,1.41,1.41],'lit')
 }
 // Local normal of the inclined member, used to align each casing and printed service panel.
 const run=F-z0,drop=y0-ay,len=Math.hypot(run,drop)
 const line=(t,x,n)=>[x,y0-drop*t+n*run/len,z0+run*t+n*drop/len]
 const rail=(n,t0,t1,x,up,W,D,paint,lap=.14)=>rod(b,n,line(t0,x,up),line(t1,x,up),W,D,paint,lap)
 rail('Primary boxed girder',0,1,0,0,6.63,5.22,'graphite')
 rail('Flux channel',.07,.93,0,2.83,3.36,.85,'accent')
 rail('Excitation strip',.14,.91,0,3.31,1.64,.32,'lit')
 rail('White filament',.19,.88,0,3.49,.51,.11,'hot')
 rail('Underbody vent',.14,.9,0,-2.64,3.75,.53,'vent')
 for(const s of pair){
  rail('Piston guide',.055,.94,s*3.08,.32,1.64,3.32,'steel')
  rail('Nickel piston',.37,.86,s*3.95,.13,.97,1.64,'chrome')
  rail('Luminous side slot',.38,.81,s*4.47,.17,.28,.73,'hot')
  rail('Shoulder guard',.092,.357,s*3.32,.43,2.18,4.57,'trim')
  rail('Guard inset',.125,.32,s*4.48,.51,.27,2.53,'vent')
  rail('Ceramic rib',.135,.35,s*2.51,2.74,1.48,.86,'ceramic')
  rail('Toe armor',.82,.968,s*2.85,1.22,2.43,4.35,'alloy')
  rod(b,'Underslung tie',[s*2.14,18.47,10.99],[s*2.14,8.92,37.77],1.44,1.78,'steel',1.08)
  rod(b,'Return cable',[s*2.94,18.41,10.95],[s*2.94,8.91,37.72],.43,.67,'lit')
 }
 box(b,'Lower manifold',[0,18.72,9.51],[6.94,4.31,5.14],hingePaint)
 for(const d of [.119,.362,.797]){
  rail('Locking collar',d-.038,d+.038,0,.03,9.48,6.97,'foot')
  rail('Recessed collar band',d-.014,d+.014,0,.03,9.66,7.14,'steel')
  for(const s of pair)rail('Key bolt',d-.022,d+.022,s*4.78,.15,.36,1.52,'lit')
 }
 // Seat the moving ram directly on the long leg at its outboard joint.
 const level=19.65
 const knee=bone('lift_joint_'+k,b,[0,level,32.38])
 const joint=(n,x,v,z,w,h,d,m)=>box(knee,n,[x,level+v,32.38+z],[w,h,d],m)
 joint('Piston socket',0,-1.55,0,7.85,4.22,5.97,hingePaint)
 joint('Status recess',0,-1.42,3.01,4.26,2.47,.53,frontPanel('display'))
 for(const s of pair){
  rod(knee,'Knuckle plate',[s*2.83,14.4,32.4],[s*2.83,level-1.18,32.38],2.18,4.66,'graphite',.96)
  rod(knee,'Socket brace',[s*3.45,17.79,27.43],[s*3.45,level-.82,32.38],1.62,1.93,'steel',.53)
  joint('Cylinder pin',s*4.03,-1.43,0,1.17,3.57,3.57,{wall:'trim',east:'pin',west:'pin'})
 }
 stay(knee,k,[0,level,32.38])
 // Protected deck conduit between the inverter and isolated foot.
 box(b,'Deck conduit',[0,B+.39,24.2],[3.37,.88,21.17],'foot')
 box(b,'Deck light',[0,B+.89,24.2],[.71,.22,20.96],'lit')
 const widths=[3.45,5.3,7.48,9.12,10.7,11.94,12.66,12.91,12.13,10.66,8.47,5.43,1.52]
 const u=z=>4.33*(z/40)**2
 const pt=(x,h,z)=>[x,y+u(z)+h,r+z*L/40]
 for(let j=0;j<12;j++){
  const a=1.59+38.12*j/12,b=a+38.12/12
  const h=(widths[j]+widths[j+1])*.5
  rod(w,'Curved chassis',pt(0,-.63,a),pt(0,-.63,b),h*2+.2,1.66,'graphite',.13)
  const z0=j?a:3.2,width=h*2-.37
  rod(w,'Curved solar glass '+(j+1),pt(0,.777,z0),pt(0,.777,b),width,1.193,{wall:'laminate',up:'pv_6_8'},.028)
  surfaceUV(cubes.at(-1),width,26,z0,b,3.2,39.71)
  for(const s of pair){
   const rail=(n,z,W,H,paint)=>rod(w,n,pt(s*widths[j],z,a),pt(s*widths[j+1],z,b),W,H,paint,.47)
   rail('Elliptical frame',-.05,2.1,2.69,j===3||j===8?'trim':'steel')
   rail('Luminous rim',1.39,1.46,.34,j===3||j===8?'warm':'alloy')
   rail('Induction line',-1.49,1.25,.44,j%4===0?'hot':'lit')
  }
 }
 for(let j=0;j<4;j++){
  const a=2+9.2*j,b=a+9.2
  rod(w,'Split bus',pt(0,1.415,a),pt(0,1.415,b),.36,.185,'alloy',.05)
  rod(w,'Keel',pt(0,-1.82,a),pt(0,-1.82,b),4.46,1.34,'foot',.31)
  rod(w,'Spine light',pt(0,-2.5,a),pt(0,-2.5,b),1.33,.31,'lit',.28)
 }
 box(w,'Tensioner',[0,y+.79,r+2.42*L/40],[7.08,1.46,4.34*L/40],{wall:'foot',up:'target'})
 box(w,'Beak guard',[0,y+4.25,r+38.04*L/40],[5.35,3.32,3.76*L/40],{wall:'foot',up:'pin'})
 box(w,'Tip lamp',[0,y+6,r+38.59*L/40],[3.56,1.3,2.82*L/40],'warm')
 box(w,'Lamp centre',[0,y+6.433,r+38.84*L/40],[1.81,.64,2.16*L/40],'bright')
}


function surfaceUV(panel,width,W,start,end,z0,z1){
 panel.window=[.5-width/(2*W),(start-z0)/(z1-z0),.5+width/(2*W),(end-z0)/(z1-z0)]
}
// The two bearings have the same origin, so rotating them can never change the
// angle of a collector relative to the sun. The stationary light sources remain vertical.
function annulus(g,label,radius,y,thick,height,m,count=40,gap=0,phase=0){
 for(let i=0;i<count;i++){
  const a=i*360/count+phase
  around(g,label,a,radius,y,2*(radius+thick*.5)*Math.tan(Math.PI/count)-gap,height,thick,m)
 }
}
function buildOrbit(){
 const O=[0,pivot,0]
 const aim=bone(receiver,sky,O,[-17,0,0])
 drive(aim,'rotations',t=>[4.4*(1-cos(t*360)),0,0])
 // A stepped, mirrored coil housing and an isolated vacuum gap below the singularity.
 stack(fixed,'Field inverter',[[B+.89,1.78,12.07,'graphite'],[B+1.98,.68,11.9,'trim'],[B+3.25,1.77,10.8,'steel'],
 [B+4.64,1.18,9.6,'foot'],[B+5.51,.68,9.08,'lit'],[B+6.53,1.55,8.88,'graphite'],[B+7.5,.41,8.51,'trim'],
 [B+7.94,.61,7.6,'magenta'],[B+8.88,1.43,6.86,'steel'],[B+9.54,.57,5.91,'hot']])
 for(let i=0;i<8;i++){
  const a=45*i
  around(fixed,'Heat exchanger',a,10.49,7.55,5.55,4.66,3.08,frontPanel(i%2?'vent':'display'))
  around(fixed,'Plated deflector',a,10.38,10.15,5.61,.88,3.36,'alloy')
  around(fixed,'Indicator',a,11.89,9.27,2.29,.44,.47,'photon')
  around(fixed,'Power tab',a,7.33,11.58,2.65,2.05,1.55,'foot')
 }
 // This narrow channel feeds the black hole, independent of the two rings.
 box(core,'Axial confinement',[0,(pivot+riserY)*.5,0],[2.13,pivot-riserY+.3,2.13],'laser')
 for(let k=0;k<4;k++){
  const a=45+k*90
  around(core,'Guide column',a,2.88,(pivot+riserY)*.5,.42,pivot-riserY+.16,.42,'magenta')
 }
 for(let i=0;i<3;i++){
  const y=17.56+i*7.97
  stack(core,'Compression collar',[[y,1.26,4.13,'foot'],[y+.72,.27,4.16,'hot'],[y-.79,.4,3.65,'lit']])
 }
 stack(sky,'Pole coupler',[[pivot+.37,1.7,4.88,'steel'],[pivot+1.52,.62,4.68,'lit'],[pivot+2.24,1,3.91,'graphite'],[pivot+2.92,.54,3.76,'hot'],[pivot+3.34,.57,2.95,'light']])
 blackHole(pivot+11.65)
 for(const inner of [true,false]){
  const kind=inner?'inner':'outer',N=inner?8:12,step=360/N
  const rotor=bone(kind+'_rotor',aim,O)
  turn(rotor,inner?360:-360)
  const radius=inner?17.85:34.65, bandY=pivot+(inner?.85:-3.23), half=inner?2.2:2.7
  const light=inner?'cyan':'lit', dim=inner?'tide':'violet'
  const R1=inner?14.97:31.68,R2=inner?28.62:47.1
  const Y=bandY+2.69
  const count=N*4
  annulus(rotor,'Receiver band',radius,bandY+.29,2*half,.98,{wall:'steel',down:light},count)
  annulus(rotor,'Insulating ring',radius,bandY+1.08,2*half-.66,.87,'graphite',count,.07)
  annulus(rotor,'Induction tracer',radius+half+.06,bandY+.31,.24,.51,light,count,.43)
  annulus(rotor,'Concentric rim',R2-1.9,bandY+.48,1.46,1.33,'foot',count,.04)
  annulus(rotor,'Rim filament',R2-1.1,bandY+.29,.3,.37,dim,count,.55)
  for(let i=0;i<N;i++){
   const a=step*(i+.5)
   const tag=kind+'_'+id(i+1)
   const frame=bone('frame_'+tag,rotor,O,[0,a,0])
   const hinge=R2-.77
   const panel=bone('panel_'+tag,frame,[0,Y,hinge])
   folds.push([panel,0,inner?46:51,inner])
   // The hinge lies on the outer chord. Folding the inner lip up opens
   // the seams between neighbours, keeping each panel at full scale.
   const beamLen=hinge-radius
   box(frame,'Radial spar',[0,Y-1.61,radius+beamLen*.5],[2.41,1.68,beamLen+.6],'steel')
   box(frame,'Underside line',[0,Y-2.48,radius+beamLen*.5],[.68,.22,beamLen-.27],light)
   box(frame,'Transducer',[0,Y-1.11,radius],[4.1,1.47,2.87],'graphite')
   for(const side of pair){
    box(frame,'Fork cheek',[2.21*side,Y-.68,hinge],[1.1,2.41,2.51],{wall:'trim',east:'pin',west:'pin'})
   }
   box(panel,'Hinge axle',[0,Y-.11,hinge],[4.64,1.26,1.43],'graphite')
   const facets=inner?4:3, delta=step/facets
   const slot=inner?.91:1.13
   const aHalf=delta/2,tan=Math.tan(aHalf*rad)
   const skin=inner?'pv_2_3':'pv_2_4'
   for(let j=0;j<facets;j++){
    const b=-step*.5+delta*(j+.5)
    // Each glass ribbon has a single UV print spanning its tapered chords.
    const edge=j===0?-1:j===facets-1?1:0
    const arc=(name,rr,dy,h,d,m,gap=0,x=0)=>box(panel,name,[rr*sin(b)+x*cos(b),Y+dy,rr*cos(b)-x*sin(b)],[2*rr*tan-gap,h,d],m,[0,b,0])
    const steps=inner?5:6,radial=(R2-R1-1.52)/steps
    for(let k=0;k<steps;k++){
     const r0=R1+.76+k*radial,rr=r0+.5*radial
     const slit=edge?slot:0, W=2*rr*tan-slit-.18
     const X=-edge*slit/2
     const z=Y+(.52+.012*(k%2)+.002*j)
     const q=box(panel,'Curved solar glass '+id(j+1)+'-'+id(k+1),[rr*sin(b)+X*cos(b),z,rr*cos(b)-X*sin(b)],[W,1.64,radial+.033],{wall:'laminate',up:skin},[0,b,0])
     q.window=[0,k/steps,1,(k+1)/steps]
    }
    for(const [rr,w] of [[R1+.35,1.18],[R2-.35,1.26]]){
     arc('Arc bezel',rr,.19,2.31,w,i%4===0?'alloy':'steel',edge?.43:.07)
     arc('Electroluminescent edge',rr,1.405,.24,.51,light,edge?.5:.24)
    }
    // Continuous dark and metallic collector spines follow panel divisions.
    const ra=(R1+R2)*.5
    if(j>0)around(panel,'Silver bus',b-aHalf,ra,Y+.43,.53,1.85,(R2-R1-1.17)/cos(aHalf),inner?'trim':'alloy')
   }
   for(const side of pair){
    const b=side*step*.5,r=(R1+R2)/2
    const bar=(n,x,h,w,t,L,m)=>box(panel,n,[r*sin(b)-side*x*cos(b),Y+h,r*cos(b)+side*x*sin(b)],[w,t,L],m,[0,b,0])
    bar('Side armor',slot*.54,.19,slot-.31,2.44,(R2-R1)*1.004,'graphite')
    bar('Conductor strip',slot*.57,1.42,.41,.28,R2-R1-1.36,i%4===0?'bright':'trim')
   }
   // A unique gold timing mark identifies each moving ring.
   const pilot=i===0,colour=pilot?'warm':light
   box(panel,'Edge clamp',[0,Y+.56,hinge],[3.37,2.27,2.43],{wall:pilot?'gold':'graphite',up:'hatch'})
   box(panel,'Timing marker',[0,Y+1.78,hinge],[2.35,.29,1.27],colour)
   box(panel,'Trailing diode',[0,Y+.27,hinge+1.28],[2.03,.63,.24],colour)
   if(pilot||i===N/2)for(let side of pair){
    box(panel,'Orbital index',[side*3.1,Y+1.66,R2-.69],[1.72,.45,.75],pilot?'gold':'alloy',[0,0,0])
   }
  }
  const launchCount=inner?4:8
  for(let i=0;i<launchCount;i++){
   const angle=(i+.5)*360/launchCount
   const from=P(angle,radius*.978,inner?11.33:11.84),to=[from[0],bandY,from[2]]
   const tag=id(lasers.length+1)
   transmitter(tag,angle,radius*.978,from[1],inner)
   const beam=bone('beam_'+tag,root,from)
   const L=bandY-from[1],w=inner?.77:.94
   const shaft=(n,d,h,frac,m)=>box(beam,n,[from[0],from[1]+frac*L,from[2]],[d,h,d],m)
   shaft('Laser '+tag,w,L,.5,inner?'laser_blue':'laser')
   for(const f of [.064,.933]){
    shaft('Optical collar',w*1.85,.36,f,dim)
    shaft('Focus point',w*1.46,.31,f<.5?f+.016:f-.016,inner?'cyan':'hot')
   }
   lasers.push({bone:beam,from,to,rotor,radius,bandY,bandHalfWidth:half})
  }
 }
}
function transmitter(tag,a,r,y,inner){
 const color=inner?'cyan':'lit',seal=inner?'tide':'violet',s=inner?.84:1
 const g=bone('projector_'+tag,mounts,[0,B,0],[0,a,0])
 const boxAt=(n,x,v,w,h,z,d,c)=>box(g,n,[x,v,z],[w,h,d],c)
 boxAt('Conduit',0,B+.33,s*2.24,.76,(r+10)/2,r-10,'graphite')
 boxAt('Feed',0,B+.79,s*.68,.19,(r+10)/2,r-10,color)
 boxAt('Landing',0,B+.58,s*9.11,1.2,r,s*9.28,'foot')
 boxAt('Landing trim',0,B+1.32,s*8.35,.55,r,s*8.61,'trim')
 boxAt('Induction strip',0,B+1.72,s*7.7,.35,r,s*7.85,seal)
 boxAt('Injector',0,B+3.74,s*6.69,3.87,r,s*6.57,frontPanel('display'))
 boxAt('Upper lock',0,y-2.13,s*6.5,1.37,r,s*6.46,'graphite')
 boxAt('Lens seat',0,y-1.33,s*5.37,.67,r,s*5.4,color)
 boxAt('Collimator',0,y-.79,s*4.13,.69,r,s*4.11,'steel')
 boxAt('Emitter lens '+tag,0,y-.25,s*2.81,.76,r,s*2.81,inner?'cyan':'hot')
 for(const k of pair){
  boxAt('Side rail',k*3.38*s,B+3.6,s*1.39,4.81,r,s*5.51,{wall:'steel',east:'vent',west:'vent'})
  boxAt('High tension',k*3.38*s,B+6.06,s*1.31,.33,r,s*3.14,color)
  boxAt('Socket',k*2.39*s,B+3.69,s*.53,2.23,r+3.38*s,.46,'trim')
 }
}
function blackHole(y){
 const center=[0,y,0]
 const well=bone('singularity',sky,center)
 sphere(well,y,8.23,21,true)
 // Bend light around the event horizon, leaving the silhouette black.
 for(let j=0;j<40;j++){
  const theta=j*9
  for(const [r,w,m] of [[8.58,.61,'light'],[9.01,.4,'magenta']]){
   const f=a=>[r*cos(a),y+r*sin(a),0]
   rod(well,'Photon arc',f(theta),f(theta+9),w,w,m,.054)
  }
 }
 const wave=bone('warp',sky,center,[-7,0,-7])
 const disk=bone('accretion_disk',wave,center)
 turn(disk,-360)
 for(const [k,[r,w,h,m]] of [
  [8.14,1.7,.93,'light'],[9.29,.78,.79,'hot'],[10.14,.99,.61,'dawn'],
  [11.69,2.13,.48,{wall:'magenta',up:'disk',down:'disk'}],[13.11,.7,.39,'violet'],
  [13.84,.22,.24,'photon']].entries()){
  annulus(disk,'Accretion stream '+k,r,y,w,h,m,36,.01,k*2.74)
 }
 for(let i=0;i<20;i++){
  const a=137.5*i
  around(disk,'Redshift',a,10.2+(i%5)*.53,y+.38,i%2?1.62:2.14,.18,.24,i%3?'photon':'hot')
 }
 for(const [Y,w,h,m] of [[9.38,.55,1.47,'lit'],[10.26,.36,.55,'hot'],[10.82,.21,.56,'light']])
  box(well,'Polar jet',[0,y+Y,0],[w,h,w],m)
}
const receivers=[receiver],rootNames=[mounts,core,yawName],order=[]
while(order.length<bones.length){
 const more=bones.filter(b=>!order.includes(b)&&(!b.parent||order.find(x=>x.name===b.parent)))
 if(!more.length)throw Error('Invalid rig graph')
 order.push(...more)
}
bones.splice(0,bones.length,...order)
const frames=[]
for(let tick=0;tick<=120;tick++){
 const f={tick,y:0,rotations:{},scales:{}}
 for(const {g,kind,sample} of drivers)f[kind][g]=sample(tick/120).map(R)
 if(!f.rotations[yawName])f.rotations[yawName]=zero
 for(const n of rootNames)f.scales[n]=[1,1,1]

 frames.push(f)
}
const copy=(tick,f=frames[0])=>({...structuredClone(f),tick})
const maxTilt=-getBone(receivers[0]).rotation[0]
const materializeFrames=Array.from({length:61},(_,tick)=>{
 const f=copy(tick)
 let folded=0
 for(const [n,axis,deg,early] of folds){
  const k=1-smooth((tick-(flower?(early?0:9):(early?13:20)))/(flower?(early?24:34):25))
  const rot=[0,0,0];rot[axis]=R(deg*k)
  f.rotations[n]=rot
  folded=Math.max(folded,k)
 }
 const dy=flower?(21.65-pivot)*folded:(16.25-pivot)*(1-smooth(tick/36))
 if(flower){
  f.scales[core]=[1,R(1+dy/(pivot-riserY)),1]
  f.scales[mounts]=[1,R(1+dy/(pivot-legsY)),1]
 }else f.scales[core]=[1,R(1+dy/(pivot-riserY)),1]
 f.positions={[yawName]:[0,R(dy*factor),0]}
 f.rotations[receiver]=[R(maxTilt*(1-smooth((tick-41)/19))),0,0]
 return f
})
// In the Overworld the sun travels in the east-west vertical plane.
// Solve the cubic timing curve of the default day. Positive X is east.
function sunAngle(time){
 const U=((time+18000)%24000)/24000
 const curve=(t,c)=>3*t*(1-t)*(1-t)*c+3*t*t*(1-t)*(1-c)+t*t*t
 let lo=0,hi=1
 for(let j=0;j<32;j++){const m=(lo+hi)/2;if(curve(m,.362)<U)lo=m;else hi=m}
 return curve((lo+hi)/2,.241)*360
}
function align(f,az,tilt){
 f.rotations[yawName]=[0,R(az),0]
 for(const n of receivers)f.rotations[n]=[R(maxTilt-tilt),0,0]
 return f
}
const sunFrames=Array.from({length:241},(_,tick)=>{
 const time=(tick*100)%24000,theta=sunAngle(time),q=theta>180?theta-360:theta
 const f=copy(tick,frames[tick%120])
 for(const name of ['inner_rotor','outer_rotor','accretion_disk','stellar_focus','shear_orbit']){
  if(f.rotations[name])f.rotations[name][1]=R(frames[120].rotations[name][1]*tick/120)
 }
 // Signed pitch lets the assembly track through solar noon without a sudden 180° flip.
 let tilt=Math.min(maxTilt,Math.max(-maxTilt,-q))
 if(time>12800&&time<18000)tilt=-maxTilt*(1-smooth((time-12800)/3600))
 if(time>=18000&&time<23200)tilt=maxTilt*smooth((time-19600)/3600)
 return align(f,-90,tilt)
})
const acquireFrames=Array.from({length:21},(_,tick)=>{
 const u=smooth(tick/20),f=align(copy(tick),-90*u,maxTilt)
 // Pull the head in during the one-off quarter turn to clear adjacent builds.
 const travel=flower?.055:0
 f.scales[yawName]=s3(1-travel*Math.sin(u*Math.PI))
 return f
})
// Intersect vertical light rays with the moving receiver plane in every clip.
// The sliding optical contact is independent of the phase of either rotor.
for(const seq of [frames,materializeFrames,acquireFrames,sunFrames]){
 for(const f of seq)for(const l of lasers){
  const [x,y,z]=l.from,A=f.rotations[yawName][1],T=maxTilt-f.rotations[receiver][0]
  const Y=pivot+(f.positions?.[yawName]?.[1]||0)/factor
  const end=Y+(l.bandY-pivot)/cos(T)+(x*sin(A)+z*cos(A))*Math.tan(T*rad)
  if(end<y)throw Error('negative ray')
  f.scales[l.bone]=[1,R((end-y)/(l.bandY-y)),1]
 }
}
const animations={}
function clip(n,sequence,loop=true){
 const channels={}
 for(const kind of ['rotations','scales','positions'])for(const g of Object.keys(sequence[0][kind]||{})){
  if(!channels[g])channels[g]={}
  const values=sequence.map(f=>f[kind][g].map((x,i)=>(kind==='rotations'&&i<2||kind==='positions'&&i===0)?-x:x))
  const flat=values.every(q=>q.join()===values[0].join())
  channels[g][kind==='rotations'?'rotation':kind==='positions'?'position':'scale']=flat?values[0]:Object.fromEntries(values.map((q,i)=>[(i/20).toFixed(2),q]))
 }
 animations['animation.dyson_array_t'+tier+'.'+n]={loop,animation_length:(sequence.length-1)/20,bones:channels}
}
clip('cycle',frames)
clip('hold',Array(21).fill(frames[0]))
clip('lower',frames.slice(0,61),'hold_on_last_frame')
clip('raise',frames.slice(60),'hold_on_last_frame')
clip('low',Array(21).fill(frames[60]))
clip('deploy',materializeFrames,'hold_on_last_frame')
clip('fold',materializeFrames.slice().reverse(),'hold_on_last_frame')
clip('folded',Array(21).fill(materializeFrames[0]))
clip('acquire',acquireFrames,'hold_on_last_frame')
clip('sun_track',sunFrames)
atlas(cubes,tier)
const phys=v=>v.map(x=>R(x*factor))
for(const l of lasers){
 l.from=phys(l.from);l.to=phys(l.to)
 for(const k of ['radius','bandY','bandHalfWidth'])l[k]=R(l[k]*factor)
}
for(const b of bones)b.origin=phys(b.origin)
for(const q of cubes)for(const field of ['from','to','origin'])q[field]=phys(q[field])
writeFileSync('build/design.json',JSON.stringify({tier,title,width:size,size,height,output,parts,lasers,cubes,bones,frames,materializeFrames,acquireFrames,sunFrames}))
writeFileSync('build/motion.json',JSON.stringify({format_version:'1.8.0',animations}))
console.log(title,size,height,cubes.length,bones.length,'clips',Object.keys(animations).length)
