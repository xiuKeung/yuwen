"use strict";

// 每行依次是课号、识字表（* 标注课本蓝字）、写字表和词语表。
// 字表中拼音按印刷顺序与汉字逐一对应；词语用 / 分隔。
const textbookRows = [
  [
    ["1", "蝌蚪脑袋灰甩活腿教*迎嘴龟披蹲肚鼓|kē dǒu nǎo dài huī shuǎi huó tuǐ jiāo yíng zuǐ guī pī dūn dù gǔ", "两条哪宽那短孩成|liǎng tiáo nǎ kuān nà duǎn hái chéng", "妈妈:mā ma/他们:tā men/看见:kàn jiàn/我们:wǒ men/哪里:nǎ lǐ/那边:nà biān/雪白:xuě bái/过去:guò qù/孩子:hái zi/什么:shén me"],
    ["2", "汽越温滴奔海洋发坏没*庄稼屋带灾种*管|qì yuè wēn dī bēn hǎi yáng fā huài mò zhuāng jià wū dài zāi zhǒng guǎn", "升连起海洋许作法|shēng lián qǐ hǎi yáng xǔ zuò fǎ", "太阳:tài yáng/天空:tiān kōng/一起:yī qǐ/冬天:dōng tiān/花朵:huā duǒ/池子:chí zi/江河:jiāng hé/海洋:hǎi yáng/许多:xǔ duō/田地:tián dì/工作:gōng zuò/办法:bàn fǎ/你们:nǐ men"],
    ["3", "植如为*脚旅准备送纷挂挺钻底炸离粗得*|zhí rú wéi jiǎo lǚ zhǔn bèi sòng fēn guà tǐng zuān dǐ zhà lí cū dé", "如果已经别轻发胆肚识|rú guǒ yǐ jīng bié qīng fā dǎn dù shí", "如果:rú guǒ/已经:yǐ jīng/告别:gào bié/四海为家:sì hǎi wéi jiā/自己:zì jǐ/出发:chū fā/动物:dòng wù/胆子:dǎn zi/肚子:dù zi/那里:nà lǐ/知识:zhī shi"],
    ["园地", "朗雾暴雷阵冻夹|lǎng wù bào léi zhèn dòng jiā", "转夹|zhuǎn jiā"]
  ],
  [
    ["1", "帆港湾塘稻行*垂园溪丛翠群队铜号|fān gǎng wān táng dào háng chuí yuán xī cóng cuì qún duì tóng hào", "处块座园群队领|chù kuài zuò yuán qún duì lǐng", "花园:huā yuán/飞鸟:fēi niǎo/红领巾:hóng lǐng jīn/欢笑:huān xiào"],
    ["2", "榕壮梧桐掌枫松柏桦守银杏杉化桂|róng zhuàng wú tóng zhǎng fēng sōng bǎi huà shǒu yín xìng shān huà guì", "树之杨松柏化金桂|shù zhī yáng sōng bǎi huà jīn guì", "杨树:yáng shù/树叶:shù yè/松柏:sōng bǎi/化石:huà shí/开花:kāi huā"],
    ["3", "世界孔雀锦雄鹰翔雁深猛灵休猫|shì jiè kǒng què jǐn xióng yīng xiáng yàn shēn měng líng xiū māo", "拍世界彩丛休朋友保护|pāi shì jiè cǎi cóng xiū péng yǒu bǎo hù", "拍手:pāi shǒu/世界:shì jiè/云彩:yún cai/丛林:cóng lín/竹林:zhú lín/朋友:péng you/保护:bǎo hù"],
    ["4", "季蝴蝶麦嫩肥农勤归戴场*谷虽辛苦制|jì hú dié mài nèn féi nóng qín guī dài cháng gǔ suī xīn kǔ zhì", "季肥农事谷体辛苦初年|jì féi nóng shì gǔ tǐ xīn kǔ chū nián", "四季:sì jì/春风:chūn fēng/农事:nóng shì/月光:yuè guāng/身体:shēn tǐ/辛苦:xīn kǔ/心里:xīn li/大家:dà jiā"],
    ["园地", "丑恨诚虚假漠助贫富饥永|chǒu hèn chéng xū jiǎ mò zhù pín fù jī yǒng", "丑诚|chǒu chéng"]
  ],
  [
    ["4", "虹浇壶提洒挑镜拿系荡裙|hóng jiāo hú tí sǎ tiāo jìng ná jì dàng qún", "丽提吗圆哥秋挂啊|lì tí ma yuán gē qiū guà a", "天上:tiān shàng/美丽:měi lì/爸爸:bà ba/下来:xià lái/不用:bù yòng/高兴:gāo xìng/哥哥:gē ge/秋千:qiū qiān/彩云:cǎi yún"],
    ["5", "婆候趣舅或留份喂逃曲者服扑鼻|pó hòu qù jiù huò liú fèn wèi táo qǔ zhě fú pū bí", "宝玩活些总给诉曲名香|bǎo wán huó xiē zǒng gěi sù qǔ míng xiāng", "宝贝:bǎo bèi/干活:gàn huó/回来:huí lái/一些:yī xiē/天气:tiān qì/欢快:huān kuài/它们:tā men/告诉:gào su/名字:míng zi/出门:chū mén"],
    ["6", "珍碧靠仰颗距变祖勺绕转*楚汉刻研|zhēn bì kào yǎng kē jù biàn zǔ sháo rào zhuàn chǔ hàn kè yán", "数晚奶您爷很变勺张汉|shǔ wǎn nǎi nín yé hěn biàn sháo zhāng hàn", "星星:xīng xing/晚上:wǎn shàng/无数:wú shù/奶奶:nǎi nai/中间:zhōng jiān/总是:zǒng shì/爷爷:yé ye/北边:běi biān/勺子:sháo zi/转动:zhuàn dòng/这个:zhè ge/后来:hòu lái"],
    ["园地", "弹钢琴捏泥围滚铁环滑梯|tán gāng qín niē ní wéi gǔn tiě huán huá tī", "图泥铁环|tú ní tiě huán"]
  ],
  [
    ["7", "登唐依尽欲穷层瀑布炉紫烟遥|dēng táng yī jìn yù qióng céng pù bù lú zǐ yān yáo", "依尽穷层照炉烟川直银|yī jìn qióng céng zhào lú yān chuān zhí yín"],
    ["8", "闻景区省秀神仙盘指巨伸都*著抢状岩|wén jǐng qū shěng xiù shén xiān pán zhǐ jù shēn dū zhù qiǎng zhuàng yán", "仙顶巨位闪狗形状|xiān dǐng jù wèi shǎn gǒu xíng zhuàng", "那些:nà xiē/山顶:shān dǐng/山头:shān tóu/云海:yún hǎi/仙人:xiān rén/前方:qián fāng/仙女:xiān nǚ"],
    ["9", "潭茂盛胜央岛隐约倒映整童吸引客|tán mào shèng shèng yāng dǎo yǐn yuē dào yìng zhěng tóng xī yǐn kè", "湖区胜岛弯现就外|hú qū shèng dǎo wān xiàn jiù wài", "山区:shān qū/群山:qún shān/树木:shù mù/灯光:dēng guāng/中午:zhōng wǔ/眼前:yǎn qián/细雨:xì yǔ/风光:fēng guāng/中外:zhōng wài"],
    ["10", "葡萄沟坡密枝淡好*族够收市干*钉分*颜味|pú táo gōu pō mì zhī dàn hào zú gòu shōu shì gān dìng fèn yán wèi", "份枝客城市孔钉味|fèn zhī kè chéng shì kǒng dìng wèi", "地方:dì fang/水果:shuǐ guǒ/月份:yuè fèn/枝叶:zhī yè/五光十色:wǔ guāng shí sè/好客:hào kè/老乡:lǎo xiāng/有的:yǒu de/城市:chéng shì/空气:kōng qì/水分:shuǐ fèn/这里:zhè lǐ/味道:wèi dao/有名:yǒu míng"],
    ["园地", "订效丰昌付卧铺改签退更*维码|dìng xiào fēng chāng fù wò pù gǎi qiān tuì gēng wéi mǎ", "号丰|hào fēng"]
  ],
  [
    ["11", "观沿渴话弄错际抬信|guān yán kě huà nòng cuò jì tái xìn", "观呀答话抬能信|guān ya dá huà tái néng xìn", "坐井观天:zuò jǐng guān tiān/哪儿:nǎr/回答:huí dá/大话:dà huà/不过:bù guò/那么:nà me/抬头:tái tóu"],
    ["12", "号*当*鹊寻枯却劝刮死将且狂冷重复哀唤|háo dàng què xún kū què quàn guā sǐ jiāng qiě kuáng lěng chóng fù āi huàn", "阵做冻第像冷冰亮|zhèn zuò dòng dì xiàng lěng bīng liàng", "当作:dàng zuò/前面:qián miàn/面对面:miàn duì miàn/出去:chū qù/过冬:guò dōng/知道:zhī dao/赶快:gǎn kuài/正好:zhèng hǎo/明天:míng tiān/清早:qīng zǎo/好像:hǎo xiàng/一样:yī yàng/天亮:tiān liàng/出来:chū lái"],
    ["13", "葫芦谢以盯赛怪慢|hú lú xiè yǐ dīng sài guài màn", "种棵以次想邻居吧奇怪|zhòng kē yǐ cì xiǎng lín jū ba qí guài", "从前:cóng qián/以后:yǐ hòu/多么:duō me/那个:nà ge/叶子:yè zi/虫子:chóng zi/自言自语:zì yán zì yǔ/邻居:lín jū/奇怪:qí guài"],
    ["园地", "轿救摩托防渔货科考察|jiào jiù mó tuō fáng yú huò kē kǎo chá", "货科|huò kē"]
  ],
  [
    ["14", "楼艰斗*代临腊军薄章握凝觉*油辉革命利|lóu jiān dòu dài lín là jūn báo zhāng wò níng jué yóu huī gé mìng lì", "楼代穿视利路|lóu dài chuān shì lì lù", "年代:nián dài/明亮:míng liàng/星星之火:xīng xing zhī huǒ/中国:zhōng guó/胜利:shèng lì/道路:dào lù"],
    ["15", "朱德扁担同志伍敌根据抽陡鞋疼敬|zhū dé biǎn dàn tóng zhì wǔ dí gēn jù chōu dǒu xié téng jìng", "同志军敌常非每战士戴|tóng zhì jūn dí cháng fēi měi zhàn shì dài", "同志:tóng zhì/红军:hóng jūn/敌人:dí rén/生产:shēng chǎn/常常:cháng cháng/来回:lái huí/非常:fēi cháng/战士:zhàn shì/一块儿:yī kuàir/白天:bái tiān"],
    ["16", "泼民度特周恩敲铺*龙串容踩始盛*碗祝寿|pō mín dù tè zhōu ēn qiāo pū lóng chuàn róng cǎi shǐ chéng wǎn zhù shòu", "难忘民因理串裤令|nán wàng mín yīn lǐ chuàn kù lìng", "难忘:nán wàng/火红:huǒ hóng/人民:rén mín/因为:yīn wèi/总理:zǒng lǐ/人们:rén men/四面八方:sì miàn bā fāng/为了:wèi le/人群:rén qún/欢乐:huān lè/开心:kāi xīn"],
    ["17", "刘兰派由于卖员捕买似踏烈荣岁题|liú lán pài yóu yú mài yuán bǔ mǎi shì tà liè róng suì tí", "反村由于员被声岁消息|fǎn cūn yóu yú yuán bèi shēng suì xiāo xī", "由于:yóu yú/年轻:nián qīng/共产党员:gòng chǎn dǎng yuán/共产党:gòng chǎn dǎng/现在:xiàn zài/一点儿:yī diǎnr/消息:xiāo xi"],
    ["园地", "锋蜜峰蜂爆争抄炒幕墓慕|fēng mì fēng fēng bào zhēng chāo chǎo mù mù mù", "抄炒|chāo chǎo"]
  ],
  [
    ["18", "绝径踪灭舟钓似*庐笼盖苍茫|jué jìng zōng miè zhōu diào sì lú lǒng gài cāng máng", "绝灭舟独阴似野低|jué miè zhōu dú yīn sì yě dī"],
    ["19", "论暗岸街梁甚至切躲该悠闲散失|lùn àn àn jiē liáng shèn zhì qiè duǒ gāi yōu xián sàn shī", "论船猫切该散步失|lùn chuán māo qiè gāi sàn bù shī", "于是:yú shì/无论:wú lùn/船只:chuán zhī/同时:tóng shí/行人:xíng rén/一切:yī qiè/上空:shàng kōng/看来:kàn lái/不久:bù jiǔ/路上:lù shang/出现:chū xiàn/散步:sàn bù/消失:xiāo shī"],
    ["20", "堆累添柴烧旺闭哎旁冲哇终浑淋晒|duī lèi tiān chái shāo wàng bì āi páng chōng wa zhōng hún lín shài", "要伙伴歌得闭忙谁汽|yào huǒ bàn gē de bì máng shuí qì", "空地:kòng dì/伙伴:huǒ bàn/唱歌:chàng gē/回家:huí jiā/一会儿:yī huìr/着火:zháo huǒ/火星:huǒ xīng/一边:yī biān/连忙:lián máng/树林:shù lín/水汽:shuǐ qì/白云:bái yún"],
    ["园地", "漱饿沼泽宁杠杆栋库闸羔蝗|shù è zhǎo zé níng gàng gǎn dòng kù zhá gāo huáng", "饥饿宁库|jī è níng kù"]
  ],
  [
    ["21", "称赞刺猬板凳但极傍苹泄接除疲劳|chēng zàn cì wèi bǎn dèng dàn jí bàng píng xiè jiē chú pí láo", "拿仔极送椅怎拉收接|ná zǐ jí sòng yǐ zěn lā shōu jiē", "果子:guǒ zi/木工:mù gōng/身边:shēn biān/仔细:zǐ xì/能干:néng gàn/椅子:yǐ zi/怎么:zěn me/自信:zì xìn/从来:cóng lái/这么:zhè me"],
    ["22", "筝鼠折漂扎乘抓线莓俩架受愿朝*取|zhēng shǔ zhé piāo zā chéng zhuā xiàn méi liǎ jià shòu yuàn cháo qǔ", "纸抓线吵但受句哭|zhǐ zhuā xiàn chǎo dàn shòu jù kū", "上面:shàng miàn/快乐:kuài lè/可是:kě shì/难过:nán guò/但是:dàn shì/和好:hé hǎo"],
    ["23", "撞怨软呜慈祥量跌摔擦咱推驶坚硬冲*|zhuàng yuàn ruǎn wū cí xiáng liàng diē shuāi cā zán tuī shǐ jiān yìng chòng", "游戏爱呢跳咱|yóu xì ài ne tiào zán", "眼泪:yǎn lèi/水花:shuǐ huā/青草:qīng cǎo/游戏:yóu xì/只有:zhǐ yǒu/可爱:kě ài/可以:kě yǐ/多少:duō shao/咱们:zán men/田野:tián yě/大地:dà dì/远方:yuǎn fāng"],
    ["园地", "狼猩鹤蛇鸽蚕蚯蚓骆驼狮|láng xīng hè shé gē cán qiū yǐn luò tuó shī", "狼蛇|láng shé"]
  ]
];

