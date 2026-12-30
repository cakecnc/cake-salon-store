const isKit=()=>state.template==='strip'||state.template==='mix';
function kit(){return cakeJigs.getFixedJig(state.template==='strip'?'vertical-60x275-3':'circle-130-strip-mix')}
function kitCells(){return kit().cells.map(c=>({...c,diameter:c.shape==='circle'?c.width:undefined,x:c.x+c.width/2,y:c.y+c.height/2}))}
function kitLabel(i){return state.template==='strip'?'띠지 '+(i+1)+' · 60×275mm':['윗면 · Ø130mm','짧은 띠 · 50×130mm','긴 띠 1 · 195×50mm','긴 띠 2 · 195×50mm'][i]}
function kitHelp(){return (state.template==='strip'?'세로 3줄':'윗면 1개 · 짧은 띠 1개 · 긴 띠 2개')+' · 외곽 도련 3mm. 띠지 방향은 자동으로 맞추고, 직접 조정하면 같은 사진에 함께 적용돼요.'}
// Compare decoded image axes with each physical die, independent of manual rotation.
// For a square both orientations fit equally well. Legacy layers keep their saved angle.
function stripTurn(layer,cell){
 if(!layer?.autoStrip || cell.shape!=='rectangle')return 0;
 return (layer.imageWidth-layer.imageHeight)*(cell.width-cell.height)<0 ? 90 : 0;
}
function kitTransform(layer,cell){
 const turn=stripTurn(layer,cell);
 return turn ? {...layer,rotation:layer.rotation+turn} : layer;
}
function paintKit(ctx,guides,preview){
 const j=kit(),cells=kitCells(),px=mmToPx(1);
 cells.forEach((c,i)=>{
   const l=getCircleLayer(i),box=j.cells[i];ctx.save();
   ctx.scale(px,px);ctx.translate(box.x,box.y);cakeJigs.clipJigCell(ctx,box,j.clips[i]);ctx.setTransform(1,0,0,1,0,0);
   const x=mmToPx(c.x),y=mmToPx(c.y);
   if(l){const img=preview&&l.previewImage||l.image;
    drawTransformedImage(ctx,x,y,mmToPx(c.width+6),mmToPx(c.height+6),c.shape,img,img.naturalWidth||img.width,img.naturalHeight||img.height,kitTransform(l,c),true)}
   else{ctx.fillStyle=i%2?'#f9eff1':'#f5e1e6';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.fillStyle='#75243f';ctx.font='bold 44px sans-serif';ctx.textAlign='center';ctx.translate(x,y);if(c.height>c.width)ctx.rotate(-Math.PI/2);ctx.fillText(kitLabel(i),0,12)}
   ctx.restore();
 });
 if(guides&&state.showSafeArea)for(const c of cells){ctx.save();ctx.scale(px,px);ctx.strokeStyle='#a13155';ctx.lineWidth=.5;ctx.setLineDash([2,1]);ctx.beginPath();if(c.shape==='circle')ctx.arc(c.x,c.y,c.width/2,0,2*Math.PI);else ctx.rect(c.x-c.width/2,c.y-c.height/2,c.width,c.height);ctx.stroke();ctx.restore()}
}

// Only add ink outside the measured Free circles. The original photo, scale,
// and cut arcs remain in their existing coordinate system.
const ROUND_BLEED_MM = 2;
const bleedTiles = new WeakMap();
const bleedMasks = new Map();

function bleedMask(cell, index) {
  const id = cell.diameter + ':' + index;
  if (bleedMasks.has(id)) return bleedMasks.get(id);
  const { columns, rows } = STANDARD_CIRCLE_JIGS_MM[cell.diameter];
  const x = mmToPx(cell.x), y = mmToPx(cell.y);
  const r = mmToPx(cell.diameter / 2), outer = r + mmToPx(ROUND_BLEED_MM);
  // Share a snapped midpoint when there is less than 4 mm between adjacent cuts.
  function bounds(axis, i, center) {
    const mid = j => Math.round(mmToPx((axis[i] + axis[j]) / 2));
    return [i ? mid(i - 1) : Math.floor(center - outer),
            i + 1 < axis.length ? mid(i + 1) : Math.ceil(center + outer)];
  }
  const [left, right] = bounds(columns, index % columns.length, x);
  const [top, bottom] = bounds(rows, Math.floor(index / columns.length), y);
  const path = new Path2D();
  // Integer spans leave every pixel whose center is inside the cut untouched.
  for (let j = top; j < bottom; j++) {
    const dy = j + 0.5 - y;
    if (Math.abs(dy) >= outer) continue;
    const a = Math.sqrt(outer*outer - dy*dy), b = Math.sqrt(Math.max(0, r*r - dy*dy));
    const start = Math.max(left, Math.round(x - a)), end = Math.min(right, Math.round(x + a));
    const l = Math.round(x - b), h = Math.round(x + b);
    if (start < l) path.rect(start, j, l - start, 1);
    if (end > h) path.rect(h, j, end - h, 1);
  }
  bleedMasks.set(id, path);
  return path;
}

function bleedTile(ctx, cell, layer, preview) {
  const image = preview && layer.previewImage || layer.image;
  const key = [cell.diameter, layer.zoom, layer.fitMode, layer.rotation, layer.offsetXmm,
    layer.offsetYmm, document.getElementById('ccwBackground').value, !!window.cncOfficeTools].join('/');
  const cached = bleedTiles.get(image);
  if (cached?.key === key) return cached.tile;
  const radius = mmToPx(cell.diameter / 2), center = Math.ceil(radius + mmToPx(ROUND_BLEED_MM)) + 1;
  const n = 2*center;
  const tile = document.createElement('canvas');
  tile.width = tile.height = n;
  const g = tile.getContext('2d', { willReadFrequently:true });
  // Read one already rendered disc per unique transform, not the whole A4 sheet.
  g.drawImage(ctx.canvas, mmToPx(cell.x) - center, mmToPx(cell.y) - center, n, n, 0, 0, n, n);
  const data = g.getImageData(0, 0, n, n), px = new Uint32Array(data.data.buffer);
  // Only the boundary colour travels outward. Never stretch a second copy
  // of the artwork or sample the antialiasing against the white page.
  const sourceRadius = radius - 3; // pixels
  for (let j = 0; j < n; j++) {
    const dy = j+0.5-center;
    for (let i = 0; i < n; i++) {
      const dx = i+0.5-center, dist = Math.sqrt(dx*dx + dy*dy);
      if (dist <= radius - 2 || dist > center + 1) continue;
      const scale = sourceRadius / dist;
      px[j*n+i] = px[Math.floor(center + dy*scale)*n + Math.floor(center + dx*scale)];
    }
  }
  g.putImageData(data, 0, 0);
  bleedTiles.set(image, {key,tile});
  return tile;
}

function extendRoundBackground(ctx, cells, preview) {
  cells.forEach((cell, index) => {
    const layer = getCircleLayer(index);
    if (!layer) return;
    const tile = bleedTile(ctx, cell, layer, preview);
    ctx.save();
    ctx.clip(bleedMask(cell,index));
    ctx.drawImage(tile, Math.round(mmToPx(cell.x)) - tile.width/2, Math.round(mmToPx(cell.y)) - tile.height/2);
    ctx.restore();
  });
}
