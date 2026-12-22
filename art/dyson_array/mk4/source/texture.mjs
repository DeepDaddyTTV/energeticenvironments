// DeepTech photovoltaic ceramics and machine finishes. UV dimensions are in pixels.
import {writeFileSync} from 'node:fs'
import {deflateSync,crc32} from 'node:zlib'
function png(pixels) {
 const uint=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
 function chunk(type,data){const a=Buffer.concat([Buffer.from(type),data]);return Buffer.concat([uint(data.length),a,uint(crc32(a))])}
 const raw=Buffer.concat(Array.from({length:256},(_,i)=>Buffer.concat([Buffer.alloc(1),pixels.subarray(i*1024,(i+1)*1024)])))
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([uint(256),uint(256),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))])
}
export function atlas(cubes,tier){
 const [tint,active,hot,edge,steel,panel]=[
  [],[0x9b4117,0xff841a,0xffdd77,0x797c86,0x454853,0xe5dbca],
  [0x12658a,0x1bdcfa,0xc1ffff,0x738595,0x3d4855,0xdce7e8],
  [0x7135ab,0xc152ff,0xf7baff,0x897497,0x493f5a,0xe3dfec],
  [0x9e5115,0xffac22,0xfff7ae,0x887262,0x4d4546,0xefe2cd],
  [0x7722ab,0xc049ff,0xf5b3ff,0x81699a,0x413555,0xdccfee]][tier]
 const dark=tier===5?0x22192e:0x242833,black=0x111522,bright=0xfffbe1
 const bank=new Map(),rgba=Buffer.alloc(256*256*4),mask=Buffer.alloc(256*256*4)
 const solids=['cyan','lit','hot','warm','scarlet','void','violet','photon','amber','dusk','glass','soft','neon','black','bright']
 function tile(m,a,b){
  let w=12,h=12
  if(m.startsWith('pv_')){
   const [,n,k]=m.split('_');w=+n*(tier===2||tier===3?48:tier===4?28:18);h=+k*(tier===2?48:tier===3?36:tier===4?28:18)
  }else if(m==='deck')w=h=40
  else if(['pin','display','hatch','crest','target'].includes(m))w=h=16
  else if(solids.includes(m))w=h=4
  else if(a/b>3){w=20;h=5}else if(b/a>3){h=20;w=5}
  else if(a/b>1.55){w=16;h=9}else if(b/a>1.55){h=16;w=9}
  const key=m+'-'+w+'x'+h
  if(!bank.has(key))bank.set(key,{m,uv:[0,0,w,h]})
  return bank.get(key).uv
 }
 for(const c of cubes){
  const [x,y,z]=c.to.map((n,i)=>n-c.from[i]),f=c.paint
  c.uv={}
  for(const [name,[w,h]] of Object.entries({up:[x,z],down:[x,z],north:[x,y],south:[x,y],east:[z,y],west:[z,y]})){
   let m=typeof f==='string'?f:f[name]||f.wall
   if(!m)throw Error(c.name+' '+name)
   c.uv[name]=tile(m,w,h)
  }
 }
 let u=1,v=1,r=0
 const entries=[...bank.values()].sort((a,b)=>b.uv[3]-a.uv[3]||b.uv[2]-a.uv[2])
 for(const {m,uv} of entries){
  const [,,w,h]=uv
  if(u+w>=256){if(tier===4){if(v===1){u=115;v=43}else{v+=r+2;u=115}}else{v+=r+2;u=1;r=0}r=0}
  if(v+h>=256)throw Error('Atlas overflow '+m+' '+v)
  uv[0]=u;uv[1]=v;r=Math.max(h,r)
  for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++){
   const x=Math.min(w-1,Math.max(0,i)),y=Math.min(h-1,Math.max(0,j)),k=4*(u+i+(v+j)*256)
   const dx=Math.min(x,w-x-1),dy=Math.min(y,h-y-1),d=Math.min(dx,dy),a=Math.abs(2*x-w+1),b=Math.abs(2*y-h+1)
   const grain=((x*47+y*71+x*y*37)%11)-5,litSide=x===0||y===0
   function col(s,p=0,e=0){
    const rgb=[16,8,0].map(sh=>Math.max(0,Math.min(255,((s>>sh)&255)+p)))
    rgba.set([...rgb,255],k);if(e)mask.set([...rgb,e],k)
   }
   const glow=(s,e=255)=>col(s,0,e),edgeLight=(base,s=24)=>col(base,d?grain:litSide?s:-s)
   if(m.startsWith('pv_')){
    if(tier===4){
    // Both halves share this one uninterrupted, mirror-symmetric 4 by 8 print.
    const side=28,xx=Math.min(x,w-1-x),sx=xx%side,sy=y%side
    const px=Math.min(sx,side-sx),py=Math.min(sy,side-sy),near=px+py
    const lane=Math.floor(xx/side),row=Math.floor(y/side)
    const bias=[0,5,-6,3,-2,6,-3,1][(row+3*lane)%8]
    const glint=(xx+Math.floor(y*.74)+33)%109, sky=glint<2?24:glint<6?16:glint<15?9:glint===18?12:glint>99?3:0
    const grain=((Math.floor((xx+y)/6)*5+Math.floor((3*xx-y+300)/8)*13)%9)-4
    const shimmer=bias+sky+grain+(sy%3===1?10:0)
    const spine=w/2-1-xx
    if(spine<1)glow(py<2?0xfff6c8:0xffbc39,136)
    else if(spine<2)col(0x784b25)
    else if(near<2)col(0xffdfa5)
    else if(near===2)col(0xe8a249)
    else if(near===3)col(0x091441)
    else if(py===0&&y%56===0)col(0xc9dcff)
    else if(!px||!py)col(0x7f9fdf)
    else if(px===1||py===1)col(0x081d63)
    else if(sx===7||sx===14||sx===21)col(py<4?0x9ebcff:0x294fb5,shimmer)
    else if(px===2||py===2)col(0x1e45ad,shimmer)
    else col(0x0c2e92,shimmer+(sx>14?4:0))
    continue
    }
    if(tier===2||tier===3){
     // Each T2 bank prints two columns and four rows under a single continuous cover.
     const rowHeight=h/4, mid=w/(tier===3?4:2)
     const row=Math.floor(y/rowHeight),colIndex=Math.floor(x/mid)
     const s=x%mid,t=y%rowHeight,ex=Math.min(s,mid-s),ez=Math.min(t,rowHeight-t)
     const group=y%(2*rowHeight),split=Math.min(group,rowHeight*2-group)
     const blue=tier===4?0x103196:tier===3?0x192f93:0x0b338e, trace=tier===4?0x88a4eb:0x81acdc
     const level=[1,-5,4,-2,-6,6,0,-4][(row+colIndex*3)%8]
     const finger=tier===2||tier===3?(s+4)%8:(s+4)%Math.round(mid/4), stripe=(x+Math.floor(y*.7)+9)%106
     const flare=stripe<3?26:stripe<10?15:stripe<20?11:stripe<26?7:stripe===31?13:stripe>94?3:0
     const crystal=(Math.floor((x+2*y)/11)*7+Math.floor((2*x-y+300)/7)*19)%11-5
     if(tier===2||tier===3){
      // Printed silver grid, corner contacts, metallization fingers, and a continuous film glint.
      const gap=Math.min(ex,ez), corner=ex+ez
      if(corner<=2)col(0xb4f3ff)
      else if(corner<5)col(corner===3?0x51a4e5:0x112655)
      else if(ex===0||ez===0)col(0xaac7ef)
      else if(gap===1)col((s===1||t===1)?0x577ec2:0x4063a1)
      else if(corner<8)col(corner===7?0x4979c6:0x0c1b44)
      else if(gap===2)col(0x0b225c)
      else if(finger===0&&ez<6)col(0x92d8fd)
      else if(finger===0)col(blue,33+level+flare)
      else if(gap===3)col(blue,level+flare+((s===3||t===3)?28:-12))
      else col(blue,level+flare+crystal+(t%3===1?13:0)+(s<mid*.5?3:-3))
      continue
     }
     if(split<=3&&y>3&&y<h-4){
      if(ex<=2)col(tier===2?0x8af4ff:0xffcb54)
      else col(split<=1?(tier===4?0xe0dfdf:0xaccaed):split===2?0x334c7b:0x102145)
     }
     else if(ex+ez<3)col(ex+ez<=1?0xe9efff:0x91b1de)
     else if(ex+ez===3)col(0x0b1949)
     else if(s===0||t===0)col(trace,20)
     else if(ex===1||ez===1)col(trace,-32)
     else if(ex===2||ez===2)col(s===2||t===2?0x2546a0:0x0b1b59)
     else if(finger===0&&ez<=3)col(tier===4?0xffdb84:0xc4e4ff)
     else if(finger===0)col(blue,25+flare)
     else col(blue,level+flare+crystal+(t%3===1?12:0)+(s<mid*.5?2:-1))
     continue
    }
    // The silver print sits beneath continuous blue glass. No geometry per cell.
    const sx=x%18,sy=y%18,c=Math.floor(x/18),q=Math.floor(y/18),sx1=Math.min(sx,18-sx),sy1=Math.min(sy,18-sy)
    const blue=[0,0x102678,0x0c307e,0x172a88,0x0b3096,0x1e1888][tier]
    const trace=[0,0x8d9cce,0x789bd8,0x949de4,0x8eadea,0xa39de8][tier]
    const shift=((c*19+q*29+q*c*7+tier)%9-4)*2
    const band=(x+Math.floor(y*.74)+7*tier)%88
    const glint=band<2?24:band<8?15:band<18?9:band===20?13:band>=71?5:0
    const facet=(Math.floor((x+y)/6)*7+Math.floor((2*x-y+300)/8)*11)%9-4
    if(!sx&&!sy)col(0xe1ecff)
    else if(sx1+sy1<=1)col(tier===4?0xffcf7f:0xbaccee)
    else if(sx1+sy1===2)col(0x04133d)
    else if(!sx||!sy)col(trace,sx===0?-8:-31)
    else if(sy1===1&&(sx===5||sx===13))col(tier===4?0xf8ca7e:0xc8dcff)
    else if(sx===5||sx===13)col(trace,-72+Math.floor(glint*.56)+shift)
    else if(sy===1||sx===1)col(blue,20+shift+glint)
    else if(sx===17||sy===17)col(blue,-14+shift)
    else col(blue,shift+glint+facet+(sy%3===0?11:0)+(sx>=6&&sx<=12?-1:1))
    continue
   }
   switch(m){
    case 'laminate':{
     if(!dy)col(y?0x0b153b:0x3954ab)
     else if(dx===1&&dy===1)col(0x899ad2)
     else col(0x152879,grain+(y%3===0?12:0))
     break}
    case 'lit':glow(active);break
    case 'cyan':glow(0x66eaff);break
    case 'soft':glow(tint,118);break
    case 'hot':glow(hot);break
    case 'warm':glow(0xffb53b);break
    case 'bright':glow(bright);break
    case 'amber':glow(0xff8217);break
    case 'scarlet':glow(0xff2936);break
    case 'violet':glow(0x883aff);break
    case 'photon':glow(0xff75ff);break
    case 'void':col(0x060212);break
    case 'dusk':col(0x2c0e56);break
    case 'black':col(black);break
    case 'glass':col(0x171b46);break
    case 'neon':glow(dx<=0?active:hot);break
    case 'deck':{
      const fx=x%20,fy=y%20,wear=grain*1.4+((x*13+y*53)%9)-5
      if(!fx||!fy)col(0x393744,grain)
      else if(fx===1||fy===1)col(0x797981,grain)
      else if((fx===3||fx===17)&&(fy===3||fy===17))col(0x343441)
      else if(fx>=12&&fx<=15&&fy===16)col(0x484958)
      else col([0x626370,0x696977,0x5d5e69,0x686975][(x>19?1:0)+(y>19?2:0)],Math.round(wear));break}
    case 'pin':{
     const n=Math.max(a,b,(a+b)*.71)
     if(n<3.5)glow(hot);else if(n<6)col(tint)
     else if(n<8)col(black);else if(n<11)col(edge)
     else if(n<14)col(steel);else col(dark);break}
    case 'target':case 'hatch':case 'display':case 'crest':{
     if(!d)edgeLight(edge)
     else if(d===1)col(dark)
     else if(m==='display'){
      if(d===2)col(tint);else if(b<=3&&a<=7)glow(x%4?active:hot)
      else col(black)
     }else if(m==='hatch'){
      if(d===2)col(steel)
      else if(dx===dy&&dx===3)col(edge)
      else if(a<=7&&b<=5)col(y%2?black:steel)
      else col(dark)
     }else if(Math.abs(a-b)<2&&a<8||a+b<=6)glow(hot)
     else if(Math.abs(Math.max(a,b)-9)<2)glow(active)
     else col(black);break}
    case 'chrome':col([0x61606f,0x858998,0xd8dce4,0xf1f4f9,0xbcbecb,0x676e7c,0x474657,0x91939e][Math.floor(8*x/w)],grain);break
    case 'hazard':if(!d)col(dark);else col((x+y)%8<4?0xe8a02a:0x23222b);break
    case 'vent':if(!d)edgeLight(steel);else if(d===1)col(dark);else col((w>h?x:y)%3?black:edge);break
    case 'rail':case 'ceramic':case 'alloy':case 'steel':case 'graphite':case 'gold':case 'trim':case 'accent':case 'copper':case 'foot':{
     const base={rail:0x999ba7,ceramic:panel,alloy:0xbfc1ce,steel,graphite:dark,gold:0xe39c38,trim:edge,accent:tint,copper:0xb76732,foot:0x393846}[m]
     if(!d)edgeLight(base,m==='graphite'?14:23)
     else if(dx===2&&dy===2&&w>=8&&h>=8)col(m==='graphite'?edge:dark)
     else if(m==='foot'&&dy===2)col(dark)
     else if(m==='steel'&&dx===2&&dy>3)col(dark)
     else if((m==='rail'||m==='ceramic')&&y===h-3&&dx>3)col(0x92909d)
     else col(base,grain)
     break}
    default:throw Error('Unknown paint '+m)
   }
  }
  u+=w+2
 }
 // Slice the UV rectangle for a tapered or curved panel without breaking grid lines.
 for(const c of cubes)if(c.window){
  const [x,y,w,h]=c.uv.up,[a,b,d,e]=c.window
  c.uv.up=[x+a*w,y+b*h,(d-a)*w,(e-b)*h].map(v=>Math.round(v*1e6)/1e6)
  delete c.window
 }
 writeFileSync('assets/solar_array.png',png(rgba))
 writeFileSync('assets/solar_array_emissive.png',png(mask))
 writeFileSync('build/tiles.json',JSON.stringify(Object.fromEntries(bank)))
 console.log(bank.size,'patches, last row',v+r)
}
