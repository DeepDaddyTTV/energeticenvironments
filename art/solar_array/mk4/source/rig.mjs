// Solar Array Series • editable subassemblies in an X/Z ground plane, -Z front.
// Use 100 construction divisions across a deck, then convert to model units.
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {atlas} from './texture.mjs'
const tier=4
if(![1,2,3,4,5].includes(tier))throw Error('Pass a tier from 1 to 5')
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
for(const x of ['assets','build'])mkdirSync(x,{recursive:true})
const title=['','Reinforced Solar Array','Advanced Solar Array','Hybrid Array Matrix','Stellar Focus Array','Gravitational Array'][tier]
const size=[0,5,7,15,19,25][tier]*16, height=[0,3,5,9,12,15][tier]*16, factor=size/100,H=height/factor
const parts=[0,4,2,4,2,6][tier], output=[0,1024,4096,16384,65536,262144][tier]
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
const two=tier===2,four=tier===4,five=tier===5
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
// Drive housing and hinged paired silicon modules of the first two tiers.
function rectangular(){
 const pitch=two?28:22, span=two?45.5:41,half=two?44.85:34, gap=two?5.18:3.5
 const y=H-(half+.035)*sin(pitch)-4.52*cos(pitch)
 const link=two?y-9:y-6.45
 const yoke=bone('azimuth_table',root,[0,link,0])
 if(two)swivel(yoke,5.7)
 const head=bone('panel_carriage',yoke,[0,y,0],[-pitch,0,0])
 track(head,two?14:11)
 const g=bone('tracking_column',core)
 stack(g,'Plinth',[[B+1.22,2.44,15.2,'graphite'],[B+3.42,2.04,14.6,'steel'],[B+5.42,2.1,13.7,'graphite'],[B+7.42,2.45,12,'trim'],[B+9.2,1.7,10.9,'steel']])
 for(let i=0;i<8;i++){
  const t=i*45
  around(g,'Power socket',t,13.25,B+5.35,6.8,6.4,4,'foot')
  around(g,'Power recess',t,15.47,B+5.4,4.5,4.4,1.1,i%2?'vent':'graphite')
  if(!(i%2))around(g,'Socket status',t,16.12,B+5.35,2.2,2.4,.44,'lit')
 }
 box(g,'Interface bezel',[0,B+6,-16.4],[10.2,8.8,3.2],frontPanel('display'))
 box(g,'Output face',[0,B+5.6,-18.25],[6.9,6.5,.92],frontPanel('crest'))
 const y1=B+10,cy=(y1+link)/2
 disc(g,'Buffer sleeve',cy,link-y1,7.8,'graphite')
 for(let i=0;i<8;i++){
  const t=i*45+22.5
  around(g,'Cooling channel',t,7.94,cy,3.8,link-y1-.4,2.7,'steel')
  around(g,'Ceramic trace',t,9.37,cy,1.35,link-y1-2,.54,two?'lit':'copper')
 }
 for(const m of [y1+.64,link-1]){
   disc(g,'Collector cover',m,2.7,10.1,'foot')
   disc(g,'Metal lip',m+.95,.85,10.44,'trim')
 }
 if(two){
  const buf=bone('energy_buffer',g,[0,cy,0])
  stack(buf,'Converter',[[cy,5.3,10.1,'graphite'],[cy-.55,1.72,10.49,'lit'],[cy+1.95,1.2,10.8,'trim']])
  for(let i=0;i<4;i++)around(buf,'Transformer clamp',90*i,10.1,cy,3,5.8,2,frontPanel('pin'))
 }
 for(const s of pair){
  const x=s*(two?32:28.5)
  const fixed=bone('lift_column_'+(s>0?'east':'west'),mounts,[x,B,0])
  foot(fixed,x,0,two?14:16,16)
  const a=B+4,b=link-17.1
  box(fixed,'Duct',[x*.68,B+1.72,0],[Math.abs(x*.72),3.5,6.2],'graphite')
  box(fixed,'Cable guard',[x*.68,B+3.45,0],[Math.abs(x*.4),1.25,4.2],'vent')
  disc(fixed,'Actuator',.5*(a+b),b-a,3.6,'graphite',x,0)
  for(const f of pair){
   box(fixed,'Insulator',[x,.5*(a+b),f*3.62],[2.55,b-a-2,.85],'accent')
   box(fixed,'Live conduit',[x,.5*(a+b),f*3.99],[1.52,b-a-3,.82],'lit')
   box(fixed,'Polished guide',[x+f*3.26,.5*(a+b),0],[1.52,b-a-1,3],'chrome')
  }
  for(const h of [a+1.2,b-1.1]){
   disc(fixed,'End gland',h,3.65,4.9,'steel',x,0)
   disc(fixed,'Bushing',h+.48,.65,5.1,'trim',x,0)
  }
  box(fixed,'Slew pad',[x,link-17,0],[10.6,2.8,two?14:10],'foot')
  box(fixed,'Glide surface',[x,link-15.66,0],[9,.7,two?13:8],two?'chrome':'copper')
 }
 box(core,'Crosshead',[0,link-14.21,0],[two?72:66,2.24,8.4],'steel')
 for(const s of pair){
  box(core,'Light rail',[0,link-14.18,4.23*s],[two?61:56,.68,.31],'lit')
  rod(core,'Return brace',[s*(two?32:28.5),link-14.05,0],[s*7.35,link-7.53,0],4.21,3.3,'graphite',.66)
  rod(core,'Jacket',[s*(two?32:28.5),link-13.22,0],[s*8.05,link-6.61,0],2.84,2.64,'trim',.51)
 }
 box(yoke,'Load beam',[0,link+2.28,0],[span*1.79,2.6,6.3],'graphite')
 for(const s of pair)box(yoke,'Torque strip',[0,link+2.15,s*3.2],[span*1.65,.9,.65],two?'lit':'trim')
 disc(yoke,'Center swivel',link+.85,3.5,8.5,'steel')
 if(two)disc(yoke,'Azimuth gauge',link+.62,1.1,8.96,'lit')
 for(const i of [-1,0,1]){
  const x=i*(two?32:28.5)
  box(yoke,'Bearing pedestal',[x,(link+y)*.5+.8,0],[i?5.2:9,y-link-1.1,6.4],'steel')
  box(yoke,'Flange',[x,y,0],[i?5.35:9.7,i&&two?3.8:5.5,i&&two?3.8:5.5],'graphite',[45,0,0])
  if(i)box(yoke,'Bearing hub',[x+i*3.1,y,0],[1.25,two?4.04:5.3,two?4.04:5.3],{wall:'trim',east:'pin',west:'pin'})
 }
 box(head,'Axle',[0,y,0],[span*1.96,4.6,4.6],'chrome')
 box(head,'Collector bridge',[0,y+.39,0],[span*1.82,5.1,5.35],'steel')
 box(head,'Drive box',[0,y-.22,0],[gap*2+1,6.45,10.4],'foot')
 box(head,'Controller screen',[0,y+.32,-5.57],[gap*1.8,4.5,1.27],frontPanel('display'))
 box(head,'Top cover',[0,y+3.12,0],[gap*1.41,1.3,8.5],{wall:'steel',up:'vent'})
 // A pair of removable DC isolators with shielded trunking. The center block is the inverter.
 for(const s of pair){
  const anchor=[s*(two?32:28.5),B+1.88,-6.5],w=two?9.4:8.7,dist=two?24:19
  const h=two?8.4:6.6,x=two?30:26.6
  rod(mounts,'Cable chase',anchor,[x*s,B+1.88,-dist],4.45,2.65,'graphite')
  rod(mounts,'Conductor',anchor.map((v,i)=>i===1?v+1.28:v),[x*s,B+3.19,-dist],1.77,.71,two?'lit':'copper')
  box(mounts,'Disconnect footing',[x*s,B+.89,-dist],[w+2,1.72,w+2],'graphite')
  box(mounts,'Isolator',[x*s,B+h/2+1,-dist],[w,h,w],'steel')
  box(mounts,'Isolator panel',[x*s,B+1+h/2,-dist-w/2-.32],[w*.74,h*.82,1.34],frontPanel('hatch'))
  box(mounts,'Fuse lamp',[x*s,B+h*.58,-dist-w/2-.94],[1.7,2.1,.64],'warm')
  box(mounts,'Ceramic guard',[x*s,B+1+h,-dist],[w*.85,1.75,w*.92],{wall:'trim',up:'vent'})
  if(two){
    rod(mounts,'Crossfeed',[s*23,B+2,-dist],[s*12,B+2,-dist+12],3.5,3.5,'steel')
    box(mounts,'Lower housing',[s*10.8,B+4.15,-12.5],[5.55,8.5,9.5],'trim')
    box(mounts,'Cell status',[s*10.8,B+4.15,-17.7],[3.35,5.5,1.67],'graphite')
    box(mounts,'Live cell',[s*10.8,B+4.15,-18.63],[1.44,4.5,.83],'lit')
    box(head,'Cable runner',[s*3.7,y+1,half*.44],[3,2,half*.8],'foot')
    box(head,'Angular drive',[s*3.7,y+2.4,half*.28],[2.7,2.12,7.25],{wall:'graphite',up:'pin'})
  }
 }
 const one=(g,x0,x1,z0,z1,id,side)=>{
   const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2
   const deck=(n,v,a,b,c,m,u=0,t=0)=>box(g,n+' '+id,[x+u,y+v,z+t],[a,b,c],m)
   deck('Carbon laminate',1.02,w,3,d,{wall:'graphite',down:'vent'})
   deck('Aluminum frame',2.38,w-.16,.83,d-.12,'rail')
   deck('Insulating edge',2.93,w-1.35,.33,d-1.38,'glass')
   deck('Photovoltaic glass',3.44,w-(two?2.67:2.24),.92,d-(two?2.73:2.27),{wall:'laminate',up:two?'pv_2_4':'pv_6_5'})
   for(const f of pair){
     deck('Guide rail',3.4,two?1.31:1.14,1.16,d-.6,'ceramic',f*(w*.5-(two?.71:.66)))
     deck('End plate',3.43,w-.42,1.24,two?1.33:1.12,'ceramic',0,f*(d*.5-(two?.73:.65)))
     deck('Bus bar',.52,w*.62,.87,.74,'trim',0,f*d*.5)
     deck('Panel runner',-.79,1.9,1.05,d*.91,'steel',f*w*.28)
     for(const e of pair){
       const dx=f*(w*.5-1.5),dz=e*(d*.5-1.52)
       deck('Edge shoe',2.4,3.07,4.24,3.11,'steel',dx,dz)
       deck('Retention stud',4.5,1.7,.4,1.65,e===side?'warm':'ceramic',dx,dz)
     }
   }
   if(!two)deck('Silver bus',3.89,1.02,.64,d-1.1,'ceramic')
 }
 for(const s of pair){
  const g=bone(s>0?'right_table':'left_table',head,[s*22,y,0])
  const x=s*(span+gap)/2
  if(two){
   // One uninterrupted glass sheet on each side. The 2 × 4 layout is printed in the atlas.
   one(g,x-(span-gap)/2,x+(span-gap)/2,-half,half,s>0?'right':'left',-1)
   for(const e of pair){
    const railX=x+e*((span-gap)/2-.72)
    box(g,'Edge channel',[railX,y+.83,0],[1.61,2.44,half*1.81],'steel')
    box(g,'Collector trace',[railX+e*.801,y+.93,0],[.22,.58,half*1.74],'lit')
    for(const station of [-1,0,1]){
     const z=station*half*.5
     box(g,'Rim lock',[railX,y+1.75,z],[1.87,4.88,station===0?4.04:2.8],{wall:'steel',up:'pin'})
     box(g,'Lock indicator',[railX+e*.94,y+1.03,z],[.25,.75,1.46],'lit')
    }
    const end=e*(half-.75)
    box(g,'Output rail',[x,y-.05,end],[27,2,1.83],'foot')
    box(g,'Rail tracer',[x,y+.05,end+e*.97],[15.98,.59,.22],'lit')
    box(g,'Backplate stiffener',[x,y-1.32,e*half*.52],[span-gap-2.1,2.1,2.68],{wall:'steel',down:'vent'})
    for(const side of pair){
     rod(g,'Reinforcing web',[x,y-1.09,e*half*.51],[x+side*13.6,y-1.09,e*half*.88],1.67,1.7,'trim',.45)
    }
   }
  }else for(const e of pair){
   const z0=e<0?-half:1.15,z1=e<0?-1.15:half
   one(g,x-(span-gap)/2,x+(span-gap)/2,z0,z1,e,e)
  }
  box(g,'Subframe',[s*(gap+span)*.5,y-.1,0],[two?5.5:4.25,2.75,half*1.95],'graphite')
  box(g,'Inboard beam',[s*(gap+.65),y-.44,0],[2.6,2.16,half*1.86],'trim')
  for(const z of [-half*.73,half*.73])box(g,'Junction box',[s*(gap+span)*.5,y-1.77,z],[7.5,2.8,5],frontPanel('hatch'))
 }
}
const pivotHeight=34.75
const collectorHead=four?bone('sun_azimuth',root,[0,pivotHeight,0]):null
const hingeForTower=four?bone('drive_ring',collectorHead,[0,pivotHeight,0]):null
if(tier<=2)rectangular()
else if(four){installTower(pivotHeight);splitCollector(pivotHeight)}
else radialDeck()
// One yaw table rotates all the optics and journals together above the fixed supports.
// Mounts stay planted. The two T4 banks have separate, coaxial pitch bearings.
const yawName=tier<=2?'azimuth_table':'sun_azimuth'
const receivers=four?['bank_left','bank_right']:[five?'petal_carriage':'panel_carriage']
const getBone=n=>bones.find(b=>b.name===n)
const pivot=getBone(receivers[0]).origin[1]
if(!getBone(yawName))bone(yawName,root,[0,pivot,0])
const head0=getBone(yawName)
getBone(base).origin=[0,0,0]
for(const n of [mounts,core])getBone(n).origin=[0,B,0]
if(tier>=3){
 // Keep vertical elements plumb above the joint. Pitch only acts on the collector glass.
 for(const n of [...receivers,'drive_ring','warped_light','solar_focus'])if(getBone(n))getBone(n).parent=yawName
 const turret=bone('optical_turret',yawName,[0,pivot,0])
 for(const c of cubes){
  if(c.bone===core&&((four&&c.name.startsWith('Power transfer')&&c.from[1]>pivot-2.8)||c.name.match(/^(Focusing turret|Radiant fin|White filament|Ceramic stave|Tensioner|Cap lug|Collimator|Sensor)/)||c.name.startsWith('Field hub')&&c.from[1]>pivot))c.bone=turret
 }
}
const rootNames=[mounts,core,yawName]
const smooth=x=>.5-.5*cos(180*Math.min(1,Math.max(0,x)))
const s3=x=>[x,x,x].map(R)
const folds=[]
// Mechanical hinge axes. All solar surfaces remain rigid throughout folding.
if(tier<=2){
 const gap=two?5.18:3.5
 for(const side of pair){
  const n=side>0?'right_table':'left_table'
  getBone(n).origin=[side*gap,pivot+4.72,0]
  folds.push([n,2,side*(two?67:58),0])
  for(const z of [-1,1]){
   const Z=z*(two?31:22)
   box('panel_carriage','Inboard journal',[side*gap,pivot+2.18,Z],[2.14,4.64,3.87],'graphite')
   box('panel_carriage','Fold shaft',[side*gap,pivot+4.62,Z],[1.94,1.94,5.23],{wall:'trim',north:'pin',south:'pin'},[0,0,45])
   box(n,'Leaf tang',[side*(gap+.97),pivot+4.1,Z],[2.16,1.43,2.82],{wall:'steel',up:'pin'})
  }
 }
}else if(four){
 for(const side of pair){
  const suffix=side===1?'left':'right',main='bank_'+suffix
  const fold=bone('fold_'+suffix,main,[side*10.45,pivot+2.56,0])
  for(const c of cubes)if(c.bone===main&&!['Rotor hub','Axle bezel','Power junction'].includes(c.name))c.bone=fold
  for(const e of pair){
   box(main,'Pitch bearing',[side*10.45,pivot+.7,e*3.15],[2.7,3.98,2.14],'steel')
   box(main,'Journal',[side*10.45,pivot+2.56,e*3.22],[2.46,2.46,2.68],{wall:'gold',north:'pin',south:'pin'},[0,0,45])
  }
  folds.push([fold,2,side*52,0])
 }
}else{
 for(let i=0;i<(five?6:4);i++){
  const n=(five?'petal_':'wing_')+String(i+1).padStart(2,'0')
  const degrees=five?(i%2?28:60):(i%2?16:54)
  folds.push([n,0,-degrees-getBone(n).rotation[0],i%2])
 }
}
// Lower sections of the plinth, foot pads, disconnects and corner lights stay grounded.
const legsY=tier<3?B+4.9:B+3.68
const riserY=tier<3?B+8.95:B+9.55
getBone(mounts).origin=[0,legsY,0]
getBone(core).origin=[0,riserY,0]
if(tier<3){
 for(const c of cubes){
  if(c.bone===mounts||c.bone.startsWith('lift_column_')&&(c.from[1]<legsY-.7&&c.to[1]<legsY+1||c.name==='Cable guard'))c.bone=base
  if(c.bone==='tracking_column'&&c.to[1]<=riserY+1.5)c.bone=base
 }
}else{
 const stationary=bone('deck_fittings',root)
 for(const b of bones)if(b.name.startsWith('field_pylon_'))b.parent=stationary
 const feet={}
 for(const b of [...bones])if(b.name.startsWith('sector_')){
  const k=b.name.slice(-2)
  feet[k]=bone('footing_'+k,stationary,[0,B,0],b.rotation)
 }
 for(const c of cubes){
  const k=c.bone.slice(-2)
  if(c.bone===core&&c.to[1]<=riserY+.76)c.bone=stationary
  if(feet[k]&&/^(outrigger_|sector_|anchor_)/.test(c.bone)&&c.to[1]<=legsY+1.42)c.bone=feet[k]
 }
}
const order=[]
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
const lowY=[0,21.5,26.35,22.45,29,21.65][tier]
const materializeFrames=Array.from({length:61},(_,tick)=>{
 const f=copy(tick),seq=tick/60
 // The interleaved petals clear one another before the inner leaves open.
 let folded=0
 for(const [name,axis,deg,early] of folds){
  const k=1-smooth((tick-(early?0:tier===3||five?9:1))/(early?24:tier===3||five?34:41))
  const rotation=[0,0,0];rotation[axis]=R(deg*k)
  f.rotations[name]=rotation
  folded=Math.max(folded,k)
 }
 const dy=(lowY-pivot)*folded
 const socket=head0.origin[1]
 f.scales[core]=[1,R(1+dy/(socket-riserY)),1]
 f.scales[mounts]=[1,R(1+dy/(socket-legsY)),1]
 f.positions={[yawName]:[0,R(dy*factor),0]}
 for(const n of receivers)f.rotations[n]=[R(maxTilt*(1-smooth((tick-41)/19))),0,0]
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
 // Signed pitch lets the assembly track through solar noon without a sudden 180° flip.
 let tilt=Math.min(maxTilt,Math.max(-maxTilt,-q))
 if(time>12800&&time<18000)tilt=-maxTilt*(1-smooth((time-12800)/3600))
 if(time>=18000&&time<23200)tilt=maxTilt*smooth((time-19600)/3600)
 return align(f,-90,tilt)
})
const acquireFrames=Array.from({length:21},(_,tick)=>{
 const u=smooth(tick/20),f=align(copy(tick),-90*u,maxTilt)
 // Pull the head in during the one-off quarter turn to clear adjacent builds.
 const travel=[0,.137,.26,.15,.114,.055][tier]
 f.scales[yawName]=s3(1-travel*Math.sin(u*Math.PI))
 return f
})
const animations={}
function clip(n,sequence,loop=true){
 const channels={}
 for(const kind of ['rotations','scales','positions'])for(const g of Object.keys(sequence[0][kind]||{})){
  if(!channels[g])channels[g]={}
  const values=sequence.map(f=>f[kind][g].map((x,i)=>(kind==='rotations'&&i<2||kind==='positions'&&i===0)?-x:x))
  const flat=values.every(q=>q.join()===values[0].join())
  channels[g][kind==='rotations'?'rotation':kind==='positions'?'position':'scale']=flat?values[0]:Object.fromEntries(values.map((q,i)=>[(i/20).toFixed(2),q]))
 }
 animations['animation.solar_array_t'+tier+'.'+n]={loop,animation_length:(sequence.length-1)/20,bones:channels}
}
clip('cycle',frames)
clip('hold',Array(21).fill(frames[0]))
clip('lower',frames.slice(0,61),'hold_on_last_frame')
clip('raise',frames.slice(60),'hold_on_last_frame')
clip('low',Array(21).fill(frames[60]))
if(four)for(const [clipName,keep] of [['left_only','bank_left'],['right_only','bank_right'],['sync','both']]){
 const src=structuredClone(animations['animation.solar_array_t4.cycle'])
 if(keep==='both')src.bones.bank_right=structuredClone(src.bones.bank_left)
 else src.bones={[keep]:src.bones[keep]}
 animations['animation.solar_array_t4.'+clipName]=src
}
clip('deploy',materializeFrames,'hold_on_last_frame')
clip('fold',materializeFrames.slice().reverse(),'hold_on_last_frame')
clip('folded',Array(21).fill(materializeFrames[0]))
clip('acquire',acquireFrames,'hold_on_last_frame')
clip('sun_track',sunFrames)
atlas(cubes,tier)
const phys=v=>v.map(x=>R(x*factor))
for(const b of bones)b.origin=phys(b.origin)
for(const q of cubes)for(const field of ['from','to','origin'])q[field]=phys(q[field])
writeFileSync('build/design.json',JSON.stringify({tier,title,width:size,size,height,output,parts,cubes,bones,frames,materializeFrames,acquireFrames,sunFrames}))
writeFileSync('build/motion.json',JSON.stringify({format_version:'1.8.0',animations}))
console.log(title,size,height,cubes.length,bones.length,'clips',Object.keys(animations).length)
function installTower(y){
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
 stellarTower(y,hingeForTower)
}
function stellarTower(y,hinge){
 stack(core,'Focusing turret',[[y+2.36,1.18,7.78,'graphite'],[y+3.24,.6,6.81,'gold'],[y+4.22,1.36,6.03,'steel'],
 [y+12,14.25,4.74,'black'],[y+18.94,1.66,6.26,'graphite'],[y+20.04,.6,5.99,'gold'],[y+20.71,.82,4.3,'steel'],
 [H-6.47,6.71,2.89,'lit'],[H-2.92,.64,3.66,'gold'],[H-2.14,1,2.36,'steel']])
 for(let i=0;i<8;i++){
  const a=45*i
  around(core,'Radiant fin',a,4.8,y+11.58,2.37,13.12,.73,'lit')
  around(core,'White filament',a,5.22,y+11.77,1.21,10.22,.14,'bright')
  around(core,'Ceramic stave',a+22.5,5.29,y+11.47,1.89,13.86,1.94,'steel')
  around(core,'Tensioner',a+22.5,5.32,y+6.68,2.46,3,2.56,'foot')
  around(core,'Cap lug',a+22.5,5.68,y+17.46,2.09,4.57,2.2,'foot')
  around(core,'Collimator',a,2.96,H-6.40,1.29,6.53,.26,i%2?'gold':'bright')
 }
 const sun=bone('solar_focus',core,[0,H-1.87,0])
 grow(sun,.59,0,[0,1,0],3)
 box(sun,'Apex lamp',[0,H-.96,0],[1.31,1.92,1.31],'bright')
 stack(hinge,'Outer gimbal',[[y+1.74,.45,8.93,'gold'],[y+2.4,.96,8.51,'foot']])
 stack(core,'Lower manifolds',[[16.3,1.46,8.27,'steel'],[24.7,1.07,8.37,'gold'],[25.77,1.18,8.87,'graphite']])
}
function buttress(g,k,y){
 const b=bone('outrigger_'+k,g,[0,B,40.55])
 foot(b,0,40.55,10.88,11.48)
 rod(b,'Power bus',[0,B+.4,13],[0,B+.4,37.1],3.3,1,'steel')
 rod(b,'Inlaid tracer',[0,B+.93,13],[0,B+.93,37.1],.65,.12,'lit')
 box(b,'Lower trunnion',[0,8.18,40],[6.78,3.27,5.36],{wall:'foot',east:'pin',west:'pin'})
 box(g,'Upper trunnion',[0,22.67,11.71],[6.37,5.42,8.52],{wall:'foot',east:'pin',west:'pin'})
 box(g,'Front strap',[0,22.61,16.03],[3.89,3.68,.9],'hatch')
 const brace=(name,x,a,l,m,n,w,h,mat)=>rod(b,name,[x,a,l],[x,m,n],w,h,mat,.53)
 brace('Flying buttress',0,8.34,39.7,22.47,13.3,4.9,4.86,'graphite')
 brace('Gold shield',0,10.06,40.91,23.44,14.96,2.52,1.17,'gold')
 brace('Heat conduit',0,10.71,41.21,23.92,15.49,1.18,.58,'bright')
 for(const s of pair){
  brace('End link',s*2.13,8.24,39.24,20.91,13.99,1.57,2.81,'gold')
  brace('Piston',s*2.84,9,38.81,21.1,14.38,.48,1.08,'lit')
 }
 for(const d of [.17,.54,.85]){
  const Y=8.34+d*14.13,Z=39.7-d*26.4
  brace('Service band',0,Y-.84,Z+1.1,Y+.84,Z-1.1,6.85,6.78,'steel')
 }
}
// Geometry in deck-percent units. Each bank rotates about its own transverse journal.
// From the front (-Z), the +X collector is on the viewer's left.
function splitCollector(y){
 for(let i=0;i<8;i++){
  const k=String(i+1).padStart(2,'0'),g=bone('sector_'+k,mounts,zero,[0,45*i,0])
  buttress(g,k,y)
 }
 const R=47.29, aperture=12.46, slit=3.54, corner=(Math.SQRT2-1)*R, notch=(Math.SQRT2-1)*aperture
 for(const side of [1,-1]){
  const suffix=side===1?'left':'right', axle=10.46
  const seat=bone('bearing_'+suffix,hingeForTower,[side*axle,y,0])
  const round={wall:'graphite',north:'pin',south:'pin'}
  box(seat,'Fixed transmission',[side*8.96,y,0],[2.64,5.32,7.32],round)
  box(seat,'Drive collar',[side*9.97,y,0],[1.39,4.12,5.24],'gold')
  box(seat,'Half shaft',[side*10.67,y,0],[3.28,2.49,2.49],'chrome',[45,0,0])
  const b=bone('bank_'+suffix,collectorHead,[side*axle,y,0],[-22,0,0])
  const delay=side===1?0:18
  drive(b,'rotations',t=>{
   const tick=t*120, down=tick<=60
   const elapsed=(down?tick:tick-60)-delay, f=Math.max(0,Math.min(1,elapsed/42))
   return [down?5*(1-cos(f*180)):5*(1+cos(f*180)),0,0]
  })
  const point=(x,v,z)=>[side*x,y+v,z]
  const part=(name,x,v,z,W,H,D,m,deg=0)=>box(b,name,point(x,v,z),[W,H,D],m,[0,side*deg,0])
  const beam=(name,x1,z1,x2,z2,v,width,thickness,paint,lap=.13)=>rod(b,name,point(x1,v,z1),point(x2,v,z2),width,thickness,paint,lap)
  part('Rotor hub',10.95,0,0,2.52,4.62,7.68,round)
  part('Axle bezel',10.69,2.18,0,3.12,1.29,5.56,'gold')
  part('Power junction',10.69,2.88,0,2.93,.47,3.88,{wall:'foot',up:'target'})
  // Cut the outline in runs, independent of the printed artwork. The two corners of
  // each run are buried inside the 45-degree rim. All coplanar runs share one UV field.
  function layer(x0,x1,z0,z1){
   const width=x1-x0,depth=z1-z0,X=(x0+x1)/2,Z=(z0+z1)/2
   part('Honeycomb back',X,-.78,Z,width,1.72,depth,{wall:'steel',down:'vent'})
   const cell=part('Solar glass',X,1.05,Z,width,2.01,depth,{wall:'laminate',up:'pv_4_8'})
   const U=x=>(x-slit)/(R-slit),V=z=>(z+R)/(2*R)
   cell.window=side>0?[U(x0),V(z0),U(x1),V(z1)]:[1-U(x1),V(z0),1-U(x0),V(z1)]
  }
  const strip=(low,high,count,inner)=>{
   for(let j=0;j<count;j++){
    const x0=low+(high-low)*j/count,x1=low+(high-low)*(j+1)/count,xm=(x0+x1)/2
    const end=Math.min(R,R*Math.SQRT2-xm),start=Math.min(aperture,aperture*Math.SQRT2-xm)
    if(inner){layer(x0,x1,-end,-start);layer(x0,x1,start,end)}
    else layer(x0,x1,-end,end)
   }
  }
  strip(slit,notch,1,true)
  strip(notch,aperture,6,true)
  strip(aperture,corner,1,false)
  strip(corner,R,19,false)
  // Independent, closed perimeter with silver ceramic top, gold edge and dark thermal channel.
  const edges=[[slit,R],[corner,R],[R,corner],[R,-corner],[corner,-R],[slit,-R],
   [slit,-aperture],[notch,-aperture],[aperture,-notch],[aperture,notch],[notch,aperture],[slit,aperture]]
  for(let j=0;j<edges.length;j++){
   const [x1,z1]=edges[j],[x2,z2]=edges[(j+1)%edges.length],span=Math.hypot(x2-x1,z2-z1)
   const inside=j>=6&&j<=10, split=j===5||j===11
   const bar=(n,v,w,h,m,lap=.48)=>beam(n,x1,z1,x2,z2,v,w,h,m,lap)
   bar('Insulated rim',-.1,2.37,3.71,'graphite')
   bar('Silver frame',1.96,2.24,.89,inside?'gold':split?'trim':'ceramic')
   bar('Conductive edge',-1.73,2.46,.6,inside?'gold':'steel')
   if(split)bar('Center seam light',2.46,.49,.16,'lit')
   if(inside)continue
   const at=t=>[x1+(x2-x1)*t,z1+(z2-z1)*t]
   const normal=[(z1-z2)/span,(x2-x1)/span],yaw=Math.atan2(x2-x1,z2-z1)/rad
   const flank=(name,s0,s1,height,extrude,w,d,m)=>{
    const A=at(s0),C=at(s1)
    beam(name,A[0]+normal[0]*extrude,A[1]+normal[1]*extrude,C[0]+normal[0]*extrude,C[1]+normal[1]*extrude,height,w,d,m,.08)
   }
   flank('Gold reveal',.04,.96,.83,1.19,.19,.72,'gold')
   flank('Duct',.29,.71,-.38,1.16,.41,1.49,'foot')
   flank('Edge light',.36,.64,-.42,1.4,.18,.53,'lit')
   for(const t of (span>31?[.255,.745]:[.51])){
    const [x,z]=at(t)
    part('Rim lock',x,.23,z,3.04,4.82,2.83,{wall:'foot',up:'pin'},yaw)
    part('Lock beacon',x+normal[0]*1.47,.35,z+normal[1]*1.47,.32,.74,1.61,'warm',yaw)
   }
  }
  for(const d of pair){
   for(const [x,z] of [[slit,R],[corner,R],[R,corner],[slit,aperture],[aperture,notch]]){
    const outer=(z===R||x===R)
    part('Corner bracket',x,.28,z*d,3.52,4.9,3.52,{wall:'foot',up:'pin'})
    if(outer){
     part('Corner stud',x,2.72,z*d,1.39,.42,1.39,'gold')
     part('Marker',x,2.96,z*d,.87,.17,.87,'hot')
    }
   }
   // Underslung ribs run to the frame and stop short of the fixed bearing.
   beam('Diagonal stiffener',13.45,d*5.64,34.03,d*32.45,-1.92,2.61,1.23,'steel')
   beam('Heat pipe',13.45,d*5.64,34.03,d*32.45,-2.62,.89,.28,'gold')
   beam('Outer tie',25.42,0,25.42,d*40.53,-1.83,2.13,.85,'graphite')
   beam('Inner stiffener',5.09,d*13.16,5.09,d*46.35,-1.86,1.96,.78,'steel')
  }
  beam('Torsion box',12.12,0,46.87,0,-1.94,5.06,1.41,'graphite')
  beam('Downlight',14.08,0,45.23,0,-2.68,1.47,.41,'lit')
 }
}
function radialDeck(){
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
 if(!five&&!four){
  stack(core,'Split accumulator',[[19.5,2,8.9,'steel'],[26.72,1.35,8.3,'trim'],[29.23,1.03,8.07,'cyan'],[31.11,2.79,8.75,'steel']])
  stack(hinge,'Combiner',[[y+2.65,1.78,6.99,'foot'],[y+3.61,.55,6.36,'cyan'],[y+4.4,1.07,6.01,'steel'],[y+5.03,.53,5.46,'black'],
  [y+10.73,11.1,4.03,'violet'],[H-5.41,1.43,5.77,'steel'],[H-4.18,1.08,5.35,'graphite'],[H-3.43,.57,4.84,'lit'],[H-2.72,1.04,4.95,'trim']])
  for(let i=0;i<4;i++){
   const a=i*90
   around(hinge,'Capacitor',a,4.17,y+10.47,2.56,10.26,.66,'lit')
   around(hinge,'Arc',a,4.52,y+10.45,1.15,9.44,.19,'hot')
   around(hinge,'Shield rail',a+45,4.98,y+10.39,2.39,11.34,1.68,'graphite')
   around(hinge,'Fin',a+45,5.91,y+10.49,1.46,8.98,.57,'trim')
   for(const z of [y+6.1,H-6.97])around(hinge,'Coil clamp',a+45,5.14,z,2.61,2.13,2.33,'foot')
  }
  const cap=bone('matrix_iris',hinge,[0,H-2,0]);turn(cap,360)
  disc(cap,'Iris',H-1.77,.9,3.91,'black')
  box(cap,'Focusing die',[0,H-1.29,0],[4.54,.59,4.54],{wall:'foot',up:'target'})
  box(cap,'Seed',[0,H-.62,0],[1.68,1.24,1.68],'hot',[0,45,0])
  for(let i=0;i<6;i++)around(cap,'Scroll',i*60,3.96,H-1.71,1.51,1.12,1.22,i%2?'lit':'ceramic')
 }else if(four)stellarTower(y,hinge)
 else gravityWell(y)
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
  else if(four)ray(g,wing,k,y,r,L)
  else hybrid(g,wing,k,y,r,L,{a,p})
 }
}
function slope(t){return 20.5-4.25*(.5-.5*cos(t*360))}
// The stay is pinned to the fixed mast below the slewing bearing, leaving the whole upper deck free.
function stay(g,k,A){
 const end=[0,five?28.05:28.84,10.58]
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
function hybrid(g,w,k,y,r,L,bearing){
 // Four diagonal hydraulic supports beneath the four banks.
 const F=39.25,low=8.96,high=26.11,rootZ=11.4
 const b=bone('outrigger_'+k,g,[0,B,F])
 foot(b,0,F,13.05,12.44)
 const pivot={wall:'foot',east:'pin',west:'pin'}
 box(b,'Heel',[0,low,F],[8.14,4.28,7.52],pivot)
 box(b,'Ankle light',[0,low,F+3.82],[3.83,1.26,.5],'cyan')
 box(b,'Tower saddle',[0,high,rootZ],[8.04,5.36,8.45],pivot)
 box(b,'Deck conduit',[0,B+.34,24],[3.44,.84,22],'foot')
 box(b,'Feeder',[0,B+.78,24],[.85,.33,22],'violet')
 const run=F-rootZ,drop=high-low,len=Math.hypot(run,drop)
 const point=(t,x,u)=>[x,high-t*drop+u*run/len,rootZ+t*run+u*drop/len]
 const strut=(n,t,T,x,u,W,D,m)=>rod(b,n,point(t,x,u),point(T,x,u),W,D,m,.38)
 strut('Raked girder',.005,.996,0,0,6.33,5.1,'graphite')
 strut('Conduit',.05,.96,0,2.55,3.65,.86,'accent')
 strut('Main tracer',.11,.95,0,3.06,1.7,.41,'lit')
 for(const s of pair){
  strut('Inner chrome slide',.21,.79,s*3.31,.19,1.45,2.83,'chrome')
  strut('Signal bus',.24,.88,s*4.03,.35,.27,.82,'cyan')
  strut('Slide guard',.075,.29,s*3.17,.41,2.85,4.14,'trim')
  strut('Foot guard',.76,.916,s*3.17,.51,2.7,4.42,'steel')
  rod(b,'Underslung brace',[s*2.14,17.55,9.16],[s*2.14,8.84,F-2],1.68,1.96,'steel',.48)
  rod(b,'Violet return',[s*3.05,17.55,9.16],[s*3.05,8.84,F-2],.4,.72,'lit')
  box(b,'End cap',[s*4.03,low,F],[1.1,4.05,4.05],{wall:'trim',east:'pin',west:'pin'},[45,0,0])
 }
 for(const d of [.123,.34,.736,.913]){
  strut('Coupler',d-.03,d+.03,0,0,9.45,6.65,'steel')
  strut('Shoulder clamp',d-.009,d+.009,0,0,9.58,6.79,'foot')
 }
 box(b,'Return manifold',[0,17.32,8.4],[6.62,4.51,4.7],pivot)
 box(b,'Knee',[0,18.42,27.53],[7.41,5.18,6.58],pivot)
 box(b,'Inspection port',[0,18.91,30.78],[4.41,2.63,.75],frontPanel('display'))
 stay(b,k,[0,20.95,27.59])
 // One printed grid spans all the tapered laminations. Joint covers trace the octagonal silhouette.
 const cuts=[12,31.5,39,50.5], W=q=>Math.min(q-4.6,26.9,65.9-q)
 const first=12.7,last=50.5
 for(let seg=0;seg<3;seg++){
  const a=cuts[seg],c=cuts[seg+1],count=[13,1,8][seg]
  for(let j=0;j<count;j++){
   const z=a+(c-a)*j/count,e=a+(c-a)*(j+1)/count,h=W((z+e)/2),start=j||seg?z:first
   box(w,'Backpan',[0,y-.48,(z+e)/2],[2*h+.12,1.57,e-z],'graphite')
   const width=2*h-.22
   const sheet=box(w,'Continuous collector glass '+(seg+1)+'_'+(j+1),[0,y+1.075,(start+e)/2],[width,1.56,e-start],{wall:'laminate',up:'pv_4_4'})
   surfaceUV(sheet,width,53.8,start,e,first,last)
  }
  for(const s of pair){
   const link=(n,level,width,d,m)=>rod(w,n,[s*W(a),y+level,a],[s*W(c),y+level,c],width,d,m,.48)
   link('Bank rail',-.23,2.37,3.01,'steel')
   link('Reflector',1.58,2.33,.96,'ceramic')
   link('Inverter strip',-1.73,1.04,.55,'lit')
  }
 }
 box(w,'Root rail',[0,y+.14,12.01],[15.51,3.73,1.49],'steel')
 box(w,'Bus cover',[0,y+1.24,12.82],[8.36,2.42,4.04],{wall:'trim',up:'target'})
 box(w,'Torque spine',[0,y-1.69,31.4],[5.7,1.79,38.6],'foot')
 box(w,'Collector',[0,y+1.87,31.6],[.64,.24,37.65],'alloy')
 box(w,'Phase transfer',[0,y+2,31.6],[.27,.09,37.65],'lit')
 box(w,'Split rail',[0,y+1.87,31.6],[53.67,.19,.52],'alloy')
 box(w,'Junction',[0,y+2.02,31.6],[2.71,.46,2.71],{wall:'graphite',up:'target'},[0,45,0])
 box(w,'Lamp',[0,y+2.31,31.6],[.94,.18,.94],'cyan',[0,45,0])
 box(w,'Tip rail',[0,y+.29,51.06],[31.65,3.63,1.38],'trim')
 box(w,'Tip vent',[0,y-.61,51.84],[18.94,1.64,.76],frontPanel('vent'))
 box(w,'Tip status',[0,y-.49,52.28],[8.17,.56,.22],'lit')
 for(const s of pair){
  rod(w,'Reinforcement',[s*1.6,y-1.57,15],[s*25.88,y-1.57,33.55],2.24,1.23,'steel',.53)
  rod(w,'Triangular brace',[s*2.1,y-1.62,48],[s*25.88,y-1.62,35.02],2.11,1.17,'steel',.53)
  for(const q of [12.85,21.62,31.56,39,50.52]){
   const end=q>50
   box(w,'Corner clamp',[s*W(q),y+.11,q],[3.21,4.24,3.46],{wall:'foot',up:'pin'},[0,q<30?s*45:0,0])
   if(end||q<13)box(w,'Phase lamp',[s*W(q),y+2.31,q],[1.9,.31,1.78],end?'warm':'cyan')
  }
 }
}
function gravityWell(y){
 const cy=y+9.42
 stack(core,'Field hub',[[15.42,1.64,8.04,'trim'],[17.05,1.65,8.05,'foot'],[24.51,1.52,8.13,'steel'],[25.51,.74,8.21,'violet'],
 [y+2.39,1.44,6.38,'graphite'],[y+3.17,.68,5.47,'lit'],[y+3.79,.72,3.51,'steel']])
 const g=bone('gravity_core','drive_ring',[0,cy,0])
 grow(g,.957,0,[1,1,1],2)
 for(let j=-6;j<=6;j++){
  disc(g,'Event horizon',cy+j*.755,.76,Math.sqrt(4.945**2-(j*.755)**2),'void',0,0,5)
 }
 // Thin magnetic contours viewed from front and back, with a tilted equatorial disc.
 const loop=(b,n,N,pos,w,h,m)=>{
  for(let j=0;j<N;j++)rod(b,n,pos(j*360/N),pos((j+1)*360/N),w,h,m,Math.min(.16,w*.33))
 }
 loop(g,'Photon arc',28,a=>[5.128*cos(a),cy+5.128*sin(a),0],.55,.44,'lit')
 loop(g,'Outer shadow',28,a=>[5.54*cos(a),cy+5.54*sin(a),0],.31,.29,'violet')
 const lens=bone('warped_light',core,[0,cy,0])
 drive(lens,'rotations',t=>[5*sin(360*t),0,5.65*cos(360*t)])
 loop(lens,'Accretion disc',24,a=>P(a,6.91,cy),.54,.29,'photon')
 loop(lens,'Einstein ring',24,a=>P(a,5.64,cy),1.59,.5,'violet')
 for(const s of pair)rod(lens,'Lensing filament',[-5.68,cy,s*5],[5.68,cy,s*5],.36,.25,'hot')
 loop(lens,'Field edge',32,a=>P(a,10.05,cy+.86),.25,.14,'violet')
 const sparks=bone('shear_orbit',lens,[0,cy,0])
 turn(sparks,360)
 for(let i=0;i<12;i++){
  const t=i*30
  around(sparks,'Light fragment',t,7.74,cy+.66*sin(3*t),i%2?1.42:.5,.36,.38,i%2?'photon':'lit')
 }
 for(let i=0;i<4;i++){
  const a=i*90+45, q=bone('field_pylon_'+(i+1),mounts,zero,[0,a,0])
  foot(q,0,52.78,7.65,7.31)
  rod(q,'Service conduit',[0,B+.26,13.21],[0,B+.26,50.11],1.95,.64,'foot')
  box(q,'Pylon',[0,9.62,52.78],[4.33,7.73,4.21],frontPanel('hatch'))
  box(q,'Inset diode',[0,9.48,54.94],[1.35,4.9,.29],'neon')
  for(const s of pair)box(q,'Upright',[s*2.08,9.95,52.78],[1,7.39,5.11],'steel')
  box(q,'Cap',[0,13.78,52.78],[5.01,1.33,5.08],'graphite')
  box(q,'Lens',[0,14.62,52.78],[3.94,.55,4.14],'violet')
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
  rail('Luminous side slot',.38,.81,s*4.47,.17,.28,.73,'photon')
  rail('Shoulder guard',.092,.357,s*3.32,.43,2.18,4.57,'trim')
  rail('Guard inset',.125,.32,s*4.48,.51,.27,2.53,'vent')
  rail('Ceramic rib',.135,.35,s*2.51,2.74,1.48,.86,'ceramic')
  rail('Toe armor',.82,.968,s*2.85,1.22,2.43,4.35,'alloy')
  rod(b,'Underslung tie',[s*2.14,18.47,10.99],[s*2.14,8.92,37.77],1.44,1.78,'steel',1.08)
  rod(b,'Return cable',[s*2.94,18.41,10.95],[s*2.94,8.91,37.72],.43,.67,'violet')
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
   rail('Induction line',-1.49,1.25,.44,j%4===0?'photon':'lit')
  }
 }
 for(let j=0;j<4;j++){
  const a=2+9.2*j,b=a+9.2
  rod(w,'Split bus',pt(0,1.415,a),pt(0,1.415,b),.36,.185,'alloy',.05)
  rod(w,'Keel',pt(0,-1.82,a),pt(0,-1.82,b),4.46,1.34,'foot',.31)
  rod(w,'Spine light',pt(0,-2.5,a),pt(0,-2.5,b),1.33,.31,'violet',.28)
 }
 box(w,'Tensioner',[0,y+.79,r+2.42*L/40],[7.08,1.46,4.34*L/40],{wall:'foot',up:'target'})
 box(w,'Beak guard',[0,y+4.25,r+38.04*L/40],[5.35,3.32,3.76*L/40],{wall:'foot',up:'pin'})
 box(w,'Tip lamp',[0,y+6,r+38.59*L/40],[3.56,1.3,2.82*L/40],'warm')
 box(w,'Lamp centre',[0,y+6.433,r+38.84*L/40],[1.81,.64,2.16*L/40],'bright')
}


function surfaceUV(panel,width,W,start,end,z0,z1){
 panel.window=[.5-width/(2*W),(start-z0)/(z1-z0),.5+width/(2*W),(end-z0)/(z1-z0)]
}
