// Dyson Array Series • editable subassemblies in an X/Z ground plane, -Z front.
// Use 100 construction divisions across a deck, then convert to model units.
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {atlas} from './texture.mjs'
const tier=5
if(tier!==5)throw Error('Pass tier 5')
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
for(const x of ['assets','build'])mkdirSync(x,{recursive:true})
const title='Dyson Mk V · Singularity Dish'
const size=25*16, height=15*16, factor=size/100
const parts=30, output=262144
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
const root=bone('root'),base=bone('foundation',root),mounts=bone('anchor_frames',root),core=bone('collector',root)
const B=3.65
const frontPanel=m=>({wall:'steel',north:m,south:m})
function pad(){
 // Three rectangular deck sections and four diagonal corner blocks make a chamfered plinth.
 const bevel=28.65,inner=50-bevel
 const top={wall:'foot',up:'deck',down:'graphite'}
 box(base,'Foundation spine',zero.map((_,i)=>i===1?B/2:0),[100-2*bevel,B,99.24],top)
 for(const s of pair){
  box(base,'Foundation apron',[s*(49.81-bevel/2),B/2,0],[bevel-.38,B,2*inner],top)
 }
 for(const s of pair)for(const t of pair){
  box(base,'Diagonal filler',[inner*s,B/2,inner*t],[bevel*Math.SQRT2,B-.05,bevel*Math.SQRT2],top,[0,s*t*45,0])
 }
 // A tiled working surface, cable raceways and paired edge lights.
 const m=2*inner,n=4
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
  along('Corner strip',diag,d-.01,0,B*.52,bevel*.98,.85,.28,'lit')
  const count=5
  for(let i=0;i<count;i++){
   const offset=m*(i+.5)/count-inner
   const color=i%2===0?'warm':'lit'
   along('Guide stripe',a,48.3,offset,B+.49,(i%2===0?.33:.53)*m/count,.17,1.45,color)
   along('Recessed marker',a,49.946,offset,B*.55,2.9,.55,.108,i%2?'lit':'warm')
  }
  for(const sign of pair){
   along('Splice plate',diag,d-1.95,sign*bevel*.39,B+.28,2,.81,2.17,'foot')
   along('Landing light',diag,d-1.97,sign*bevel*.39,B+.77,.83,.24,1.33,'warm')
  }
 }
}
pad()

