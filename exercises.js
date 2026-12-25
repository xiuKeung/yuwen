"use strict";

// 每组先练课本蓝字标出的读音，再练同一个字的另一种常用读音。
const pronunciationContexts = {
  教: ["老师～我们写字。", "想想“教书”，这里指把知识传给别人。", "jiào", "操场旁边有一栋～学楼。", "想想“教育”，这里指教学活动。"],
  没: ["涨水后，小路被淹～了。", "这里指水漫过了小路。", "méi", "我的书包里～有雨伞。", "这里表示书包里找不到雨伞。"],
  种: ["小鸟把一粒～子叼走了。", "这里指可以发芽的种子。", "zhòng", "奶奶在院子里～花。", "这里说的是把花栽到土里。"],
  为: ["四海～家的人走到哪儿，都能把那里当成家。", "想想“四海为家”，这里表示把各地当作家。", "wèi", "我～妹妹准备了一张生日卡。", "这里表示给妹妹准备礼物。"],
  得: ["我们班获～了一面小红旗。", "这里的意思是拿到了。", "děi", "明天要早起，我～早点睡。", "这里表示必须早点睡。"],
  行: ["河边种着一～柳树。", "这里指排成一排。", "xíng", "过马路要走人～横道。", "这里说的是供人走路的地方。"],
  场: ["下了一～雨，操场上有水。", "想想“一场雪”。这里用来数一次天气现象。", "chǎng", "下了一场雨，操～上有水。", "想想“广场”。这里指一个地方。"],
  转: ["风车迎着风飞快地～动。", "这里指风车一直绕着轴打圈。", "zhuǎn", "沿着小路走，到前面再向左～弯。", "这里指换一个方向。"],
  都: ["北京是我国的首～。", "这里指一个国家的主要城市。", "dōu", "我和弟弟～喜欢听故事。", "这里表示两个人全都喜欢。"],
  好: ["这里的人热情～客。", "这里表示喜欢招待客人。", "hǎo", "这个故事真～听。", "这里是在夸故事好听。"],
  干: ["把衣服晾～再收起来。", "这里表示衣服里没有水分了。", "gàn", "大家一起～活，很快就扫完了。", "这里指做事情。"],
  分: ["根从土里吸收水～。", "这里说的是土里的水。", "fēn", "我把饼～成两块。", "这里表示把一整块拆成两块。"],
  更: ["节目表～新了，我们再看一遍。", "这里用的是“更新”，意思是换成新的。", "gèng", "今天比昨天～冷。", "这里表示程度又加深了。"],
  号: ["北风在窗外呼～。", "这里形容风像人在大声叫。", "hào", "请大家按～码排队。", "这里指用来排顺序的数字。"],
  当: ["弟弟把纸盒～作小汽车。", "这里指把纸盒看成小汽车。", "dāng", "我想～一名医生。", "这里表示担任一种工作。"],
  斗: ["小树和风雨战～，努力长高。", "这里说的是对抗风雨。", "dǒu", "天空中可以找到北～七星。", "想想像勺子的那组星星叫什么。"],
  觉: ["我～得这片叶子像一把小扇子。", "这里是在说自己的感觉或想法。", "jiào", "小猫睡了一～，醒来伸个懒腰。", "这里指睡了一次。"],
  铺: ["我们把野餐布～在草地上。", "这里的动作是把布摊开。", "pù", "街角有一家卖包子的店～。", "这里指卖东西的店。"],
  盛: ["奶奶用大碗～汤。", "这里的动作是把汤装进碗里。", "shèng", "公园里的花～开了。", "这里形容花开得正旺。"],
  似: ["弯弯的月亮～一只小船。", "这里说月亮像小船。", "shì", "树叶像蝴蝶～的飞下来。", "想一想“像……似的”这个说法。"],
  朝: ["小船～着岸边划去。", "这里说的是小船前进的方向。", "zhāo", "一轮～阳从东边升起来了。", "这里指早晨刚升起的太阳。"],
  冲: ["小狗～着门口叫了两声。", "这里表示面向一个方向。", "chōng", "浪花～上了沙滩。", "这里表示用力向前涌。"]
};

