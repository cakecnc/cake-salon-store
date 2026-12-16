// Fields are ordered by cookie, macaron, cake, coffee, cocktail, candy, cotton candy.
const languages = {
  ko: {
    heading: "아이싱시트 한 장으로",
    choices: ["쿠키","마카롱","케이크","커피","칵테일","캔디","솜사탕"],
    titles: ["감사를 담은 쿠키","여우 마카롱 선물 세트","생일 케이크의 윗면과 옆면","커피 위에 쓰는 한마디","건배를 위한 칵테일","마음을 전하는 캔디","표정이 있는 솜사탕"],
    body: [
      "55mm 원형 시트 12개를 쿠키에 하나씩 올려요.",
      "35mm 원형 시트 35개로 마카롱을 꾸며요.",
      "130mm 원형 한 장과 띠지 세 장으로 둘러요.",
      "컵 안쪽 지름과 원하는 문구를 알려 주세요.",
      "잔 입구와 장식을 놓을 면의 크기를 알려 주세요.",
      "캔디의 평평한 면을 재고 크기를 문의해 주세요.",
      "솜사탕의 모양과 포장 방식을 함께 알려 주세요."
    ],
    rounds: ["시트 한 장","하나씩 올리기","완성"], cake: ["시트 한 장","윗면 올리기","띠지 두르기"],
    expressions: ["분홍 하트","하늘빛 미소","보랏빛 윙크"],
    shop: "이 시트 보기", ask: "맞춤 문의", size: "규격 문의", more: "다른 예시", motion: "스크롤하거나 장면을 선택하세요", manual: "장면을 선택하세요",
    note: "연출 예시 · 판매 상품은 식용 시트입니다.", photo: "AI 연출 예시 · 판매 상품은 식용 시트입니다.", unavailable: "이미지를 불러오지 못했어요. 아래에서 다른 예시를 확인하세요."
  },
  en: {
    heading: "One edible sheet", choices: ["Cookies","Macarons","Cake","Coffee","Cocktail","Candy","Cotton candy"],
    titles: ["Thank-you cookies","A box of fox macarons","A birthday cake, wrapped","A note on coffee","A toast in a glass","A candy greeting","Cotton candy faces"],
    body: ["Top 12 cookies with 55 mm rounds.","Decorate 35 macarons with 35 mm rounds.","Use one 130 mm top and three side strips.","Tell us the cup’s inner diameter and your message.","Measure the rim and the space for the topper.","Measure the flat surface of the candy.","Tell us the shape and how it will be packed."],
    rounds: ["One sheet","Place each","Finish"], cake: ["One sheet","Top","Wrap"], expressions: ["Pink heart","Blue smile","Lilac wink"],
    shop: "View sheet", ask: "Custom print", size: "Ask about size", more: "More ideas", motion: "Scroll or pick a scene", manual: "Pick a scene",
    note: "Illustration · Edible sheets only.", photo: "AI illustration · Edible sheets only.", unavailable: "Image unavailable. Explore our other examples below."
  },
  ja: {
    heading: "食用シート1枚から", choices: ["クッキー","マカロン","ケーキ","コーヒー","カクテル","キャンディ","綿あめ"],
    titles: ["感謝を伝えるクッキー","キツネのマカロンギフト","誕生日ケーキの仕上げ","コーヒーにひと言","乾杯のカクテル","メッセージキャンディ","表情豊かな綿あめ"],
    body: ["直径55mmの丸型シート12枚を1枚ずつのせます。","直径35mmの丸型シート35枚で飾ります。","直径130mmの丸型1枚と帯3枚を使います。","カップの内径とメッセージをお知らせください。","グラスの口径と飾る面のサイズをお知らせください。","平らな面のサイズをご相談ください。","形と包装方法をお知らせください。"],
    rounds: ["シート1枚","のせる","完成"], cake: ["シート1枚","上面","側面"], expressions: ["ピンクのハート","青い笑顔","紫のウインク"],
    shop: "シートを見る", ask: "印刷の相談", size: "サイズ相談", more: "他の例", motion: "スクロールまたは場面を選択", manual: "場面を選択",
    note: "イメージ例 · 販売品は食用シートです。", photo: "AI使用例 · 販売品は食用シートです。", unavailable: "画像を表示できません。他の例をご覧ください。"
  },
  zh: {
    heading: "从一张食用糖霜纸开始", choices: ["曲奇","马卡龙","蛋糕","咖啡","鸡尾酒","糖果","棉花糖"],
    titles: ["致谢曲奇","小狐狸马卡龙礼盒","装饰生日蛋糕","咖啡上的留言","为干杯添彩","糖果上的祝福","棉花糖表情"],
    body: ["用12片直径55毫米的圆形糖霜纸装饰曲奇。","用35片直径35毫米的圆形糖霜纸装饰马卡龙。","使用1片直径130毫米的圆片和3条围边。","请告诉我们杯子内径和留言内容。","请提供杯口直径和装饰区域的尺寸。","请测量糖果平整区域的大小。","请说明棉花糖的形状和包装方式。"],
    rounds: ["一张糖霜纸","逐个放上","完成"], cake: ["一张糖霜纸","顶部","围边"], expressions: ["粉色爱心","蓝色微笑","紫色眨眼"],
    shop: "查看糖霜纸", ask: "定制咨询", size: "咨询尺寸", more: "更多示例", motion: "滚动或选择场景", manual: "选择场景",
    note: "效果示意 · 仅售食用糖霜纸。", photo: "AI 示意图 · 仅售食用糖霜纸。", unavailable: "图片无法加载，请查看其他示例。"
  }
};
const products = ["13890525721","13890508544","13890506238"];
const sizes = ["55 mm","35 mm","Ø130 mm + 195×50 mm × 2 + 130×50 mm × 1"];
const purposes = [3,3,2,4,4,3,5];
const examples = ["cookie","macaron","cake","coffee","cocktail","candy","cotton-candy"];
const photoSteps = [["I Love You","Congrats","Thank You"],["Cheers","Celebrate","Anniversary"],["Love","Celebrate","Thank You"]];
