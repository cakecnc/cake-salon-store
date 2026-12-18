// Use the most common edge colour family, then an actual edge pixel
// closest to its mean. Sample the visible outline, not the central artwork.
function sheetEdgeColor(image) {
  const {data, width:w, height:h}=image, groups=new Map();
  let best=[];
  function scan(x,y,dx,dy) {
    while (x>=0 && x<w && y>=0 && y<h) {
      const i=4*(y*w+x);
      if (data[i+3]>=245) {
        const key=(data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4);
        if (!groups.has(key)) groups.set(key,[]);
        const list=groups.get(key);
        list.push(i);
        if (list.length>best.length) best=list;
        break;
      }
      x+=dx;y+=dy;
    }
  }
  for(let y=0;y<h;y++){scan(0,y,1,0);scan(w-1,y,-1,0);}
  for(let x=0;x<w;x++){scan(x,0,0,1);scan(x,h-1,0,-1);}
  if(!best.length)throw Error('배경색을 찾지 못했습니다. 원본 유지를 선택하거나 사진을 확인하세요.');
  const mean=[0,1,2].map(k=>best.reduce((sum,i)=>sum+data[i+k],0)/best.length);
  let nearest=Infinity, chosen=best[0];
  for(const i of best){
    const distance=(data[i]-mean[0])**2+(data[i+1]-mean[1])**2+(data[i+2]-mean[2])**2;
    if(distance<nearest){nearest=distance;chosen=i;}
  }
  return 'rgb('+Array.from(data.subarray(chosen,chosen+3)).join(',')+')';
}
