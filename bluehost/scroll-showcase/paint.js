// All coordinates use a 780 × 700 drawing area. No frame loop while idle.
function painter(canvas) {
const g=canvas.getContext('2d'), P=Math.PI
const clamp=x=>Math.max(0,Math.min(x,1))
const curve=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const lerp=(a,b,p)=>a+(b-a)*p
function segment(x,y,xx,yy,col,w=1){
 g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke()
}
function disc(x,y,rx,ry,color,stroke,w=1){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*P)
 if(color){g.fillStyle=color;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
}
function pill(x,y,w,h,col,bord,r=h/2){
 g.beginPath();g.roundRect(x,y,w,h,r)
 if(col){g.fillStyle=col;g.fill()}
 if(bord){g.lineWidth=1.35;g.strokeStyle=bord;g.stroke()}
}
function grad(x,y,xx,yy,colors){
 const a=g.createLinearGradient(x,y,xx,yy)
 colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a
}
function glint(x,y,size,co){
 g.save();g.translate(x,y);g.beginPath()
 for(let i=0;i<4;i++){g.moveTo(0,-size);g.quadraticCurveTo(.08*size,-.1*size,.76*size,0);g.lineTo(0,0);g.fillStyle=co;g.fill();g.rotate(P/2)}
 g.restore()
}
function shadow(x,y,w,h,a){
 g.save();g.translate(x,y);g.scale(w,h)
 const rad=g.createRadialGradient(0,0,.08,0,0,1);rad.addColorStop(0,'rgba(25,0,5,'+a+')');rad.addColorStop(1,'rgba(25,0,5,0)')
 disc(0,0,1,1,rad);g.restore()
}
const metal=['#a66630','#ffedb0','#cf9157','#fff3c6','#e0a569','#924b2c','#edbe77','#ffdf99','#914928']
function barrel(x,y,r,ry,h,co){
 g.fillStyle=co;g.beginPath();g.ellipse(x,y,r,ry,0,P,0,true);g.lineTo(x+r,y+h);g.ellipse(x,y+h,r,ry,0,0,P);g.closePath();g.fill()
}
function stand(x,y,tilt,reveal){
 const rise=curve(.235,.43,reveal),dy=355*(1-rise);y+=dy
 g.save();g.globalAlpha=rise*rise
 shadow(x,y+229,358,63,.62)
 const a=grad(x-150,0,x+150,0,metal)
 barrel(x,y+194,146,146*tilt*.57,10,a)
 disc(x,y+194,146,146*tilt*.57,'#ead3ae','#fff0c8',1.6)
 barrel(x,y+194,138,138*tilt*.57,3,a)
 g.fillStyle=grad(x-77,0,x+77,0,metal);g.beginPath()
 g.moveTo(x-133,y+195);g.bezierCurveTo(x-25,y+182,x-13,y+103,x-75,y+70)
 g.lineTo(x+75,y+70);g.bezierCurveTo(x+13,y+103,x+25,y+182,x+133,y+195)
 g.quadraticCurveTo(x,y+258,x-133,y+195);g.fill()
 barrel(x,y+16,334,334*tilt,8,grad(x-334,y,x+334,y,metal))
 barrel(x,y,334,334*tilt,17,grad(x-334,y,x+334,y,['#b68462','#fff4d9','#e5c4a0','#fff4de','#c49978']))
 disc(x,y,334,334*tilt,grad(x-245,y-130,x+224,y+150,['#fbf7ef','#f1e2d0','#f7ecdd','#ebd4bd']),'#ffd6a3',2)
 disc(x,y,321,321*tilt,null,'#c58b58',1.5)
 shadow(x+7,y+10,314,314*tilt,.63)
 g.restore()
 return dy
}
function wrapTexture(sheet){
 // Sample the print on the tangent of a 130 mm cylinder. The visible front is just over one long strip.
 const t=Object.assign(document.createElement('canvas'),{width:528,height:182}),q=t.getContext('2d'),mm=sheet.width/210,mmY=sheet.height/297
 for(let i=0;i<528;i++){
  const u=65*Math.asin((i+.5-264)/264)
  let mmX=((97.5+u)%195+195)%195
  const dx=65*(Math.asin((i+1-264)/264)-Math.asin((i-264)/264))
  q.drawImage(sheet,(7.5+Math.max(0,mmX-dx/2))*mm,148*mmY,dx*mm,50*mmY,i,0,1,182)
 }
 return t
}
function cake(sheet,band,p){
 const lift=curve(.211,.448,p),drop=curve(.414,.58,p),w=curve(.575,.868,p)
 const x=1002,r=264,y=512,tilt=.535+.054*curve(.76,.992,p)
 const height=(2*r*50/130)*Math.sqrt(1-tilt*tilt),dy=stand(x,y,tilt,p),ty=y-height+dy
 const alpha=curve(.235,.425,p)
 if(alpha>0){
  g.save();g.globalAlpha=alpha
  barrel(x,ty,r,r*tilt,height,grad(x-r,ty,x+r,ty,['#cfad92','#fff4db','#f6e3c9','#e8c9ad','#cea483','#af8165']))
  disc(x,ty,r,r*tilt,grad(x-r,ty-100,x+r,ty+140,['#fff9ec','#faebd4','#fae1c3']),'#ffead5',1.4)
  for(let j=1;j<26;j++){
   g.beginPath();g.ellipse(x,ty+height*j/26,r,r*tilt,0,.01,P-.01)
   g.lineWidth=1.3;g.strokeStyle=j%2?'#fff8ef40':'#9c664418';g.stroke()
  }
  g.globalAlpha=alpha*(.05+.12*drop);disc(x,ty+2,r-2,(r-2)*tilt,'#986144')
  g.globalAlpha=alpha;g.restore()
 }
 // The printed A4 sheet and top disc share the same coordinate system.
 const z=curve(-.115,.124,p),pageW=410,pageH=pageW*297/210
 const px=x-pageW/2,py=151+90*(1-z)-42*lift
 const pageAlpha=1-curve(.217,.333,p)
 if(pageAlpha>0){
  g.save();g.globalAlpha=pageAlpha;g.shadowColor='#16011294';g.shadowBlur=43;g.shadowOffsetY=22
  pill(px,py,pageW,pageH,'white',null,4);g.shadowColor='transparent'
  g.drawImage(sheet,px,py,pageW,pageH);g.restore()
 }
 if(p>.211){
  const tx=lerp(px+pageW*73/210,x,lift)
  const topY=lerp(py+pageW*73/210,255,lift)+drop*(y-height-255)
  const radius=lerp(pageW*65/210,r-1.8,lift),ht=radius*lerp(1,tilt,lift)
  g.save()
  if(drop<1){g.shadowColor='#38150f52';g.shadowOffsetY=12*(1-drop);g.shadowBlur=24*(1-drop)}
  disc(tx,topY+1.4,radius,ht,'#f1cf98');g.shadowColor='transparent'
  disc(tx,topY,radius,ht,'#341b26');g.clip()
  g.drawImage(sheet,8*sheet.width/210,8*sheet.height/297,130*sheet.width/210,130*sheet.height/297,tx-radius,topY-ht,2*radius,2*ht)
  g.restore();disc(tx,topY,radius,ht,null,'#e5b373',1.4)
 }
 if(w>0){
  const q=clamp(.5-.5*Math.cos(P*w)),end=Math.round(528*q)
  for(let i=0;i<end;i++){
   const u=(i+.5-r)/r, yy=ty+r*tilt*Math.sqrt(Math.max(0,1-u*u))
   g.drawImage(band,i,0,1,182,x-r+i,yy,1.02,height)
  }
  g.save();g.beginPath();g.rect(x-r,ty,end,height+r*tilt);g.clip()
  barrel(x,ty,r,r*tilt,height,grad(x-r,0,x+r,0,['#26041677','#fff9f318','#fff3d615','#46132109','#210c2555','#18071299']))
  for(const base of [ty+1,ty+height-1]){
   g.beginPath();g.ellipse(x,base,r,r*tilt,0,0,P);g.strokeStyle='#f8d399';g.lineWidth=1.85;g.stroke()
  }
  g.restore()
  if(end>0&&end<526){
   const yy=ty+Math.sqrt(r*r-(end-r)**2)*tilt
   segment(x-r+end,yy,x-r+end,yy+height,'#fff1ce',1.9)
   glint(x-r+end,yy+height*.3,11,'#fff4cd')
  }
 }
}

// Paint the base tray once per product. Only the moving toppers need new frames.
const palettes=[['#f9b8b7','#d56874'],['#b8d5ba','#519c86'],['#f5dd95','#bc8656'],['#dcc2ef','#976596']]
function tray(mac) {
 const plate=Object.assign(document.createElement('canvas'),{width:1092,height:980})
 const c=plate.getContext('2d')
 c.scale(1.4,1.4)
 function box(x,y,w,h,r,fill) {
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
 }
 function dot(x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,2*P);c.fillStyle=fill;c.fill()
 }
 const cols=mac?5:3,rows=mac?7:4, size=mac?85:146
 const w=cols*size+48,h=rows*size+48,px=(780-w)/2,py=(700-h)/2
 c.shadowColor='#1c020d9a';c.shadowOffsetY=17;c.shadowBlur=28
 box(px,py+7,w,h,18,'#ad7049')
 c.shadowColor='transparent'
 const rim=c.createLinearGradient(px,py,px+w,py+h)
 metal.forEach((v,i)=>rim.addColorStop(i/(metal.length-1),v))
 box(px,py,w,h,18,rim)
 box(px+6,py+6,w-12,h-12,15,'#571729')
 box(px+10,py+10,w-20,h-20,14,'#ffefdb')
 box(px+16,py+16,w-32,h-32,11,'#edd4b8')
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++) {
  const x=390+(i-(cols-1)/2)*size,y=350+(j-(rows-1)/2)*size-3,r=size*.454
  const [light,dark]=mac?palettes[(i+j)%4]:['#ffd28b','#b25a25']
  c.shadowColor='#43100369';c.shadowOffsetY=6;c.shadowBlur=8
  dot(x,y+5,r,dark);c.shadowColor='transparent'
  if(mac)dot(x,y+3,r,'#fff2ce')
  const shell=c.createRadialGradient(x-r*.3,y-r*.3,r*.14,x,y,r)
  shell.addColorStop(0,'#fff8ed');shell.addColorStop(.76,light);shell.addColorStop(1,dark)
  dot(x,y,r,shell)
  for(let k=0;k<144;k++){
   const a=k*2.39996+i, rr=r*(.74+.26*((k*71+j)%139)/139)
   dot(x+Math.cos(a)*rr,y+Math.sin(a)*rr,r*(.009+(k%5)*.004),k%2?'#74371231':'#fff6e36e')
  }
 }
 return plate
}
const trays=[]
function rounds(tex,mac,t) {
 const cols=mac?5:3,rows=mac?7:4,cell=mac?85:146, start=mac?79:129
 const mix=curve(.1,.62,t), fade=curve(.14,.42,t)
 const width=420,height=594
 if(fade>0) {
  g.save()
  g.globalAlpha=fade
  if(!trays[+mac])trays[+mac]=tray(mac)
  g.drawImage(trays[+mac],0,(1-fade)*108,780,700)
  g.restore()
 }
 if(fade<1){
  g.save();g.globalAlpha=1-fade
  g.shadowColor='#23020c66';g.shadowBlur=32;g.shadowOffsetY=18
  pill(390-width/2,53-92*mix,width,height,'#fffbf2',null,5)
  g.shadowColor='transparent'
  for(let i=0;i<4;i++){
   const x=195+(i%2)*390,y=69+Math.floor(i/2)*562-92*mix
   segment(x-6,y,x+6,y,'#a07952');segment(x,y-6,x,y+6,'#a07952')
  }
  g.restore()
 }
 for(let n=cols*rows-1;n>=0;n--){
  const i=n%cols,j=Math.floor(n/cols), delay=.45*n/(cols*rows-1)
  const move=curve(.13+delay,.52+delay,t),lift=Math.sin(P*move)
  const x=390+(i-(cols-1)/2)*lerp(start,cell,move)+lift*(i-(cols-1)/2)*10
  const y=350+(j-(rows-1)/2)*lerp(start,cell,move)-move*3-lift*(mac?38:64)
  const radius=lerp(mac?35:55,cell*.347,move)*(1+.08*lift)
  g.save()
  g.shadowColor='#3b150950';g.shadowBlur=2+9*lift;g.shadowOffsetY=2+13*lift
  disc(x,y,radius,radius,'#fffdf6');g.shadowColor='transparent'
  g.clip();g.drawImage(tex,x-radius,y-radius,2*radius,2*radius);g.restore()
 }
}
function photoStack(images,t) {
 for(let i=0;i<3;i++){
  const enter=i?curve(.09+(i-1)*.49,.47+(i-1)*.49,t):1
  if(!enter)continue
  const behind=i<2?curve(.09+i*.49,.47+i*.49,t):0
  const im=images[i], w= Math.min(616,566*im.width/im.height), h=w*im.height/im.width
  g.save();g.translate(390+(i===1?30:-30)*behind,342+(1-enter)*720-18*behind)
  g.rotate(((i-1)*.025)+(i===1?.09:-.09)*behind+.06*(1-enter))
  g.scale(1-.08*behind,1-.08*behind)
  g.shadowColor='#21010b85';g.shadowOffsetY=16;g.shadowBlur=30
  pill(-w/2-11,-h/2-11,w+22,h+22,'#fff3dc',null,9)
  g.shadowColor='transparent'
  g.drawImage(im,-w/2,-h/2,w,h);g.restore()
 }
}
let band
return function render(which,images,t){
 const k=canvas.width/780
 g.setTransform(k,0,0,k,0,0)
 g.clearRect(0,0,780,700)
 if(which===2){
  if(!band)band=wrapTexture(images[0])
  g.translate(-612,-90);cake(images[0],band,t)
 }else if(which<2)rounds(images[0],which===1,t)
 else photoStack(images,t)
}
}