// 例词顺序与同一个字的两道读音题一致。
const pronunciationWords = {
  教: ["教书|jiāo shū", "教学|jiào xué"],
  没: ["淹没|yān mò", "没有|méi yǒu"],
  种: ["种子|zhǒng zi", "种田|zhòng tián"],
  为: ["四海为家|sì hǎi wéi jiā", "为了|wèi le"],
  得: ["获得|huò dé", "得回家|děi huí jiā"],
  行: ["一行柳树|yī háng liǔ shù", "行人|xíng rén"],
  场: ["一场雨|yī cháng yǔ", "操场|cāo chǎng"],
  转: ["转动|zhuàn dòng", "转弯|zhuǎn wān"],
  都: ["首都|shǒu dū", "都喜欢|dōu xǐ huan"],
  好: ["好客|hào kè", "好听|hǎo tīng"],
  干: ["晾干|liàng gān", "干活|gàn huó"],
  分: ["水分|shuǐ fèn", "分开|fēn kāi"],
  更: ["更新|gēng xīn", "更好|gèng hǎo"],
  号: ["呼号|hū háo", "号码|hào mǎ"],
  当: ["当作|dàng zuò", "当医生|dāng yī shēng"],
  斗: ["战斗|zhàn dòu", "北斗七星|běi dǒu qī xīng"],
  觉: ["觉得|jué de", "睡觉|shuì jiào"],
  铺: ["铺路|pū lù", "店铺|diàn pù"],
  盛: ["盛饭|chéng fàn", "盛开|shèng kāi"],
  似: ["相似|xiāng sì", "似的|shì de"],
  朝: ["朝向|cháo xiàng", "朝阳|zhāo yáng"],
  冲: ["冲着|chòng zhe", "冲上|chōng shàng"]
};

function makePronunciationQuestions(lessons) {
  return lessons.flatMap(lesson => lesson.recognition.filter(entry => entry.polyphonic).flatMap(entry => {
    const [sentence, hint, otherReading, otherSentence, otherHint] = pronunciationContexts[entry.text];
    const [word, otherWord] = pronunciationWords[entry.text];
    const options = [entry.pinyin, otherReading];
    const readings = [[sentence, hint, entry.pinyin, word], [otherSentence, otherHint, otherReading, otherWord]];
    return readings.map(([example, tip, answer, annotatedWord]) => {
      const [before, after] = example.split("～");
      const [exampleWord, examplePinyin] = annotatedWord.split("|");
      return { before, character: entry.text, after, options, answer, hint: tip, exampleWord, examplePinyin, lessonId: lesson.id };
    });
  }));
}

const unitNames = "一二三四五六七八";
const practiceUnits = {};

for (const [index, lessons] of textbookUnits.entries()) {
  practiceUnits[index + 1] = {
    name: `第${unitNames[index]}单元`,
    lessons,
    dictionary: lessons.flatMap(dictionaryCharacters),
    bubbles: lessons.filter(lesson => lesson.recognition.length || lesson.writing.length),
    copy: lessons.flatMap(lesson => lesson.writing),
    dictation: lessons.flatMap(lesson => lesson.words),
    review: makePronunciationQuestions(lessons)
  };
}

const readingCues = {
  "哪:nǎ": ["哪里", "nǎ lǐ"], "那:nà": ["那里", "nà lǐ"], "发:fā": ["出发", "chū fā"], "处:chù": ["一处", "yī chù"],
  "柏:bǎi": ["松柏", "sōng bǎi"], "吗:ma": ["好吗", "hǎo ma"], "啊:a": ["真好啊", "zhēn hǎo a"], "曲:qǔ": ["歌曲", "gē qǔ"],
  "数:shǔ": ["数星星", "shǔ xīng xing"], "尽:jìn": ["尽头", "jìn tóu"], "钉:dìng": ["钉木板", "dìng mù bǎn"],
  "呀:ya": ["快来呀", "kuài lái ya"], "答:dá": ["回答", "huí dá"], "种:zhòng": ["种花", "zhòng huā"], "吧:ba": ["走吧", "zǒu ba"],
  "难:nán": ["难忘", "nán wàng"], "似:sì": ["相似", "xiāng sì"], "切:qiè": ["一切", "yī qiè"], "散:sàn": ["散步", "sàn bù"],
  "得:de": ["跑得快", "pǎo de kuài"], "谁:shuí": ["谁来了", "shuí lái le"], "仔:zǐ": ["仔细", "zǐ xì"], "呢:ne": ["在哪儿呢", "zài nǎr ne"]
};
