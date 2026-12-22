import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {atlas} from './texture.mjs'
const tier=4
if(![1,2,3,4,5].includes(tier))throw Error('Pass a tier from 1 to 5')
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
for(const x of ['assets','build'])mkdirSync(x,{recursive:true})
// Construction space is 100 units across. Export space uses 16 units per block.
const title=['','Reinforced Energy Core','Advanced Containment Core','Fusion Matrix Core','Stellar Containment Core','Singularity Containment Core'][tier]
const size=[0,5,7,15,19,25][tier]*16, height=[0,5,7,11,14,17][tier]*16, factor=size/100,H=height/factor
const parts=[0,1,3,5,11,15][tier],output=1e6*8**(tier-1)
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
// The optical assembly translates as one piece. The optical paths are solved below.
const at=(...v)=>v[tier-1],id=i=>String(i).padStart(2,'0')
const cy=at(62,62,44.9,44.8,42.3),O=[0,cy,0],lift=at(2.0,1.9,1.38,1.32,1.16)
const r=at(12.45,14.05,12.55,15.86,9.68),five=tier===5,four=tier===4
const root=bone('root'),ground=bone('suspension',root)
const floating=bone('levitation',root,O),receiver=bone('coupler',floating,O)
const lasers=[],phase=t=>2*Math.PI*t
const spin=(g,ang,axis=1)=>drive(g,'rotations',t=>[0,1,2].map(i=>axis===i?ang*t:0))
const pulse=(g,amount,speed=2,offset=0)=>drive(g,'scales',t=>Array(3).fill(1+amount*Math.sin(phase(t)*speed+offset)))
const yAt=t=>lift*Math.sin(phase(t))
drive(floating,'positions',t=>[0,yAt(t)*factor,0])
function orbit(g,n,y,radial,w,h,m,count=32,gap=0,off=0){
 for(let i=0;i<count;i++){
  const a=i*360/count+off
  around(g,n,a,radial,y,2*(radial+w*.5)*Math.tan(Math.PI/count)-gap,h,w,m)
 }
}
function place(g,n,a,r,z,y,w,h,d,m){
 box(g,n,[sin(a)*r+cos(a)*z,y,cos(a)*r-sin(a)*z],[w,h,d],m,[0,a,0])
}
// Independent ground projectors. Empty space separates every contact point.
const moduleWidth=at(13.9,10.35,5.42,4.26,3.28)
const fixedY=moduleWidth*.679
const centerY=cy-at(32.8,35.42,26.04,26.89,23.79)
const ringY=centerY+at(0,3.92,2.14,2.55,1.95)
const recR=at(0,11.4,10.6,11.78,13.18),sourceR=at(0,28.57142857,33.142,34.8,36.9)
const N=parts-1
if(N){
 orbit(receiver,'Induction bus',ringY+1.45,recR,1.64,1.32,'graphite',24)
 orbit(receiver,'Live field strip',ringY+1.47,recR+.84,.35,.53,'lit',24,.34)
 orbit(receiver,'Terminal lid',ringY+2.2,recR,1.75,.54,'trim',24,.23)
 const count=tier===2?4:tier===3?4:7
 for(let j=0;j<count;j++){
  const a=360*j/count
  rod(receiver,'Field yoke',P(a,4,centerY+3.04),P(a,recR,ringY+1.8),1.79,1.4,'steel',.32)
 }
}
for(let i=0;i<parts;i++){
 const central=i===0,tag=id(i+1)
 const a=central?180:360*(i-1)/N+at(0,90,45,7,5)
 const radius=central?0:sourceR, ry=central?centerY:ringY
 const x=central?0:recR, y=fixedY
 const from=P(a,radius,y),to=P(a,x,ry)
 const w=central?at(2.42,2.06,1.81,1.52,1.55):at(0,1.53,1.34,.96,.84)
 const W=moduleWidth
 const turret=bone('projector_'+tag,ground,from,[0,a,0])
 const local=(n,Y,h,b,d,m,u=0,v=0)=>box(turret,n,[from[0]+u,Y,from[2]+v],[b,h,d],m)
 const unit=(n,Y,h,b,d,m,u=0,v=0)=>local(n,Y*W,h*W,b*W,d*W,m,u*W,v*W)
 unit('Emitter foot',.073,.146,1.05,1.05,'graphite')
 unit('Conductor seal',.15,.062,.93,.93,'lit')
 unit('Clutch',.296,.277,.875,.875,{wall:'steel',north:'display',south:'display',east:'vent',west:'vent'})
 unit('Upper shield',.447,.126,.932,.932,{wall:'foot',up:'vent'})
 unit('Iris',.536,.109,.667,.66,'accent')
 unit('Socket',.6,.086,.566,.56,'graphite')
 unit('Emitter lens '+tag,.655,.068,.402,.4,'hot')
 for(const s of pair){
  unit('Clamp',.477,.31,.172,.66,'trim',s*.446)
  unit('Jaw light',.634,.038,.084,.4,'lit',s*.446)
  for(const k of pair)unit('Corner lug',.282,.275,.18,.18,'steel',s*.41,k*.411)
 }
 // Both ports are integral to the projector. The same optical path carries power both ways.
 unit('Duplex manifold',.319,.36,.734,.148,'graphite',0,.478)
 for(const side of pair){
  const input=side<0, name=(input?'Input ':'Output ')+tag
  const io=input?'inlet':'outlet',metal=input?'mint':'honey'
  unit(name+' collar',.321,.321,.321,.155,'trim',side*.176,.532)
  unit(name+' gasket',.321,.279,.279,.07,'black',side*.176,.597)
  unit(name,.321,.228,.228,.065,{wall:metal,south:io},side*.176,.631)
  unit(name+' trace',.511,.046,.136,.255,metal,side*.176,.441)
 }
 const j=central?at(7.8,7.29,6.27,5.46,5.27):at(0,4.88,4.56,3.66,2.77)
 around(receiver,'Receiver shell',a,x,ry+1.47,j,2.02,j*1.04,'steel')
 around(receiver,'Socket insulator',a,x,ry+.48,j*.89,.67,j*.87,'graphite')
 around(receiver,'Receiver lens '+tag,a,x,ry+.1,Math.max(j*.66,w*1.75),.48,Math.max(j*.8,w*1.74),'hot')
 if(central){
  disc(receiver,'Keel socket',ry+2.12,1.14,j*.81,'graphite')
  disc(receiver,'Attractor',ry+2.98,.62,j*.74,'lit')
  disc(receiver,'Return cap',ry+3.74,1.01,j*.62,'trim')
 }
 const D=x-radius,h=ry-y,L=Math.hypot(D,h),A=Math.atan2(D,h)/rad
 const ray=bone('beam_'+tag,turret,from,[A,0,0])
 const shaft=(n,pos,b,l,mat)=>box(ray,n,[from[0],y+L*pos,from[2]],[b,l,b],mat)
 shaft('Laser '+tag,.5,w,L,'laser')
 for(let k=0;k<2;k++){
  shaft('Ion band',k?.943:.057,w*1.22,.32,'lit')
  shaft('Excitation ring',k?.97:.03,w*1.54,.29,'hot')
 }
 drive(ray,'scales',t=>{const u=1+.066*Math.sin(phase(t)*3+a*rad);return [u,Math.hypot(D,h+yAt(t))/L,u]})
 if(!central)drive(ray,'rotations',t=>[Math.atan2(D,h+yAt(t))/rad-A,0,0])
 lasers.push({bone:ray,from,to})
}
// Each rim is segmented around its real axis. The bearing covers span the joints.
function arc(g,n,x,y,z,R0,a0,a1,nseg,w,d,m,gap=.08){
 const theta=(a1-a0)/nseg
 for(let k=0;k<nseg;k++){
  const p=a0+(k+.5)*theta
  box(g,n,[x+R0*cos(p),y+R0*sin(p),z],[w,2*(R0+w*.43)*Math.tan(rad*theta*.5)-gap,d],m,[0,0,p])
 }
}
const hoop=(g,n,rr,a,b,num,w,d,m,Z=0,gap=.04)=>arc(g,n,0,cy,Z,rr,a,b,num,w,d,m,gap)
function shoe(g,rr,theta,w,l,d,m,n,Z=0){
 box(g,n,[rr*cos(theta),cy+rr*sin(theta),Z],[w,l,d],m,[0,0,theta])
}
function belt(g,rr,a,b,num,w,h,m,v=0,gap=.05,label='Orbital rail'){
 const segment=(b-a)/num
 for(let i=0;i<num;i++)around(g,label,a+segment*(i+.5),rr,cy+v,2*(rr+w*.44)*Math.tan(rad*segment*.5)-gap,h,w,m)
}
function band(g,rr,a,b,num,D=1){
 const row=(w,h,r0,y,m,gap=.15)=>belt(g,rr+r0,a,b,num,w*D,h*D,m,y*D,gap)
 row(4,4.25,0,0,'graphite')
 row(4.38,.87,0,1.98,'trim')
 row(4.24,.7,0,-2.02,'steel')
 row(.61,2.29,2.02*D,0,'accent')
 row(.56,1.06,2.36*D,0,'lit',.42)
 row(.3,.4,2.54*D,0,'hot',.71)
}
function clipOn(g,theta,rr,D,paint='steel'){
 const A=(n,x,y,z,w,h,d,m)=>place(g,n,theta,rr+z*D,x*D,cy+y*D,w*D,h*D,d*D,m)
 A('Belt clasp',0,0,0,4.37,5.96,6.82,paint)
 A('Prismatic cap',0,0,3.44,3.36,3.65,.7,{wall:'graphite',south:'pin'})
 A('Gasket',0,0,3.91,2.34,1.63,.31,'accent')
 A('Arc indicator',0,0,4.12,1.65,.88,.34,'hot')
 A('Contact blade',0,3.1,0,2.54,.52,3.91,'trim')
 for(const s of pair)A('End lock',s*2.02,0,.22,.72,4.92,5.88,'foot')
}
// Pixel-textured solid lobes, with a separate geodesic line network.
function sphere(g,r0,stacks,black=false){
 const step=2*r0/stacks
 for(let i=0;i<stacks;i++){
  const v=(i+.5)*step-r0
  const radius=Math.sqrt(r0*r0-v*v)
  const mat=black?(Math.abs(v)<.71*r0?'vacuum':'umbra'):'plasma'+(i%6)
  disc(g,black?'Event horizon':'Plasma latitude',cy+v,step+.047,radius,mat,0,0,black?8:6)
 }
}
function lattice(g,r0,n,rows,width){
 const spot=(i,j)=>{
  const elev=(j/rows-.5)*180
  return P((i+.5*(j%2))*360/n,r0*cos(elev),cy+r0*sin(elev))
 }
 for(let j=0;j<=rows;j++){
  for(let i=0;i<n;i++){
   const p=spot(i,j)
   if(j!==0&&j!==rows){
    rod(g,'Orbital filament',p,spot(i+1,j),width*.91,width*.91,'lit',width)
    const sz=width*(i%3===0?3.4:2.51)
    box(g,'Energy vertex',p,[sz,sz,sz],(i+j)%3?'hot':'bright',[0,45,45])
   }
   if(j<rows){
    rod(g,'Charge vector',p,spot(i,j+1),width,width,'hot',width)
    if(j>0&&j<rows-1)rod(g,'Return vector',p,spot(i+(j%2?1:-1),j+1),width*.74,width*.74,'lit',width)
   }
  }
 }
}
const nucleus=bone(five?'singularity':four?'miniature_star':'energy_matrix',floating,O)
sphere(nucleus,r,at(13,15,15,21,23),five)
if(!five){
 const network=bone(four?'stellar_flux':'flux_lattice',floating,O)
 spin(nucleus,360)
 spin(network,-360)
 pulse(network,.021)
 lattice(network,r*1.087,at(8,9,10,11),at(5,6,6,7),at(.4,.35,.31,.265))
}
if(tier===1){
 const guard=bone('quadrant_guards',floating,O)
 drive(guard,'rotations',t=>[0,9*sin(phase(t)/rad),0])
 const relay=bone('internal_dynamo',floating,O)
 spin(relay,360,2)
 hoop(relay,'Induction cage',21.52,0,360,28,2.73,4.83,'graphite')
 hoop(relay,'Live inner edge',20.07,0,360,28,.53,4.1,'lit')
 for(let j=0;j<8;j++){
  const a=j*45
  shoe(relay,21.22,a,4.12,2.11,5.04,'copper','Terminal')
  shoe(relay,20.12,a,1.17,1.51,5.42,'hot','Charge pin')
 }
 for(let k=0;k<4;k++){
  const A=90*k+45
  for(const [rr,w,z,m] of [[30.52,3.41,4.83,'graphite'],[32.07,1.24,4.61,'trim'],[29.06,1.49,5.29,'steel'],[27.94,.75,3.67,'lit']])
   hoop(guard,'Quadrant shield',rr,A-24,A+24,5,w,z,m)
  for(const s of pair){
   shoe(guard,30.26,A+s*22,5.28,2.17,5.36,'foot','End insulator')
   shoe(guard,30.63,A+s*19,4.61,1.17,5.47,'copper','Coil joint')
   shoe(guard,30.68,A+s*10,2.91,6.91,.54,'steel','Shield face',2.46*s)
   hoop(guard,'Charge window',30.36,A-14,A+14,3,.74,.55,'lit',s*2.63)
  }
 }
 const belt1=bone('split_belt',floating,O)
 drive(belt1,'rotations',t=>[5*sin(360*t),11*sin(360*t),0])
 for(const s of pair){
  const A=s*90
  band(belt1,29.8,A-67,A+67,11,1.24)
  for(const theta of [A-65,A+65,A])clipOn(belt1,theta,29.8,1.23)
  const y=cy+s*25.72
  disc(guard,'Pole cap',y,4.12,7.74,'graphite')
  disc(guard,'Polar seal',y+s*1.94,.93,7.05,'lit')
  disc(guard,'Pole armor',y+s*3.23,1.71,6.13,'steel')
  disc(guard,'Lock plate',y+s*4.58,1.03,4.71,'trim')
  disc(guard,'Pole light',y+s*5.33,.68,3.57,'hot')
  box(guard,'Focusing spine',[0,cy+s*19.6,0],[2.93,9.54,2.93],'copper')
  box(guard,'Igniter',[0,cy+s*16,0],[1.31,4.8,1.31],'hot')
 }
}
if(tier===2){
 const race=bone('coolant_race',floating,O)
 spin(race,-360,2)
 for(const [rr,w,d,m] of [[23.15,3.33,6.28,'graphite'],[21.27,.83,4.92,'lit'],[25.12,1.64,4.12,'steel'],[26.26,.69,3.44,'accent']])
  hoop(race,'Induction rail',rr,0,360,32,w,d,m)
 for(let i=0;i<12;i++){
  const a=30*i
  shoe(race,23.72,a,5.9,2.31,6.7,'foot','Reinforcing lug')
  shoe(race,22.58,a,2.04,1.53,6.93,'cyan','Charge indicator')
 }
 const shell=bone('containment_drum',floating,O)
 drive(shell,'rotations',t=>[0,14*sin(360*t),0])
 for(let i=0;i<4;i++){
  const a=i*90+45
  hoop(shell,'Outer shell',30.18,a-35,a+35,7,4.74,4.81,'graphite')
  hoop(shell,'Outer bus',28,a-33,a+33,7,.77,4.98,'lit')
  hoop(shell,'Plated shield',32.39,a-24,a+24,6,2.7,6.03,'trim')
  for(const s of pair){
   hoop(shell,'Induction trace',32.48,a-21,a+21,5,.61,.28,'lit',s*3.09)
   shoe(shell,31.39,a+s*24,4.24,2.72,6.87,'steel','Lock')
   shoe(shell,32.01,a+s*18,1.91,1.57,6.54,'warm','Break switch')
   shoe(shell,27.89,a+s*31,6.87,3.21,5.83,'steel','Anchor')
  }
 }
 for(const s of pair){
  box(shell,'Pole sleeve',[0,cy+s*26,0],[6.47,11.43,7.65],'steel')
  box(shell,'Interface',[0,cy+s*26,0],[3.58,9.34,8.44],'accent')
  box(shell,'Cathode',[0,cy+s*26,0],[2.13,8.95,9.16],'lit')
  box(shell,'Pole feed',[0,cy+s*25.42,0],[2.63,19.17,2.73],'lit')
  disc(shell,'Polar bearing',cy+s*31.18,2.1,4.7,'graphite')
  disc(shell,'Hot end',cy+s*33.03,1.84,2.66,'hot')
 }
 const ring=bone('high_density_loop',floating,O)
 drive(ring,'rotations',t=>[0,360*t,0])
 band(ring,40.93,0,360,40,.85)
 for(let i=0;i<8;i++)clipOn(ring,i*45+22.5,40.93,.87)
 belt(ring,38.6,0,360,40,.69,.57,'cyan',.83)
}
if(tier===3){
 const shell=bone('fusion_gimbal',floating,O)
 drive(shell,'rotations',t=>[0,11*sin(360*t),0])
 const iris=bone('matrix_rotor',shell,O)
 spin(iris,360,2)
 hoop(iris,'Iris',16.43,0,360,32,1.2,1.83,'accent')
 hoop(iris,'Flux capillary',15.71,0,360,32,.4,1.46,'photon')
 for(let i=0;i<8;i++){
  const a=i*45
  shoe(iris,16.17,a,2.74,1.38,2.34,'steel','Magnet')
  shoe(iris,16.39,a,.93,1.05,2.67,'hot','Magnet indicator')
 }
 // Three offset meridians meet at two static pole bearings.
 for(const [i,b] of [-51,0,62].entries()){
  const wheel=bone('meridian_'+id(i+1),shell,O,[0,b,0])
  const R0=i===1?23.38:22.58
  hoop(wheel,'Gimbal housing',R0,0,360,32,2.11,2.43,'graphite')
  hoop(wheel,'Continuous loop',R0+1,0,360,32,.51,1.15,'lit')
  for(let k=0;k<8;k++){
   const a=k*45+22.5
   hoop(wheel,'Plated section',R0+.52,a-16,a+16,3,1.83,3.47,i===1?'steel':'foot')
   hoop(wheel,'Joint line',R0+1.56,a-9,a+9,2,.37,1.16,k%3===1?'warm':'hot')
   shoe(wheel,R0,a+18,3.67,1.72,3.94,'trim','Gimbal lock')
   shoe(wheel,R0,a+18,1.61,.89,4.27,'lit','Lock indicator')
  }
 }
 const loop=bone('fusion_belt',floating,O)
 spin(loop,-360)
 band(loop,29.63,0,360,36,.85)
 for(let i=0;i<8;i++){
  const a=45*i
  clipOn(loop,a,29.63,.85,i%2?'foot':'trim')
  around(loop,'Diagonal terminal',a,25.39,cy,2.21,1.63,4.57,'steel')
 }
 for(const s of pair){
  disc(shell,'Pole crossing',cy+22.57*s,2.2,4.53,'steel')
  disc(shell,'Pole isolator',cy+s*23.81,.45,4.12,'lit')
  disc(shell,'Pole lid',cy+s*24.56,1.09,3,'graphite')
  disc(shell,'Capacitor',cy+s*25.23,.81,2.32,'hot')
 }
}
if(four){
 // Two open cradle halves leave the star visible across the equator.
 const cradle=bone('solar_cradle',floating,O)
 drive(cradle,'rotations',t=>[0,7.5*sin(360*t),0])
 for(const [i,b] of [-38,0,38].entries()){
  const plane=bone('sun_arc_'+id(i+1),cradle,O,[0,b,0])
  for(const s of pair){
   const A=s===1?0:180,X=s*(i===1?5.11:2.8)
   const rail=(n,rr,lo,hi,steps,w,d,m,z=0)=>arc(plane,n,X,cy,z,rr,A+lo,A+hi,steps,w,d,m)
   rail('Shield',26.57,-62,62,13,2.97,3.87,'graphite')
   rail('Heat channel',25.21,-61,61,13,.77,3.05,'lit')
   rail('Laminate',28.21,-60,60,13,1.56,3.46,i===1?'gold':'steel')
   for(const a of pair){
    rail('Polished jaw',27.98,a>0?33:-57,a>0?57:-33,3,2.33,4.24,'trim')
    rail('Ceramic face',26.68,-55,55,12,1.93,.61,'steel',a*1.94)
    rail('Hot filament',26.9,-52,52,12,.54,.35,'hot',a*2.27)
    for(const ang of [16,34,56]){
     const q=A+a*ang
     box(plane,'Thermal bridge',[X+26.89*cos(q),cy+26.89*sin(q),0],[4.09,1.36,4.63],'foot',[0,0,q])
    }
   }
  }
 }
 const corona=bone('corona',floating,O)
 drive(corona,'rotations',t=>[0,-360*t,0])
 for(let i=0;i<9;i++){
  const g=bone('flare_'+id(i+1),corona,O,[0,40*i,0])
  const a=20+(i*73)%150
  const u=14.33*cos(a),v=cy+14.33*sin(a)
  arc(g,'Prominence',u,v,0,4.88+i%3*.73,a-84,a+84,9,.54,.54,i%2?'helium':'lit',0)
  arc(g,'Flaring plasma',u,v,.11,4.46+i%3*.73,a-75,a+75,8,.29,.44,'hot',0)
  for(const s of pair)shoe(g,20.25+i*.1,a+11*s,.58,.5,.52,'hot','Ejecta')
  pulse(g,.04,3,i)
 }
 const halo=bone('stellar_band',floating,O)
 drive(halo,'rotations',t=>[0,6*sin(360*t),0])
 for(const s of pair){
  const A=s*90
  band(halo,35.21,A-63,A+63,13,.85)
  for(const d of [-61,-27,0,27,61])clipOn(halo,A+d,35.21,.94,'gold')
 }
 for(const s of pair){
  for(const [j,w] of [3.47,2.5,1.66,.85,.4].entries()){
   const y=cy+s*(16.39+j*2.22)
   box(cradle,'Polar plume',[0,y,0],[w,2.32,w],'laser')
  }
 }
}
if(five){
 // The event horizon is unlit. The surrounding light is true geometry, with
 // a rotating, graduated accretion disk and an independently nutating halo.
 const field=bone('photon_shell',floating,O)
 drive(field,'rotations',t=>[0,5*sin(360*t),0])
 {
  const hoop5=bone('photon_lens',field,O)
  hoop(hoop5,'Outer light',11.4,0,360,36,.43,.59,'lit',0,0)
  hoop(hoop5,'Light trap',10.49,0,360,36,.78,1.08,'magenta',0,0)
  hoop(hoop5,'Photon sphere',10.9,0,360,36,.43,.81,'light',0,0)
 }
 const disk=bone('accretion_disk',floating,O)
 spin(disk,360)
 // Thin nested annuli leave the dark horizon at the center of the disk.
 for(const [j,[rr,w,m,h]] of [
  [10.34,1.48,'light',1.42],[11.72,1.5,'hot',1.05],[13.68,2.62,'dawn',.8],
  [15.85,1.98,'photon',.6],[17.37,1.41,'photon',.52],[18.9,1.76,'magenta',.46],
  [21.68,4.05,{wall:'magenta',up:'disk',down:'disk'},.39],[26.7,6.26,{wall:'dusk',up:'disk',down:'disk'},.34],
  [30.22,.65,'violet',.23],[31.43,.41,'magenta',.19],[34.35,.39,'dawn',.18]].entries()){
  orbit(disk,'Accretion band '+id(j+1),cy,rr,w,h,m,40,0,j*2.1)
 }
 for(let i=0;i<16;i++){
  const R0=14.12+i*1.41
  belt(disk,R0,i*97,i*97+28+i*1.57,6,.34,.29,i%3?'hot':'light',.49-(R0-14)*.014,.01,'Stream')
 }
 const cage=bone('lensing_frame',floating,O)
 drive(cage,'rotations',t=>[0,8*sin(360*t),0])
 for(const [i,b] of [-37,0,37].entries()){
  const plane=bone('frame_'+id(i+1),cage,O,[0,b,0])
  for(const a of [90,270]){
   hoop(plane,'Inner orbital rail',19.3,a-72,a+72,16,1.11,1.09,'graphite')
   hoop(plane,'Light guide',18.73,a-72,a+72,16,.45,1.17,'lit')
   for(const s of pair){
    const A=a+54*s
    hoop(plane,'Stabilizer shoe',19.29,A-14,A+14,3,2.02,2.62,'steel')
    hoop(plane,'Hot runner',20.41,A-12,A+12,3,.32,1.32,i===1?'warm':'lit')
   }
  }
 }
 const rim=bone('outer_orbit',floating,O)
 spin(rim,-360)
 belt(rim,45.81,0,360,48,1.26,1.11,'foot')
 belt(rim,46.59,0,360,48,.48,.56,'lit')
 belt(rim,44.85,0,360,48,.36,.82,'magenta')
 belt(rim,40.72,0,360,48,.39,.27,'violet')
 for(let k=0;k<12;k++)clipOn(rim,k*30+15,45.84,.57)
 for(const side of pair){
  const n=side>0?'zenith':'nadir'
  const g=bone(n+'_ring',floating,[0,cy+side*16.2,0])
  spin(g,360*side)
  const y=cy+side*16.2
  orbit(g,'Field thread',y,29.57,.55,.5,'lit',40,0)
  orbit(g,'Violet rim',y,29.22,.44,.43,'magenta',40,0)
  for(let i=0;i<6;i++){
   const a=60*i
   around(g,'Relay',a,29.39,y,3.38,1.29,1.83,'steel')
   around(g,'Lens',a,30.39,y,1.79,.87,.42,'hot')
  }
  box(cage,'Polar field',[0,cy+side*16.51,0],[1.14,13.51,1.14],'laser')
  disc(cage,'Field stop',cy+side*19.25,1.49,2.49,'graphite')
  disc(cage,'Flux gate',cy+side*20.19,.56,2.09,'hot')
 }
}
const frames=Array.from({length:121},(_,tick)=>{
 const f={tick,y:0,rotations:{},positions:{},scales:{}}
 for(const {g,kind,sample} of drivers)f[kind][g]=sample(tick/120).map(R)
 return f
})
const anim={loop:true,animation_length:6,bones:{}}
for(const kind of ['rotations','positions','scales'])for(const name in frames[0][kind]){
 const track=anim.bones[name]??={}
 track[kind.slice(0,-1)]=Object.fromEntries(frames.map((f,i)=>[(i/20).toFixed(2),f[kind][name].map((x,j)=>(kind==='rotations'&&j<2||kind==='positions'&&j===0)?-x:x)]))
}
atlas(cubes,tier)
const phys=v=>v.map(x=>R(x*factor))
for(const b of bones)b.origin=phys(b.origin)
for(const q of cubes)for(const field of ['from','to','origin'])q[field]=phys(q[field])
for(const l of lasers)for(const field of ['from','to'])l[field]=phys(l[field])
writeFileSync('build/design.json',JSON.stringify({tier,title,width:size,size,height,output,parts,lasers,bones,cubes,frames}))
writeFileSync('build/motion.json',JSON.stringify({format_version:'1.8.0',animations:{['animation.quantum_core_t'+tier+'.cycle']:anim}}))
console.log(title,size,height,cubes.length,'boxes,',bones.length,'groups,',lasers.length,'beams')