const id=n=>String(n).padStart(2,'0')
const lasers=[],folds=[]
const yawName='sun_azimuth'
const receiver='ring_carriage'
const getBone=n=>bones.find(b=>b.name===n)
const smooth=x=>.5-.5*cos(180*Math.min(1,Math.max(0,x)))
const legsY=B+3.68,riserY=B+9.55
const pivot=40.5
const sky=bone(yawName,root,[0,pivot,0])
const fixed=bone('deck_fittings',root)
getBone(mounts).origin=[0,legsY,0]
getBone(core).origin=[0,riserY,0]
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
function annulus(g,label,radius,y,thick,height,m,count=40,gap=0,phase=0){
 for(let i=0;i<count;i++){
  const a=i*360/count+phase
  around(g,label,a,radius,y,2*(radius+thick*.5)*Math.tan(Math.PI/count)-gap,height,thick,m)
 }
}
// The three radial rows rise outwards. The moving assembly has no solid mast.
const rings = [
 // name, count, inner edge, outer edge, inclination, receiver plane, half width, angular break, accent, print
 ['inner',   6,12.55,20.25, 7.25,36.65,1.94,15.4,'cyan','pv_2_3'],
 ['middle', 10,24.55,33.45,14.75,39.00,1.59, 9.0,'violet','pv_2_4'],
 ['outer',  14,37.90,48.55,21.50,42.27,1.83, 6.6,'lit','pv_2_5']
]
function buildOrbit(){
 const O=[0,pivot,0],aim=bone(receiver,sky,O,[-12,0,0])
 drive(aim,'rotations',t=>[6*(1-cos(t*360)),0,0])
 stack(fixed,'Field inverter',[[B+.89,1.78,11.9,'graphite'],[B+1.98,.68,11.7,'trim'],[B+3.25,1.77,10.8,'steel'],
 [B+4.64,1.18,9.6,'foot'],[B+5.51,.68,9.08,'lit'],[B+6.53,1.55,8.88,'graphite'],[B+7.5,.41,8.51,'trim'],
 [B+7.94,.61,7.6,'magenta'],[B+8.88,1.43,6.86,'steel'],[B+9.54,.57,5.91,'hot']])
 for(let i=0;i<8;i++){
  const a=45*i
  around(fixed,'Heat exchanger',a,10.49,7.55,5.55,4.66,3.08,frontPanel(i%2?'vent':'display'))
  around(fixed,'Plated deflector',a,10.38,10.15,5.61,.88,3.36,'alloy')
  around(fixed,'Indicator',a,11.89,9.27,2.29,.44,.47,'photon')
  around(fixed,'Power tab',a,7.33,11.58,2.65,2.05,1.55,'foot')
 }
 // Recessed runs link each station pair across the octagonal deck.
 for(let i=0;i<4;i++){
  const A=90*i
  for(const sign of pair){
   const n='feed_'+i+'_'+(sign<0?'left':'right')
   const g=bone(n,fixed,[0,B,0],[0,A,0])
   const inset=(label,r,x,y,w,h,d,m)=>box(g,label,[x*sign,B+y,r],[w,h,d],m)
   const trace=(x1,z1,x2,z2)=> {
    for(const [h,w,d,m] of [[.14,1.82,.17,'graphite'],[.255,.51,.086,'violet']]){
     rod(g,'Inlaid trace',[sign*x1,B+h,z1],[sign*x2,B+h,z2],w,d,m,.16)
    }
   }
   trace(21.25,21.25,9.94,32.56)
   trace(9.94,32.56,2.01,32.56)
   inset('Service hatch',39.58,12.15,.246,6.82,.44,8.44,{wall:'steel',up:'hatch'})
   inset('Heat sink',39.53,12.15,.54,5.61,.22,6.37,{wall:'trim',up:'vent'})
   inset('Service light',43.25,12.15,.56,2.37,.2,.45,'violet')
   inset('Retainer',32.6,6,.42,1.15,.54,2.63,'rail')
   if(i!==2){
    inset('Junction box',32.56,1.22,.44,2.44,.81,3.7,'graphite')
    inset('Diagnostic',32.56,.84,.89,.67,.26,1.97,'lit')
   }
  }
 }
 // Light alone crosses the gap. The two aperture stops ride on the beam.
 const L=pivot-riserY
 box(core,'Axial confinement',[0,pivot-L/2,0],[1.53,L+.3,1.53],'laser')
 for(let i=0;i<4;i++){
  const a=45+i*90
  around(core,'Guide light',a,1.92,pivot-L/2,.19,L+.14,.19,'magenta')
 }
 for(const f of [.095,.91])annulus(core,'Axial focus',2.53,riserY+f*L,.33,.29,'hot',12,.045)
 stack(sky,'Pole coupler',[[pivot+.15,1.17,3.56,'steel'],[pivot+.98,.54,4.27,'lit'],[pivot+1.62,.82,4.81,'graphite'],[pivot+2.2,.34,4.52,'hot']])
 blackHole(pivot+10.24)
 for(const [index,[kind,N,R1,R2,angle,bandY,half,slot,light,skin]] of rings.entries()){
  const step=360/N,radius=(R1+R2)*.5,rotor=bone(kind+'_rotor',aim,O)
  turn(rotor,index===1?-360:360)
  const hinge=R2-.58,Y=bandY+(index===2?2.68:2.30)+(hinge-radius)*Math.tan(angle*rad)
  // Narrow continuous optical tracks, exposed only in the cutouts.
  const count=N*4
  annulus(rotor,'Receiver band',radius,bandY+.29,half*2,.84,{wall:'graphite',down:light},count)
  annulus(rotor,'Fluorescent track',radius+half+.025,bandY+.28,.21,.35,light,count,.06)
  annulus(rotor,'Induction tracer',radius-half-.02,bandY+.3,.17,.24,light,count,.1)
  for(let i=0;i<N;i++){
   const a=step*(i+.5)+(index===1?step*.18:0)
   const tag=kind+'_'+id(i+1)
   const frame=bone('frame_'+tag,rotor,O,[0,a,0])
   const panel=bone('panel_'+tag,frame,[0,Y,hinge],[-angle,0,0])
   folds.push([panel,0,angle+49-index*2,index])
   // Each swing arm attaches to the band and terminates in a fork below its leaf.
   box(frame,'Receiver shoe',[0,bandY+1.03,radius],[4.21,.91,2.52],'steel')
   for(const side of pair){
    const x=side*1.56
    rod(frame,'Cantilever',[x,bandY+1.01,radius-.44],[x,Y-.97,hinge],.93,.83,'graphite',.37)
    box(frame,'Fork cheek',[x,Y-.87,hinge],[1.14,1.75,1.64],{wall:'trim',east:'pin',west:'pin'})
   }
   box(panel,'Hinge axle',[0,Y-.11,hinge],[4.64,1.21,1.35],'graphite')
   // The same drawing spans a stepped arc, with one continuous print across its rows.
   const facets=3,delta=(step-slot)/facets,halfArc=delta/2, tan=Math.tan(halfArc*rad)
   for(let j=0;j<facets;j++){
    const b=delta*(j-1)
    const arc=(name,rr,dy,h,d,m,gap=0)=>box(panel,name,[rr*sin(b),Y+dy,rr*cos(b)],[2*rr*tan-gap,h,d],m,[0,b,0])
    const steps=3+index,radial=(R2-R1-1.26)/steps
    for(let k=0;k<steps;k++){
     const rr=R1+.63+(k+.5)*radial
     const q=arc('Curved solar glass '+id(j+1)+'-'+id(k+1),rr,.25+.004*j+.003*k,1.24,radial+.015,{wall:'laminate',up:skin,down:'hatch'},.065)
     q.window=[0,k/steps,1,(k+1)/steps]
    }
    for(const [rr,w] of [[R1+.3,.82],[R2-.3,.87]]){
     arc('Arc bezel',rr,.03,1.75,w,'steel',.012)
     arc('Luminous lip',rr,.984,.17,.38,light,.23)
     arc('Inset on fascia',rr+(rr>radius?.44:-.42),.07,.44,.12,light,.85)
    }
    if(j>0)around(panel,'Silver bus',b-halfArc,radius,Y+.23,.35,1.36,(R2-R1-1.19)/cos(halfArc),'rail')
   }
   for(const side of pair){
    const b=side*(step-slot)/2
    const bar=(n,x,h,w,t,L,m)=>box(panel,n,[radius*sin(b)-side*x*cos(b),Y+h,radius*cos(b)+side*x*sin(b)],[w,t,L],m,[0,b,0])
    bar('Insulated side rail',.04,.07,.61,1.77,(R2-R1)*1.01,'graphite')
    bar('Brushed cap',.04,.97,.46,.13,R2-R1-.37,'alloy')
    for(const sign of pair){
     const r=radius+sign*(R2-R1-.92)*.5
     box(panel,'Corner cleat',[r*sin(b),Y+.08,r*cos(b)],[.89,2.03,1.19],{wall:'trim',up:'pin'},[0,b,0])
    }
   }
   const pilot=i===0,colour=pilot?'warm':light
   box(panel,'Edge clamp',[0,Y+.21,hinge],[2.69,1.96,1.75],{wall:pilot?'gold':'graphite',up:'hatch'})
   box(panel,'Timing marker',[0,Y+1.26,hinge],[1.97,.22,.92],colour)
   box(panel,'Trailing diode',[0,Y+.08,hinge+.9],[1.63,.69,.2],colour)
  }
  // Four radial stations, each one carries an emitter for each moving row.
  for(let i=0;i<4;i++){
   const a=45+i*90,r=radius*.989
   const from=P(a,r,[10.7,12.05,14.7][index]),to=[from[0],bandY,from[2]],tag=id(lasers.length+1)
   transmitter(tag,a,r,from[1],index,light)
   const beam=bone('beam_'+tag,root,from),length=bandY-from[1],width=[.72,.84,.98][index]
   const shaft=(n,d,h,f,m)=>box(beam,n,[from[0],from[1]+f*length,from[2]],[d,h,d],m)
   shaft('Laser '+tag,width,length,.5,['laser_blue','laser_iris','laser'][index])
   for(const f of [.048,.945]){
    shaft('Optical collar',width*2.18,.39,f,light)
    shaft('Focus point',width*1.64,.29,f<.5?f+.016:f-.016,index?'hot':'cyan')
   }
   lasers.push({bone:beam,from,to,rotor,radius,bandY,bandHalfWidth:half})
  }
 }
}
function transmitter(tag,a,r,y,index,color){
 const s=[.79,.92,1.1][index]
 const g=bone('projector_'+tag,mounts,[0,B,0],[0,a,0])
 const at=(n,x,v,w,h,z,d,c)=>box(g,n,[x,v,z],[w,h,d],c)
 if(index===2){
  at('Radial keel',0,B+.71,6.14,1.35,(r+10)/2,r-10,'foot')
  for(const k of pair){
   at('Paired conduits',k*2.57,B+1.32,.82,.65,(r+10)/2,r-10,'trim')
   at('Power inlay',k*2.57,B+1.69,.52,.16,(r+10)/2,r-10,'lit')
   rod(g,'Landing fin',[k*4.45,B+.62,r+6.25],[k*3.73,y-3.86,r],1.65,1.61,'steel',.55)
   rod(g,'Lit buttress',[k*4.45,B+1.69,r+6.25],[k*3.73,y-2.76,r],.52,.25,'lit',.17)
   at('Anchor pad',k*4.45,B+.66,3.2,1.49,r+6.28,3.86,'graphite')
  }
  at('Energized line',0,B+1.46,.87,.26,(r+10)/2,r-10,'magenta')
 }
 at('Landing',0,B+.85,s*9.65,1.76,r,s*9.26,'graphite')
 at('Landing trim',0,B+1.82,s*8.76,.51,r,s*8.43,'trim')
 at('Induction strip',0,B+2.25,s*7.6,.43,r,s*7.5,color)
 const h=y-1.99-(B+2.4),cy=B+2.4+h/2
 at('Injector',0,cy,s*6.66,h,r,s*6.57,frontPanel(index===2?'crest':'display'))
 at('Upper lock',0,y-2.13,s*6.5,1.37,r,s*6.46,'graphite')
 at('Lens seat',0,y-1.33,s*5.37,.67,r,s*5.4,color)
 at('Collimator',0,y-.79,s*4.13,.69,r,s*4.11,'steel')
 at('Emitter lens '+tag,0,y-.25,s*2.81,.76,r,s*2.81,index?'hot':'cyan')
 for(const k of pair){
  at('Side rail',k*3.36*s,cy,s*1.39,h+.93,r,s*5.57,{wall:'steel',east:'vent',west:'vent'})
  at('High tension',k*3.36*s,y-1.76,s*1.29,.39,r,s*3.17,color)
  at('Line indicator',k*2.44*s,cy,s*.42,h*.75,r+3.38*s,.46,color)
 }
}

buildOrbit()
outputTerminal()
function blackHole(y){
 const center=[0,y,0]
 const well=bone('singularity',root,center)
 sphere(well,y,8.23,25,true)
 // Bend light around the event horizon, leaving the silhouette black.
 for(let j=0;j<40;j++){
  const theta=j*9
  for(const [r,w,m] of [[8.58,.61,'light'],[9.01,.4,'magenta']]){
   const f=a=>[r*cos(a),y+r*sin(a)*cos(13),r*sin(a)*sin(13)]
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
 for(const [n,axis,deg,early] of folds){
  const k=1-smooth((tick-(8+early*5))/24)
  const rot=[0,0,0];rot[axis]=R(deg*k)
  f.rotations[n]=rot
 }
 const dy=(20.75-pivot)*(1-smooth(tick/36))
 f.scales[core]=[1,R(1+dy/(pivot-riserY)),1]
 f.positions={[yawName]:[0,R(dy*factor),0],singularity:[0,R(dy*factor),0]}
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
 for(const name of ['inner_rotor','middle_rotor','outer_rotor','accretion_disk']){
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
 return f
})
// Intersect vertical light rays with the moving receiver plane in every clip.
// The sliding optical contact is independent of the phase of any rotor.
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
