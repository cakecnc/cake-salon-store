const isKit=()=>state.template==='strip'||state.template==='mix';
function kit(){return cakeJigs.getFixedJig(state.template==='strip'?'vertical-60x275-3':'circle-130-strip-mix')}
function kitCells(){return kit().cells.map(c=>({...c,diameter:c.shape==='circle'?c.width:undefined,x:c.x+c.width/2,y:c.y+c.height/2}))}
function kitLabel(i){return state.template==='strip'?'띠지 '+(i+1)+' · 60×275mm':['윗면 · Ø130mm','짧은 띠 · 130×50mm','긴 띠 1 · 195×50mm','긴 띠 2 · 195×50mm'][i]}
function kitHelp(){return (state.template==='strip'?'세로 3줄 · 가로 도안은 90° 회전하세요.':'윗면 1개 · 짧은 띠 1개 · 긴 띠 2개')+' · 외곽 도련 3mm. 같은 사진을 쓰는 칸은 함께 조정됩니다.'}
function paintKit(ctx,guides,preview){
 const j=kit(),cells=kitCells(),px=mmToPx(1);
 cells.forEach((c,i)=>{
   const l=getCircleLayer(i),box=j.cells[i];ctx.save();
   ctx.scale(px,px);ctx.translate(box.x,box.y);cakeJigs.clipJigCell(ctx,box,j.clips[i]);ctx.setTransform(1,0,0,1,0,0);
   const x=mmToPx(c.x),y=mmToPx(c.y);
   if(l){const img=preview&&l.previewImage||l.image;
    drawTransformedImage(ctx,x,y,mmToPx(c.width+6),mmToPx(c.height+6),c.shape,img,img.naturalWidth||img.width,img.naturalHeight||img.height,l,true)}
   else{ctx.fillStyle=i%2?'#f9eff1':'#f5e1e6';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.fillStyle='#75243f';ctx.font='bold 44px sans-serif';ctx.textAlign='center';ctx.translate(x,y);if(c.height>c.width)ctx.rotate(-Math.PI/2);ctx.fillText(kitLabel(i),0,12)}
   ctx.restore();
 });
 if(guides&&state.showSafeArea)for(const c of cells){ctx.save();ctx.scale(px,px);ctx.strokeStyle='#a13155';ctx.lineWidth=.5;ctx.setLineDash([2,1]);ctx.beginPath();if(c.shape==='circle')ctx.arc(c.x,c.y,c.width/2,0,2*Math.PI);else ctx.rect(c.x-c.width/2,c.y-c.height/2,c.width,c.height);ctx.stroke();ctx.restore()}
}
