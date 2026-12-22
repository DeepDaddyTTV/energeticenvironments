// Dyson Array Series • editable subassemblies in an X/Z ground plane, -Z front.
// Use 100 construction divisions across a deck, then convert to model units.
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {atlas} from './texture.mjs'
const tier=3
if(tier!==3)throw Error('Pass tier 3')
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
for(const x of ['assets','build'])mkdirSync(x,{recursive:true})
const title='Dyson Mk III · V-notch Array'
const size=15*16, height=9*16, factor=size/100
const parts=8, output=16384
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
const root=bone('root'),base=bone('foundation',root),mounts=bone('anchor_frames',root),core=bone('collector',root)
const B=3.65
const frontPanel=m=>({wall:'steel',north:m,south:m})
function pad(){
 // Three rectangular deck sections and four diagonal corner blocks make a chamfered plinth.
 const bevel=18,inner=50-bevel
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
  along('Corner strip',diag,d-.01,0,B*.52,bevel*.98,.85,.28,'cyan')
  const count=5
  for(let i=0;i<count;i++){
   const offset=m*(i+.5)/count-inner
   const color=i%2===0?'cyan':'lit'
   along('Guide stripe',a,48.3,offset,B+.49,(i%2===0?.33:.53)*m/count,.17,1.45,color)
   along('Recessed marker',a,49.946,offset,B*.55,2.9,.55,.108,i%2?'lit':'cyan')
  }
  for(const sign of pair){
   along('Splice plate',diag,d-1.95,sign*bevel*.39,B+.28,2,.81,2.17,'foot')
   along('Landing light',diag,d-1.97,sign*bevel*.39,B+.77,.83,.24,1.33,'warm')
  }
 }
}
pad()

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
// A rigid four-point base carries the bearing. Only the inner ram extends.
const lasers=[], yawName='sun_azimuth',receiver='panel_carriage'
const getBone=n=>bones.find(b=>b.name===n)
const smooth=x=>.5-.5*cos(180*Math.min(1,Math.max(0,x)))
const pivot=37.35,stowed=21.3,riserY=19.2
const sky=bone(yawName,root,[0,pivot,0])
const fixed=bone('deck_fittings',root)
getBone(core).origin=[0,riserY,0]
const aim=bone(receiver,sky,[0,pivot,0],[-20,0,0])
drive(aim,'rotations',t=>[10*(1-cos(t*360)),0,0])
function deck(){
 stack(fixed,'Converter',[[4.69,2.08,13.15,'graphite'],[6.24,1.12,12.58,'trim'],[8.34,3.43,11.89,'steel'],[10.33,.7,11.42,'cyan'],[11.33,1.43,11.38,'graphite'],[13.26,2.58,9.85,'steel'],[15.4,1.99,9.42,'foot'],[17.04,1.64,9.96,'trim'],[18.37,1.15,9.38,'graphite'],[19.15,.46,8.28,'lit']])
 for(let i=0;i<8;i++){
  const a=i*45
  around(fixed,'Converter pack',a,12.75,B+4.68,6.05,5.67,3.52,frontPanel(i%2?'vent':'display'))
  around(fixed,'Armored cover',a,12.36,B+7.62,6.48,.98,4.29,{wall:'steel',up:'vent'})
  around(fixed,'Bus indicator',a,14.7,B+3.25,3.4,.35,.38,i%2?'lit':'cyan')
 }
 // The telescoping guide bottoms out into the same housing in every pose.
 const len=pivot-riserY
 disc(core,'Hollow ram',riserY+len/2,len,6.12,'steel')
 for(let i=0;i<8;i++){
  const a=i*45
  around(core,'Reactor primary',a,6.28,riserY+len/2,3.93,len,.88,'graphite')
  around(core,'Vertical winding',a,6.79,riserY+len/2,2.35,len-.8,.35,'coil')
  around(core,'Chrome guide',a+22.5,7.05,riserY+len/2,1.08,len-.16,1,'chrome')
 }
 for(let i=0;i<4;i++){
  const a=45+i*90,r=20.47
  const baseFoot=bone('footing_0'+(i+1),mounts,[0,B,0],[0,a,0])
  const g=bone('outrigger_0'+(i+1),baseFoot,[0,10.9,r])
  const part=(n,z,y,w,h,d,m,x=0)=>box(baseFoot,n,[x,y,z],[w,h,d],m)
  part('Floor channel',17.7,B+.36,4.56,.8,8.8,'graphite')
  part('Conduit',17.7,B+.81,1.38,.18,8.8,'cyan')
  part('Foot',r,B+1.23,13.54,2.36,12.83,'foot')
  part('Lamellar skirt',r,B+2.88,12.51,1.18,11.45,'steel')
  part('Light seal',r,B+3.58,10.52,.43,10.12,'lit')
  part('Injector',r,B+5.62,9.28,4.07,8.62,frontPanel('display'))
  part('Lid',r,11.83,8.71,1.56,7.92,{wall:'steel',up:'vent'})
  part('Retainer',r+4.52,8.22,5.77,.64,.6,'graphite')
  part('Signal',r+4.95,8.18,3.18,.56,.45,'cyan')
  for(const s of pair){
   part('Ankle',r,B+4.75,2.03,5.34,7.93,'steel',s*4.88)
   part('Sleeve',r,B+7.26,2.09,.69,7.67,'alloy',s*4.88)
   part('Foot pin',r+4.49,B+2.17,2.21,3.32,1.96,'graphite',s*5.47)
   part('Pin lamp',r+4.49,B+3.9,1.34,.33,1.32,'warm',s*5.47)
  }
  const A=[0,12.16,19.62],D=[0,16.67,10.51]
  const point=(x,u,v)=>[x,A[1]+u*(D[1]-A[1])+v,A[2]+u*(D[2]-A[2])]
  for(const P of [A,D]){
   box(g,'Clevis',P,[10.26,5.22,5.44],{wall:'steel',east:'pin',west:'pin'})
   for(const s of pair)box(g,'Axle',[s*5.14,P[1],P[2]],[1.14,3.37,3.37],{wall:'trim',east:'pin',west:'pin'},[45,0,0])
  }
  const strut=(name,x,start,end,h,w,d,m)=>rod(g,name,point(x,start,h),point(x,end,h),w,d,m,.17)
  strut('Compression spar',0,.04,.96,-.23,6.12,4.5,'graphite')
  strut('Top shield',0,.09,.89,2.16,5.72,1.43,'steel')
  strut('Cyan bus',0,.13,.86,2.99,1.3,.29,'cyan')
  for(const s of pair){
   strut('Bright rod',s*3.72,.07,.93,.26,1.61,2.11,'chrome')
   strut('Sheath',s*3.72,.09,.42,.26,2.39,3.03,'alloy')
   strut('Neck',s*3.72,.4,.46,.26,2.6,3.37,'graphite')
   strut('Damping collar',s*3.72,.46,.49,.26,2.49,3.11,'lit')
   strut('Root joint',s*3.72,.76,.94,.26,2.58,3.22,'steel')
  }
 }
 for(let j=0;j<4;j++)for(const s of pair){
  const a=j*90+s*18
  around(fixed,'Vent plate',a,43.23,B+.32,6.31,.67,5.66,{wall:'steel',up:'vent'})
  around(fixed,'Thermal sensor',a,45.26,B+.76,2.67,.2,.85,'lit')
 }
}
// Draw all twelve shared panel boundaries from one offset in the carriage plane.
// Eight clear Minecraft units between equal 1.80-wide edge rails, measured
// perpendicular to each seam. The crease of every rim is parallel to its leaf.
const railWidth=1.80, spacing=8/factor, separation=railWidth+spacing
const rootZ=13.76,shoulderZ=20.70,noseZ=46.88,tipWidth=4.86
const inset=separation/Math.SQRT2
const kites=[[rootZ,rootZ-inset],[shoulderZ,shoulderZ-inset],[noseZ,tipWidth]]
const [at,bt]=kites[2], [as,bs]=kites[1]
const project=([z,x])=>[(z-x)/Math.SQRT2,(z+x)/Math.SQRT2]
const [qs,rs]=project([as,bs]),[qt,rt]=project([at,bt])
const gradient=(rt-rs)/(qt-qs)
const edgeZ=x=>rs+separation*Math.hypot(1,gradient)+(Math.abs(x)-qs)*gradient
const spanX=23.82,outerZ=41.75,capMid=(edgeZ(spanX)+outerZ)/2
// The rail centre lines lie on a common overhead layout. Undo the
// foreshortening locally before putting each panel on its inclined support.
const leafAngle=6, rimAngle=12, rimLift=1.94, notchZ=39.62
const flatLeaf=z=>11.2+(z-11.2+(1.37-2.16)*sin(leafAngle))/cos(leafAngle)
const flatRim=z=>trackRadius+(z-trackRadius)/cos(rimAngle)
const rimShape=()=>[-spanX,-.43,.43,spanX].map(x=>[x,flatRim(edgeZ(x)),flatRim(outerZ)])
// Rotate the skin on its cradle while the optical receiver stays level.
// Compose the two rotations in Blockbench's ZYX convention.
function angleSkin(list,level,at){
 const sn=sin(rimAngle),cs=cos(rimAngle)
 for(const item of list){
  const [x,y,z]=item.origin
  const a=item.rotation[1]
  const delta=[0,(y-level)*(cs-1)+(z-at)*sn,(z-at)*(cs-1)-(y-level)*sn]
  for(const key of ['from','to','origin'])item[key]=item[key].map((v,i)=>R(v+delta[i]))
  item.rotation=[Math.atan2(-sn,cs*cos(a)),Math.asin(cs*sin(a)),Math.atan2(-sn*sin(a),cos(a))].map(v=>R(v/rad))
 }
}

