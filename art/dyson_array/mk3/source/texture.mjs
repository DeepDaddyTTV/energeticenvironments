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

  if(m==='matrix'){w=h=32}
  else if(m.startsWith('pv_')){const [,n,k]=m.split('_');w=+n*18;h=+k*18}
  else if(m.startsWith('plasma')){w=24;h=10}
  else if(m==='disk'){w=38;h=14}
  else if(m==='laser'){w=12;h=16}
  else if(m==='deck')w=h=40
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
  if(u+w>=256){v+=r+2;u=1;r=0}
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
   if(m.startsWith('plasma')){
    const lane=+m.slice(6)
    const hash=(x,y)=>{const z=Math.sin(x*19.23+y*41.65+tier*32.5+lane*1.7)*2048;return z-Math.floor(z)}
    const X=x+5*lane,Y=y+lane*7
    const wave=Math.sin(X*.27+Math.sin(Y*.49))+Math.sin(X*.43-Y*.21)+.63*Math.cos(X*.26+Y*.57)
    const lava=[0x8f0a01,0xbb1601,0xe23701,0xfd4b01,0xff8202,0xffb415,0xffe750,0xfffbd8]
    const jewel=[[],[0x8b0d00,0xb32109,0xe62f02,0xfa5101,0xff7602,0xffbf12,0xffdc43,0xffed8a],[0x002573,0x0032a5,0x005bc8,0x007ad1,0x00aff5,0x0dedff,0x89faff,0xecffff],[0x430183,0x5b08b2,0x7a0eb5,0x9613da,0xc62bee,0xfc54ff,0xff92ff,0xffd0ff],lava][tier]
    const heat=tier===4?wave*1.32+2.83+hash(x,y)*1.41-.7:wave*.81+1.81+.38*hash(x,y)
    const flare=Math.abs(Math.sin((Y+2*Math.cos(X*.28))*.44)+Math.sin((x+Math.sin(Y*.83))*.29))
    const N=hash(y+31,x-5)>(tier===4?.976:.995)?7:flare<(tier===4?.085:.028)?6:Math.min(7,Math.max(0,Math.floor(heat)))
    glow(jewel[N],Math.min(255,136+N*18))
    continue
   }
   if(m==='disk'){
    const off=Math.floor(1.4*Math.cos((x+1.2*y)*.38)+.73*Math.sin(x*.46))
    const seq=[0x450c68,0x72168e,0xdc3897,0x8726a2,0x970a62,0xea5e97,0xc71762,0x97265a,0xff80af,0xfe59a1,0xe045be,0x61178d,0x812196,0x370a54,0x330849,0x4c1462]
    glow(seq[(y+off+16)%16],205);continue
   }
   if(m==='laser'){
    const core=dx>=3
    glow(core?bright:dx===2?hot:dx?active:0xa43fff,core?255:dx?216:136);continue
   }

   if(m.startsWith('pv_')){
    // The silver print sits beneath continuous blue glass. No geometry per cell.
    const sx=x%18,sy=y%18,c=Math.floor(x/18),q=Math.floor(y/18),sx1=Math.min(sx,18-sx),sy1=Math.min(sy,18-sy)
    const blue=[0,0x102678,0x0c307e,(m==='pv_6_6'?0x0c3691:0x24269c),0x0b3096,(m==='pv_2_3'?0x153e99:m==='pv_3_4'?0x2f2196:0x451b88)][tier]
    const trace=[0,0x8d9cce,0x789bd8,0x91c3ea,0x8eadea,0xc0a8ff][tier]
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
    case 'coil':glow(y%4===0?0x34255a:y%4===1?0x7034c9:y%4===2?0xe570ff:0x39cfee);break
    case 'matrix':{
     const r=a+b, diagonal=Math.abs(a-b)
     const p=grain+((x+y)%4)*5
     if(!d)glow(0xab66ff)
     else if(d===1)glow(0xf6e5ff)
     else if(r<6||r===24||diagonal<2&&d<6)glow(0xe0ffff)
     else if(r<=10)glow(0x33f4ff)
     else if(r<=15)glow(0x078ff0)
     else if(r<=18||r===28)glow(0xcd6aff)
     else col(d<4?0x9b22f1:r<27?0x7926d9:0x5315b3,p,215)
     break}
    case 'vacuum':col(0x05010c,grain*.33);break
    case 'umbra':col(0x10061c,grain*.33);break
    case 'dawn':glow(0xff60a4);break
    case 'magenta':glow(0xae24ff);break
    case 'light':glow(0xfff5ff);break
    case 'helium':glow(0xff5918);break
    case 'tide':glow(0x4297ff);break
    case 'laser_iris':glow(dx>3?0xfbf3ff:dx>1?0x987aff:0x6338ed);break
    case 'laser_blue':glow(dx>3?0xe7ffff:dx>1?0x5fe9ff:0x2265db);break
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
      else col([0x404056,0x48475e,0x373749,0x424257][(x>19?1:0)+(y>19?2:0)],Math.round(wear));break}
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
 writeFileSync('assets/dyson_array.png',png(rgba))
 writeFileSync('assets/dyson_array_emissive.png',png(mask))
 writeFileSync('build/tiles.json',JSON.stringify(Object.fromEntries(bank)))
 console.log(bank.size,'patches, last row',v+r)
}