// 原始语文作业中点名听写、且未列在同课课本词语表中的字词。
const homeworkWordRows = [
  {
    1: "两个:liǎng ge/长条:cháng tiáo/宽广:kuān guǎng/那个:nà ge/长短:cháng duǎn/成长:chéng zhǎng", // 09-01
    2: "上升:shàng shēng/连忙:lián máng", // 09-03
    园地: "转告:zhuǎn gào/雨夹雪:yǔ jiā xuě" // 09-09
  },
  {
    1: "到处:dào chù/土块:tǔ kuài/座位:zuò wèi/人群:rén qún/队长:duì zhǎng", // 09-11
    2: "之后:zhī hòu/金色:jīn sè/桂花:guì huā", // 09-15
    3: "休息:xiū xi", // 09-17，原作业标轻声
    园地: "小丑:xiǎo chǒu/诚实:chéng shi" // 09-23，原作业在“诚实”后标轻声
  },
  {
    5: "玩笑:wán xiào/总是:zǒng shì/送给:sòng gěi/乐曲:yuè qǔ/清香:qīng xiāng", // 10-08
    6: "您好:nín hǎo/很多:hěn duō/变化:biàn huà/张开:zhāng kāi/汉字:hàn zì", // 10-10
    园地: "图书:tú shū/泥土:ní tǔ/地铁:dì tiě/环保:huán bǎo/花园:huā yuán/圆月:yuán yuè/一支笔:yī zhī bǐ/一支鸭:yī zhī yā/远近:yuǎn jìn/进出:jìn chū/座位:zuò wèi/坐车:zuò chē" // 10-13
  },
  {
    7: "依次:yī cì/尽头:jìn tóu/无穷:wú qióng/云层:yún céng/日照:rì zhào/火炉:huǒ lú/烟火:yān huǒ/山川:shān chuān/笔直:bǐ zhí/银杏:yín xìng", // 10-16
    8: "巨石:jù shí/座位:zuò wèi/天狗:tiān gǒu/形状:xíng zhuàng", // 10-20
    9: "湖水:hú shuǐ/小岛:xiǎo dǎo/弯曲:wān qū/出现:chū xiàn/成就:chéng jiù", // 10-22
    10: "气孔:qì kǒng/钉书:dìng shū", // 10-26，保留原作业写法
    园地: "铜号:tóng hào/丰收:fēng shōu" // 10-28，词语对应园地四的会写字“号、丰”
  },
  {
    11: "不能:bù néng/相信:xiāng xìn/好呀:hǎo ya", // 10-30
    12: "阵雨:zhèn yǔ/做事:zuò shì/冷冻:lěng dòng/冰块:bīng kuài", // 11-03
    13: "种田:zhòng tián/下次:xià cì/一棵树:yī kē shù/想法:xiǎng fǎ/好吧:hǎo ba", // 11-09
    园地: "货车:huò chē/科学:kē xué" // 11-11
  },
  {
    14: "楼层:lóu céng/穿衣:chuān yī/视力:shì lì", // 11-23
    15: "爱戴:ài dài/穿戴:chuān dài", // 11-30
    16: "手串:shǒu chuàn/裤子:kù zi/口令:kǒu lìng", // 12-02
    17: "反思:fǎn sī/村民:cūn mín/棉被:mián bèi/声音:shēng yīn/岁月:suì yuè", // 12-07
    园地: "抄写:chāo xiě/炒菜:chǎo cài" // 12-09
  },
  {
    19: "应该:yīng gāi", // 12-15
    20: "不要:bù yào/认得:rèn de/关闭:guān bì/是谁:shì shuí", // 12-17
    园地: "饥饿:jī è/安宁:ān níng/车库:chē kù" // 12-18
  },
  {
    21: "拿手:ná shǒu/极好:jí hǎo/接送:jiē sòng/拉手:lā shǒu/丰收:fēng shōu", // 12-21
    22: "纸张:zhǐ zhāng/抓住:zhuā zhù/直线:zhí xiàn/吵架:chǎo jià/难受:nán shòu/句子:jù zi/哭声:kū shēng",
    23: "跳远:tiào yuǎn/好呢:hǎo ne"
  }
];

function readCharacterRow(row) {
  const [characters, pronunciation] = row.split("|");
  const syllables = pronunciation.split(" ");
  return characters.match(/\p{Script=Han}\*?/gu).map(([text, star], index) => ({
    text, pinyin: syllables[index], polyphonic: star === "*"
  }));
}

function readWordRow(row) {
  if (!row) return [];
  return row.split("/").map(entry => {
    const [text, pinyin] = entry.split(":");
    return { text, pinyin };
  });
}

const textbookUnits = textbookRows.map((lessons, index) => lessons.map(([id, recognition, writing, words]) => ({
  id,
  recognition: readCharacterRow(recognition),
  writing: readCharacterRow(writing),
  words: readWordRow(words),
  homeworkWords: readWordRow(homeworkWordRows[index][id])
})));