function glazing(g,alongX,rails,uvKey,pivotY=pivot,aux=false){
 const U=rails[0][0],V=rails.at(-1)[0],L=Math.min(...rails.map(r=>r[1])),H=Math.max(...rails.map(r=>r[2]))
 const pt=(a,y,b)=>alongX?[a,pivotY+y,b]:[b,pivotY+y,a]
 for(let i=0;i<rails.length-1;i++){
  const [s,u,v]=rails[i],[t,w,k]=rails[i+1]
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(u-w),Math.abs(k-v))/(aux?.83:1.08)))
  for(let j=0;j<steps;j++){
   const r=(j+.5)/steps, start=s+(t-s)*j/steps,end=s+(t-s)*(j+1)/steps
   const l=u+(w-u)*r,h=v+(k-v)*r
   const span=end-start,depth=h-l,m=(l+h)*.5,n=(end+start)*.5
   const slab=(title,y,th,finish)=>box(g,title,pt(n,y,m),alongX?[span,th,depth]:[depth,th,span],finish)
   slab('Ribbed back',-.87,1.36,{wall:'steel',down:'vent'})
   const plate=slab('Solar glass',.46,1.33,{wall:'laminate',up:uvKey})
   const a=(start-U)/(V-U),b=(end-U)/(V-U),c=(l-L)/(H-L),d=(h-L)/(H-L)
   // The main grid is indexed from the shared centre, so lines continue across the diagonal gaps.
   const tileX=x=>(x/8+3)/6, tileZ=z=>(z/8-1)/6
   plate.window=aux?[a,c,b,d]:[tileX(start),tileZ(l),tileX(end),tileZ(h)]
  }
 }
 const outline=aux ? rails.map(([a,b])=>[a,b]).concat([[V,rails.at(-1)[2]],[U,rails[0][2]]])
  : [[U,rails[0][1]],...rails.filter(([x])=>Math.abs(Math.abs(x)-(rootZ-inset))<.01).map(([x,z])=>[x,z]),[V,rails.at(-1)[1]],...rails.filter(([x])=>Math.abs(Math.abs(x)-(rootZ-inset))>.01).map(([x,l,h])=>[x,h]).reverse()]
 for(let i=0;i<outline.length;i++){
  const [r,s]=outline[i],[u,v]=outline[(i+1)%outline.length]
  const span=Math.hypot(r-u,s-v)
  if(span<.02)continue
  const cw=cos(aux?rimAngle:leafAngle)
  const widthCorrection=Math.hypot(u-r,cw*(v-s))/(cw*span)
  const edge=(label,y,w,h,paint,extra=.33)=>rod(g,label,pt(r,label==='Metal face'?y:y+.005*(i%2),s),pt(u,label==='Metal face'?y:y+.005*(i%2),v),w*widthCorrection,h,paint,extra)
  edge('Thermal rail',-.15,railWidth-.04,2.91,'graphite')
  edge('Metal face',1.37,railWidth,.57,aux?'trim':'ceramic')
  edge('Charge strip',-.78,railWidth,.49,aux?'lit':'cyan',-.16)
  edge('Contact track',1.69,aux?.52:.38,.12,aux?'lit':'tide',-.48)
  const theta=Math.atan2(alongX?u-r:v-s,alongX?v-s:u-r)/rad
  // Fine insulators along long edges, with a single lock at each bend.
  const pointAt=(f,y)=>pt(r+(u-r)*f,y,s+(v-s)*f)
  if(span>10){
   for(const f of span>40?[.24,.76]:span>22?[.50]:[.56]){
    box(g,'Inlaid clamp',pointAt(f,.12),[railWidth-.03,3.36,1.61],{wall:'steel',up:'pin'},[0,theta,0])
   }
  }
  if(aux?i===1:i===0||i===3){
   box(g,'Corner shoe',pt(aux?0:r-Math.sign(r)*.50,.12,aux?s+.32:s+.24),[aux?2.19:1.79,3.56,aux?1.88:1.79],{wall:'steel',up:'pin'},[0,aux?0:45,0])
  }
 }
}
function hub(){
 const g=bone('sun_focus',sky,[0,pivot,0])
 stack(g,'Slew bearing',[[pivot-2.3,1.46,8.43,'graphite'],[pivot-1.3,.62,8.51,'cyan'],[pivot+.65,3.42,8.34,'steel'],[pivot+2.84,1.13,8.18,'trim'],[pivot+3.71,.69,7.55,'lit']])
 // Raised circular focus. The segmented metal rim encircles a two-colour lens.
 for(const [y,h,r,m] of [[4.4,.78,7.54,'graphite'],[5.23,1,7.34,'coil'],[6.1,.86,7.61,'steel'],[6.68,.36,6.76,'cyan'],[6.96,.29,6.19,'graphite'],[7.21,.22,5.34,'lit'],[7.48,.34,4.82,'violet'],[7.88,.5,4.06,'photon'],[8.32,.42,3.36,'hot'],[8.64,.32,2.08,'light']])disc(g,'Focus lens '+y,pivot+y,h,r,m,0,0,8)
 for(let i=0;i<16;i++){
  const a=i*22.5
  around(g,'Outer iris',a,7.35,pivot+5.93,2.93,2.01,1.65,{wall:'steel',up:i%4===2?'pin':'trim'})
  around(g,'Prism',a,7.31,pivot+7.05,i%4===2?2.01:2.71,.36,1.1,i%4===2?'warm':i%2?'cyan':'lit')
  if(i%2===1)around(g,'Drain',a,8.18,pivot+5.78,1.14,1.02,.24,'lit')
 }
}
const swivelBase=bone('emitter_turntable',root,[0,B,0])
const trackRadius=35.1
function track(){
 for(let j=0;j<48;j++){
  const a=7.5*j
  for(const [r,w,h,H,m] of [[trackRadius,4.29,.52,.93,'graphite'],[trackRadius,.57,1.01,.13,'violet'],[trackRadius-1.65,.72,1.19,.49,'trim'],[trackRadius+1.65,.72,1.19,.49,'trim']])
   around(fixed,'Azimuth rail',a,r,B+h,2*r*Math.tan(Math.PI/48)-.035,H,w,m)
 }
}
function leaf(i){
 const id=String(i+1).padStart(2,'0'),a=i*90
 const frame=bone('frame_'+id,aim,[0,pivot,0],[0,a,0])
 const axle=[0,pivot+2.16,11.2]
 const g=bone('leaf_'+id,frame,axle,[-leafAngle,0,0])
 box(frame,'Root key',[0,pivot-.08,8.95],[6.82,3.22,5.55],'graphite')
 box(frame,'Pivot pin',axle,[12.26,2.36,2.36],{wall:'steel',east:'pin',west:'pin'})
 box(g,'Sliding head',[0,pivot+.76,12.82],[6.82,4.02,4.24],'alloy')
 box(g,'Latch',[0,pivot+3.06,13.17],[4.61,.56,2.03],{wall:'steel',up:'hatch'})
 box(g,'Root signal',[0,pivot+3.43,13.32],[2.96,.18,.91],'cyan')
 for(const sign of pair){
  box(g,'Guide',[sign*4.67,pivot+1.69,12.23],[1.78,3.98,4.33],{wall:'graphite',up:'target'})
  box(g,'Underslung rail',[sign*5.33,pivot-1.94,26.95],[1.7,.99,24.68],'foot')
  box(g,'Underside trace',[sign*5.33,pivot-2.46,26.9],[.58,.17,23.25],'cyan')
 }
 // One continuous petal with an open V cut out of the outer point.
 // The notch has two trimmed tips, both on the same hinge.
 const shoulder=shoulderZ-inset,root=rootZ-inset
 const profile=[-shoulder,-root,-tipWidth,0,tipWidth,root,shoulder].map(x=>{
  const d=Math.abs(x)
  const entry=Math.max(rootZ,d+inset)
  const exit=d<=tipWidth ? notchZ+(noseZ-notchZ)*d/tipWidth
                            : noseZ+(shoulderZ-noseZ)*(d-tipWidth)/(shoulder-tipWidth)
  return [x,flatLeaf(entry),flatLeaf(exit)]
 })
 glazing(g,true,profile,'pv_6_6')
 for(const s of pair){
  const x=s*tipWidth,z=flatLeaf(noseZ)
  box(g,'Nose lock',[x,pivot+.07,z-.41],[2.31,3.88,2.12],{wall:'graphite',up:'hatch'})
  box(g,'Contact pad',[x,pivot+2.13,z-.45],[1.44,.34,1.23],'warm')
  box(g,'Leading strip',[x,pivot+.18,z+.73],[1.67,1.27,.21],'gold')
 }
 box(g,'Notch clamp',[0,pivot+.08,flatLeaf(notchZ)-.13],[2.29,3.57,2.09],{wall:'steel',up:'pin'})
}
function levitate(i){
 const tag=String(i+1).padStart(2,'0'),angle=45+90*i
 const y=pivot+rimLift,bandY=y-2.35,r=trackRadius
 const frame=bone('diagonal_'+tag,aim,[0,pivot,0],[0,angle,0])
 const g=bone('triangle_'+tag,frame,[0,y,r])
 // Each thin collector spans almost the whole side of the diamond.
 // Cross-sections run across the chord, with one continuous photovoltaic print.

 const begin=cubes.length
 glazing(g,true,rimShape(),'pv_8_2',y,true)
 box(g,'Suspension cradle',[0,y-1.34,r],[7.66,1.58,6.84],'graphite')
 box(g,'Optical receiver',[0,bandY,r],[6.50,1.32,6.50],{wall:'lit',down:'hot'})
 box(g,'Collector diode',[0,bandY-.67,r],[5.98,.15,5.98],'hot')
 for(const sign of pair){
  box(g,'Fork tine',[sign*3.91,y-1.72,r+1],[1.14,1.42,5.82],'steel')
  box(g,'Return strip',[sign*3.91,y-2.48,r+1],[.58,.17,5.18],'cyan')
  box(g,'Suspension wing',[sign*11.36,y-1.74,39.88],[15.22,.94,1.57],'steel')
  box(g,'Energy bus',[sign*11.36,y-2.25,39.88],[14.15,.22,.64],'lit')
  box(g,'End seal',[sign*spanX,y+.17,flatRim(capMid)],[1.53,3.45,outerZ-edgeZ(spanX)+1.67],{wall:'steel',up:'hatch'})
  box(g,'Tip light',[sign*spanX,y+2.03,flatRim(capMid)],[.97,.29,1.7],'hot')
 }
 box(g,'Diode housing',[0,y+.14,flatRim(outerZ)+.02],[5.11,3.62,1.98],'graphite')
 box(g,'Timing light',[0,y+.17,flatRim(outerZ)+1.08],[3.6,1.18,.37],'cyan')
 box(g,'Charger',[0,y+2.08,flatRim(outerZ)+.03],[3.62,.39,1.39],'lit')
 const fixedPads=['Suspension cradle','Optical receiver','Collector diode']
 angleSkin(cubes.slice(begin).filter(q=>!fixedPads.includes(q.name)),y+1.37,r)
 const emitter=bone('projector_'+tag,swivelBase,[0,B,0],[0,angle,0])
 const level=11.67
 for(const [n,Y,w,h,d,m] of [
  ['Trolley',B+1.71,9.7,1.31,7.71,'foot'],['Magnetic shoe',B+2.41,8.42,.61,7.13,'trim'],
  ['Pilot light',B+2.92,7.93,.46,6.8,'violet'],['Laser diode',B+4.68,7.33,3.27,6.59,frontPanel('display')],
  ['Lock',level-1.73,6.38,1.06,6.34,'graphite'],['Lens bezel',level-.93,5.18,.64,5.18,'lit'],
  ['Emitter lens '+tag,level-.36,3.92,.96,3.92,'hot']])
   box(emitter,n,[0,Y,r],[w,h,d],m)
 for(const s of pair){
  box(emitter,'Shield',[s*3.72,B+4.68,r],[1.68,3.98,5.79],{wall:'steel',east:'vent',west:'vent'})
  box(emitter,'Cap',[s*3.72,B+6.71,r],[1.49,.31,4.55],'alloy')
 }
 // Four short collector prongs and a violet rim sit below the open beam path.
 for(let j=0;j<4;j++){
  const a=j*90+45
  const lens=(title,rad,cy,w,h,d,paint)=>box(emitter,title,[rad*sin(a),cy,r+rad*cos(a)],[w,h,d],paint,[0,a,0])
  lens('Lens shield',3.32,level-.69,2.56,1.91,1.28,'graphite')
  lens('Lens signal',3.32,level+.35,1.73,.24,.78,'lit')
 }
 const from=P(angle,r,level),to=P(angle,r,bandY)
 const beam=bone('beam_'+tag,swivelBase,from)
 const line=(n,f,w,h,m)=>box(beam,n,[from[0],level+(bandY-level)*f,from[2]],[w,h,w],m)
 line('Laser '+tag,.5,1.94,bandY-level,'laser')
 // Open annular light rings leave a clear gap around the white shaft.
 // They follow the optical axis and scale in height with the beam.
 for(const f of [.145,.795]){
  const radius=f<.5?2.43:2.09
  for(let j=0;j<8;j++){
   const a=j*45
   const q=[from[0]+radius*sin(a),level+(bandY-level)*f,from[2]+radius*cos(a)]
   box(beam,'Confinement rim',q,[2*radius*Math.tan(Math.PI/8)-.074,.355,.36],j%2?'hot':'lit',[0,a,0])
  }
 }
 line('Laser focus',.05,2.73,.57,'hot')
 line('Laser focus',.924,2.44,.46,'hot')
 lasers.push({bone:beam,from,to,rotor:aim,target:g,radius:r,bandY,bandHalfWidth:3.25})
}
deck()
hub()
track()
for(let i=0;i<4;i++){leaf(i);levitate(i)}
outputTerminal()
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
 for(let i=0;i<4;i++){
  const id=String(i+1).padStart(2,'0')
  f.rotations['leaf_'+id]=[R(-(35-leafAngle)*(1-smooth((tick-(3+(i%2)*6))/32))),0,0]
 }
 const dy=(stowed-pivot)*(1-smooth((tick-12)/30))
 f.scales[core]=[1,R(1+dy/(pivot-riserY)),1]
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
// The azimuth track follows yaw only. Each lens stays at the same height.
for(const seq of [frames,materializeFrames,acquireFrames,sunFrames]){
 for(const f of seq){
  f.rotations[swivelBase]=f.rotations[yawName].slice()
  const pitch=maxTilt-f.rotations[receiver][0]
  const Y=pivot+(f.positions?.[yawName]?.[1]||0)/factor
  for(const l of lasers){
   const [,y,z]=l.from
   const end=Y+(l.bandY-pivot)/cos(pitch)+z*Math.tan(pitch*rad)
   if(end<=y)throw Error('Laser length')
   f.scales[l.bone]=[1,R((end-y)/(l.bandY-y)),1]
  }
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
 for(const v of ['radius','bandY','bandHalfWidth'])l[v]=R(l[v]*factor)
}
for(const b of bones)b.origin=phys(b.origin)
for(const q of cubes)for(const field of ['from','to','origin'])q[field]=phys(q[field])
writeFileSync('build/design.json',JSON.stringify({tier,title,width:size,size,height,output,parts,lasers,cubes,bones,frames,materializeFrames,acquireFrames,sunFrames}))
writeFileSync('build/motion.json',JSON.stringify({format_version:'1.8.0',animations}))
console.log(title,size,height,cubes.length,bones.length,'clips',Object.keys(animations).length)
