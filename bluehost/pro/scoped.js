const textKeys=['text','textSize','textColor','textY',...Object.keys(TEXT_DEFAULTS)];
const lettering=d=>Object.fromEntries(textKeys.map(k=>[k,d[k]]));
let textSlots=[];
$('textTarget').addEventListener('change',()=>{
  if(!projectBusy&&!pending)select(Number($('textTarget').value));
});
$('copyTextAll').addEventListener('click',()=>{
  if(projectBusy||pending||dirty||designInvalid||!current)return;
  if(current.cells.length>1 && !confirm(
    String(selected+1)+'번 칸의 문구와 서식으로 모든 칸을 덮어쓸까요? 사진과 이름 목록은 유지됩니다.'
  ))return;
  checkpoint();
  const source=lettering(design());
  textSlots=current.cells.map(()=>({...source}));
  draw($('preview'));updateButtons();
  status('전체에 적용했습니다. 이후 수정은 선택한 칸에만 적용됩니다.');
});
