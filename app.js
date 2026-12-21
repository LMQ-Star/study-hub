/* 学习中心 · 通用复习框架
 * 一个共享界面，按科目懒加载 subjects/* /data.js。
 * 学习数据按科目分开存：studyhub:v1:<subjectId>。
 */
(function () {
  "use strict";

  const SUBJECTS = window.STUDY_SUBJECTS || [];
  let ACTIVE_SUBJECT = null;
  let STORE_KEY = "studyhub:v1:history";
  let LEGACY_KEY = "";
  let loadToken = 0;
  const VERSION = 2;
  const BATCH_SIZE = 20;
  const TYPE_ORDER = ["single", "multi", "judge", "fill", "term", "short", "material"];
  const TYPE_LABELS = {
    single: "单项选择题",
    multi: "多项选择题",
    judge: "判断题",
    fill: "填空题",
    term: "名词解释",
    short: "简答 / 论述",
    material: "材料分析"
  };
  const TYPE_ICONS = { single: "甲", multi: "多", judge: "判", fill: "填", term: "名", short: "答", material: "材" };
  const TYPE_HINTS = {
    single: "四选一",
    multi: "全选对才得分",
    judge: "正确 / 错误",
    fill: "输入关键词",
    term: "看释义自评",
    short: "分点作答",
    material: "材料 + 设问"
  };
  const ORIGINS = ["资料原题", "资料改写", "人工拓展", "自动拓展（资料）", "自动拓展（教材原文）", "自动拓展·资料", "自动拓展·教材原文", "拓展"];
  const ROUTE_TABS = { home: "home", quiz: "quiz", notes: "notes", gallery: "notes", terms: "terms", stats: "me", wrong: "me", mock: "me", pomodoro: "me", data: "me", settings: "me", sources: "me" };

  let BASE_BANK = normalizeBank({});
  let state = null;
  let DATA = null;
  let ITEM_BY_ID = new Map();
  let TERM_BY_ID = new Map();
  let TERM_BY_NAME = new Map();
  let TERM_REGEX = null;
  let VIRTUAL_TERMS = new Map();
  let HOT_TERMS = new Set();
  let SESSION = null;
  let MSESSION = null;
  let toastTimer = 0;
  let lastActiveAt = Date.now();
  let sessionSaveTimer = 0;
  let aiSeq = 0;
  let aiContext = null;
  let aiAbort = null;
  let aiMetaCache = null;
  let aiLocalProbe = null;
  let aiAnswerCache = null;
  let quizNavTouch = null;
  const AI_STORE_KEY = "studyhub:v1:ai";
  const AI_ANSWER_CACHE_KEY = "studyhub:v1:ai-answers-v2";
  const AI_META_TTL = 90 * 1000;
  const AI_CACHE_LIMIT = 120;
  const AI_FREE_MODEL = "dashscope-aliyuncs/deepseek-v4.1-flash-1214";
  const AI_LEGACY_FREE_MODEL = "opencode-zen/deepseek-v4.1-flash-free";
  const AI_DEFAULT = { endpoint: "https://8e3ee4ee32aa19.app.lhr.life/v1/chat/completions", model: AI_FREE_MODEL, key: "" };
  const AI_LEGACY_ENDPOINT = "https://api.deepseek.com/chat/completions";
  const AI_LOCAL_ENDPOINT = "http://127.0.0.1:8899/v1/chat/completions";
  const AI_GIST_ID = "aacfa442254b722d06b78f4ff05e5d86";
  const AI_ENDPOINT_META_URLS = [
    "https://api.github.com/gists/" + AI_GIST_ID,
    "https://gist.githubusercontent.com/LMQ-Star/" + AI_GIST_ID + "/raw/ai-endpoint.json"
  ];
  const AI_TUNNEL_HOSTS = ["serveousercontent.com", "lhr.life", "trycloudflare.com", "loca.lt", "tunnelmole.net"];
  const AI_FIGURE_BASE = "assets/ai-figures/";
  const AI_FIGURE_NOTE = "图片仅作复习示意，版权归原教材及出版社";
  const AI_FIGURES = {
    anatomy: [
      {"file":"thorax.jpg","category":"运动系统","title":"胸廓（胸骨、肋骨与肋软骨）","source":"教材图 · 骨性胸廓（前面）","keys":["胸廓","胸骨","肋骨","肋软骨","真肋","假肋","浮肋","肋弓","剑突","胸骨柄","胸骨体","胸骨角","胸廓上口","胸廓下口","肋间隙","肋头","肋结节","肋体"],"fallback":null},
      {"file":"shoulder-joint.jpg","category":"运动系统","title":"肩关节（前面与冠状切面）","source":"教材图 · 肩关节","keys":["肩关节","肩袖","盂唇","盂肱","喙肩韧带","喙肱韧带","肩关节囊","肩锁关节","肱骨头","肩胛骨","肩峰","喙突"],"fallback":null},
      {"file":"hip-joint.jpg","category":"运动系统","title":"髋关节（关节囊与韧带）","source":"教材图 · 髋关节","keys":["髋关节","髋臼","髋臼唇","髋臼横韧带","股骨头","股骨头韧带","股骨颈","轮匝带","髂股韧带","耻股韧带","坐股韧带","关节囊"],"fallback":null},
      {"file":"pelvis-sex.jpg","category":"运动系统","title":"男女骨盆的性别差异","source":"教材图 · 骨盆的性别差异","keys":["骨盆","大骨盆","小骨盆","骨盆上口","骨盆下口","界线","耻骨下角","骨盆性别","女性骨盆","男性骨盆","骶岬","耻骨联合","闭孔","骶髂关节"],"fallback":null},
      {"file":"upper-limb.jpg","category":"运动系统","title":"上肢骨（前面与后面）","source":"教材图 · 上肢骨","keys":["上肢骨","上肢带骨","自由上肢骨","锁骨","肩胛骨","肱骨","桡骨","尺骨","手骨","腕骨","掌骨","指骨","肩胛上角","肩胛下角","肩峰","喙突","关节盂","肱骨滑车","肱骨小头","桡骨头","尺骨鹰嘴"],"fallback":null},
      {"file":"lower-limb.jpg","category":"运动系统","title":"下肢骨（前面与后面）","source":"教材图 · 下肢骨","keys":["下肢骨","下肢带骨","自由下肢骨","髋骨","股骨","髌骨","胫骨","腓骨","足骨","跗骨","跖骨","趾骨","足弓","髂骨","坐骨","耻骨","股骨大转子","股骨小转子","胫骨粗隆","腓骨头","内踝","外踝"],"fallback":null},
      {"file":"skull-anterior.jpg","category":"运动系统","title":"颅骨前面观","source":"教材图 · 颅（前面观）","keys":["颅前面观","颅骨前面观","颅的前面观","额骨","顶骨","眶上孔","眶上切迹","眶下孔","眶下裂","眶上裂","泪囊窝","鼻骨","筛骨","泪骨","颧骨","上颌骨","下颌骨","梨状孔","骨性鼻腔","颏孔","眉弓","眉间","下鼻甲","中鼻甲","颅骨","面颅","脑颅","翼点"],"fallback":null},
      {"file":"diaphragm.jpg","category":"运动系统","title":"膈（三个裂孔与中心腱）","source":"教材图 · 膈","keys":["膈","膈肌","膈穹窿","膈脚","中心腱","腔静脉孔","食管裂孔","主动脉裂孔","胸肋三角","腰肋三角","呼吸肌","膈的裂孔"],"fallback":null},
      {"file":"salivary-glands.jpg","category":"内脏学","title":"三对大唾液腺","source":"教材图 · 腮腺、下颌下腺和舌下腺","keys":["唾液腺","大唾液腺","腮腺","下颌下腺","舌下腺","腮腺管","腮腺导管","下颌下腺管","舌下腺管","舌下阜","舌下襞","腮腺乳头","颊腺","唇腺"],"fallback":null},
      {"file":"oral-pharynx.jpg","category":"内脏学","title":"口腔、咽与喉的正中矢状切面","source":"教材图 · 鼻腔、口腔、咽和喉正中矢状切面","keys":["口腔","咽","咽腔","鼻咽","口咽","喉咽","咽峡","硬腭","软腭","腭垂","腭舌弓","腭咽弓","腭扁桃体","咽鼓管咽口","咽鼓管圆枕","咽隐窝","咽扁桃体","舌","舌背","舌根","舌体","舌尖","舌乳头","舌系带","牙","牙冠","牙根","牙髓","乳牙","恒牙"],"fallback":null},
      {"file":"peritoneum.jpg","category":"内脏学","title":"腹膜与腹膜腔（正中矢状面）","source":"教材图 · 腹膜及腹膜腔示意图","keys":["腹膜","腹膜腔","网膜","小网膜","大网膜","网膜囊","网膜孔","肠系膜","横结肠系膜","小肠系膜","腹膜后位","腹膜内位","腹膜间位","直肠子宫陷凹","膀胱子宫陷凹","肝胃韧带","肝十二指肠韧带","胃结肠韧带","系膜","腹膜形成的结构"],"fallback":null},
      {"file":"rectum-anal.jpg","category":"内脏学","title":"直肠与肛管（内面观）","source":"教材图 · 直肠与肛管","keys":["直肠","肛管","肛门","肛柱","肛瓣","肛窦","齿状线","肛梳","白线","直肠横襞","直肠壶腹","直肠静脉丛","痔","肛直肠线","肛门内括约肌","肛门外括约肌"],"fallback":null},
      {"file":"nasal-sinus.jpg","category":"内脏学","title":"鼻腔外侧壁与鼻旁窦开口","source":"教材图 · 鼻旁窦及鼻旁窦开口","keys":["鼻","鼻腔","鼻旁窦","鼻中隔","鼻甲","上鼻甲","中鼻甲","下鼻甲","上鼻道","中鼻道","下鼻道","额窦","筛窦","蝶窦","上颌窦","蝶筛隐窝","半月裂孔","筛泡","鼻泪管","鼻前庭","鼻阈","嗅区","呼吸区","鼻黏膜"],"fallback":null},
      {"file":"pleura.jpg","category":"内脏学","title":"胸膜与胸膜腔","source":"教材图 · 胸膜及胸膜腔","keys":["胸膜","胸膜腔","脏胸膜","壁胸膜","肋胸膜","膈胸膜","纵隔胸膜","胸膜顶","肋膈隐窝","胸膜隐窝","气胸","胸水","胸膜腔穿刺"],"fallback":null},
      {"file":"mediastinum.jpg","category":"内脏学","title":"纵隔（左、右侧面观）","source":"人卫版《系统解剖学》第9版 · 纵隔","keys":["纵隔","上纵隔","下纵隔","前纵隔","中纵隔","后纵隔","纵隔分区","纵隔间隙","纵隔气肿"],"fallback":null},
      {"file":"kidney-section.jpg","category":"内脏学","title":"肾的冠状切面（皮质、髓质与肾盂）","source":"教材图 · 肾的冠状切面","keys":["肾剖面","肾的剖面","肾皮质","肾髓质","肾锥体","肾柱","肾乳头","肾小盏","肾大盏","肾盂","肾窦","肾门","肾蒂","肾被膜","肾纤维囊","肾单位","肾小球","肾小管","肾动脉","肾静脉","乳头孔"],"fallback":null},
      {"file":"bladder.jpg","category":"内脏学","title":"膀胱内部结构与膀胱三角","source":"教材图 · 膀胱内部结构","keys":["膀胱","膀胱三角","输尿管口","尿道内口","输尿管间襞","膀胱尖","膀胱底","膀胱体","膀胱颈","膀胱垂","逼尿肌","尿道嵴","前列腺小囊","精阜"],"fallback":null},
      {"file":"breast.jpg","category":"内脏学","title":"女性乳房（矢状切面）","source":"教材图 · 女性乳房矢状面","keys":["乳房","乳腺","乳房悬韧带","乳腺叶","乳腺小叶","输乳管","输乳管窦","乳头","乳晕","乳房后隙","乳房后间隙","哺乳"],"fallback":null},
      {"file":"adrenal.jpg","category":"内脏学","title":"肾上腺的位置与静脉回流","source":"教材图 · 肾上腺","keys":["肾上腺","肾上腺皮质","肾上腺髓质","肾上腺动脉","肾上腺静脉","肾上腺上动脉","肾上腺中动脉","肾上腺下动脉","左肾上腺","右肾上腺","肾上腺激素"],"fallback":null},
      {"file":"heart-chambers.jpg","category":"脉管系统","title":"心的内部结构（四腔与瓣膜）","source":"教材图 · 心脏结构","keys":["右心室","左心室","右心房","左心房","心室","心房","三尖瓣","二尖瓣","主动脉瓣","肺动脉瓣","房室瓣","乳头肌","腱索","肉柱","卵圆窝","室间隔","房间隔","心腔","心的内部结构","心脏内部","心壁","心内膜","心外膜"],"fallback":null},
      {"file":"coronary.jpg","category":"脉管系统","title":"冠状动脉（前面观）","source":"教材图 · 冠状动脉解剖示意图","keys":["冠状动脉","左冠状动脉","右冠状动脉","前室间支","后室间支","旋支","左旋支","左前降支","右缘支","室间隔支","窦房结支","房室结支","冠状动脉分支"],"fallback":null},
      {"file":"veins.jpg","category":"脉管系统","title":"全身主要静脉","source":"教材图 · 全身主要静脉","keys":["全身静脉","体循环静脉","上腔静脉","下腔静脉","颈内静脉","颈外静脉","锁骨下静脉","头臂静脉","头静脉","贵要静脉","肘正中静脉","大隐静脉","小隐静脉","股静脉","腘静脉","静脉角","奇静脉","半奇静脉","静脉瓣","浅静脉","深静脉","静脉"],"fallback":null},
      {"file":"portal-vein.jpg","category":"脉管系统","title":"肝门静脉及其属支","source":"教材图 · 肝门静脉及其属支","keys":["肝门静脉","门静脉","肝门静脉系","门静脉系","门静脉高压","肠系膜上静脉","肠系膜下静脉","脾静脉","胃左静脉","胃右静脉","胆囊静脉","附脐静脉","直肠上静脉","门-腔静脉吻合","门腔静脉吻合"],"fallback":null},
      {"file":"lymphatics.jpg","category":"脉管系统","title":"胸导管、右淋巴导管与全身淋巴","source":"教材图 · 胸导管和右淋巴导管","keys":["胸导管","乳糜池","右淋巴导管","淋巴干","淋巴导管","颈干","锁骨下干","支气管纵隔干","肠干","腰干","全身淋巴","淋巴系统","淋巴管","淋巴结","淋巴"],"fallback":null},
      {"file":"csf-circulation.jpg","category":"神经系统","title":"脑脊液循环与脑室系统","source":"教材图 · 脑脊液循环模式图","keys":["脑脊液","脑脊液循环","侧脑室","第三脑室","第四脑室","室间孔","中脑水管","中脑导水管","正中孔","外侧孔","蛛网膜下隙","蛛网膜下腔","脉络丛","蛛网膜粒","脑室","脑积水","颅内压"],"fallback":null},
      {"file":"meninges-sinuses.jpg","category":"神经系统","title":"硬脑膜与硬脑膜窦","source":"教材图 · 硬脑膜及硬脑膜窦","keys":["硬脑膜","硬脑膜窦","上矢状窦","下矢状窦","直窦","横窦","乙状窦","海绵窦","岩上窦","岩下窦","窦汇","大脑镰","小脑幕","脑膜","硬膜","蛛网膜","软脑膜","大脑大静脉"],"fallback":null},
      {"file":"cerebral-arteries.jpg","category":"神经系统","title":"脑底动脉环与脑的动脉","source":"教材图 · 脑底的动脉","keys":["大脑动脉环","脑底动脉环","Willis环","大脑前动脉","大脑中动脉","大脑后动脉","前交通动脉","后交通动脉","颈内动脉","基底动脉","椎动脉","小脑上动脉","小脑下前动脉","小脑下后动脉","脑桥动脉","脉络丛前动脉"],"fallback":null},
      {"file":"diencephalon.jpg","category":"神经系统","title":"间脑与背侧丘脑","source":"教材图 · 间脑","keys":["间脑","丘脑","背侧丘脑","下丘脑","上丘脑","底丘脑","后丘脑","丘脑间粘合","中间块","松果体","视交叉","视束","视上核","室旁核","外侧膝状体","内侧膝状体","乳头体","垂体","漏斗"],"fallback":null},
      {"file":"cerebellum.jpg","category":"神经系统","title":"小脑的外形与分叶","source":"教材图 · 小脑","keys":["小脑","小脑半球","小脑蚓","小脑扁桃体","小脑脚","小脑上脚","小脑中脚","小脑下脚","齿状核","顶核","球状核","栓状核","绒球","原裂","前叶","后叶","小脑皮质","小脑髓质","共济失调","小脑叶片"],"fallback":null},
      {"file":"spinal-nerves.jpg","category":"神经系统","title":"脊神经与神经丛","source":"教材图 · 脊神经与神经丛","keys":["脊神经","前根","后根","脊神经节","脊神经前支","脊神经后支","颈丛","臂丛","腰丛","骶丛","尾丛","膈神经","坐骨神经","股神经","桡神经","正中神经","尺神经","腓总神经","胫神经","腋神经","肌皮神经","肋间神经","神经丛"],"fallback":null},
      {"file":"cranial-nerves.jpg","category":"神经系统","title":"十二对脑神经的分布","source":"教材图 · 脑神经分布","keys":["脑神经","嗅神经","动眼神经","滑车神经","三叉神经","展神经","面神经","前庭蜗神经","位听神经","舌咽神经","迷走神经","副神经","舌下神经","脑神经核","十二对脑神经"],"fallback":null},
      {"file":"autonomic.jpg","category":"神经系统","title":"交感神经与副交感神经","source":"教材图 · 交感神经与副交感神经","keys":["交感神经","副交感神经","内脏运动神经","内脏神经","自主神经","植物神经","交感干","交感神经节","椎旁神经节","椎前神经节","节前纤维","节后纤维","腹腔神经节","肠系膜上神经节","肠系膜下神经节","内脏大神经","内脏小神经","交感神经兴奋"],"fallback":null},
      { file: "brain-section.jpg", category: "神经系统", title: "端脑水平切面（基底核与内囊）", source: "教材图 · 端脑水平切面", keys: ["基底核", "基底神经节", "内囊", "尾状核", "豆状核", "壳核", "苍白球", "屏状核", "杏仁体", "丘脑", "下丘脑", "垂体", "大脑半球", "端脑", "侧脑室", "胼胝体", "大脑皮质", "大脑皮层", "纹状体", "视辐射", "听辐射", "大脑", "脑室", "额叶", "顶叶", "颞叶", "枕叶", "岛叶", "中央前回", "中央后回", "语言中枢", "边缘叶", "海马", "嗅脑", "大脑内侧面", "大脑外侧面"], fallback: null },
      { file: "spinal-cord.jpg", category: "神经系统", title: "脊髓横断面", source: "教材图 · 脊髓横断面（C5—S2）", keys: ["脊髓", "前角", "后角", "侧角", "灰质", "白质", "前索", "后索", "外侧索", "中央管", "灰质连合", "皮质脊髓束", "薄束", "楔束", "脊髓丘脑", "灰质前连合", "灰质后连合", "前正中裂", "后正中沟"], fallback: null },
      { file: "brainstem.jpg", category: "神经系统", title: "脑干腹侧面结构", source: "教材图 · 脑干腹侧面结构", keys: ["脑干", "延髓", "脑桥", "中脑", "脑神经", "动眼", "滑车", "三叉", "展神经", "面神经", "前庭蜗", "舌咽", "迷走", "副神经", "舌下", "锥体", "橄榄", "大脑脚", "小脑", "脑脊液", "反射", "传导束", "神经"], fallback: /神经系统/ },
      { file: "eye.jpg", category: "感觉器", title: "眼球水平切面", source: "人卫版《系统解剖学》第9版 · 眼球水平切面", keys: ["眼球", "角膜", "巩膜", "虹膜", "睫状", "视网膜", "视神经盘", "视盘", "黄斑", "中央凹", "晶状体", "玻璃体", "房水", "瞳孔", "折光", "视器", "眼外肌", "结膜", "泪器", "泪液", "泪腺", "泪点", "泪小管", "泪囊", "鼻泪管", "前房角", "房水循环", "视锥", "视杆", "双极", "节细胞", "盲点", "视神经"], fallback: /感觉器/ },
      { file: "ear.jpg", category: "感觉器", title: "耳的结构（外耳、中耳、内耳）", source: "人卫版《耳鼻咽喉头颈外科学》第9版 · 耳的结构", keys: ["耳", "鼓膜", "鼓室", "听小骨", "锤骨", "砧骨", "镫骨", "咽鼓管", "耳蜗", "半规管", "前庭", "听神经", "听觉", "位置觉", "耳廓", "外耳", "外耳道", "外耳门", "中耳", "内耳", "内耳道", "膜半规管", "骨半规管", "椭圆囊", "球囊", "前庭窗", "蜗窗", "前庭神经", "蜗神经", "听小骨链", "耳蜗管"], fallback: null },
      { file: "heart-conduction.jpg", category: "脉管系统", title: "心传导系", source: "人卫版《系统解剖学》第9版 · 心传导系", keys: ["窦房结", "房室结", "房室束", "希氏束", "结间束", "束支", "浦肯野", "普肯耶", "心传导", "传导系", "心律", "起搏", "正常起搏点", "房室交界", "房室延搁", "普肯耶纤维", "浦肯野纤维"], fallback: null },
      { file: "circulation.jpg", category: "脉管系统", title: "人体的血液循环示意图", source: "人卫版《系统解剖学》第9版 · 血液循环示意图", keys: ["血液循环", "体循环", "肺循环", "大循环", "小循环", "动脉血", "静脉血", "淋巴循环", "血流", "循环途径", "毛细血管", "淋巴", "胸导管", "乳糜池", "淋巴结", "淋巴管", "右淋巴导管", "上腔静脉", "下腔静脉", "颈内静脉", "颈外静脉", "锁骨下静脉", "腋静脉", "头静脉", "贵要静脉", "肘正中静脉", "大隐静脉", "小隐静脉", "股静脉", "腘静脉", "肝门静脉", "门静脉", "奇静脉", "半奇静脉", "静脉角", "静脉瓣", "静脉"], fallback: null },
      { file: "heart.jpg", category: "脉管系统", title: "右心室内部结构", source: "人卫版《系统解剖学》第9版 · 右心室内部结构", keys: ["心脏", "右心室", "左心室", "心室", "右心房", "左心房", "心房", "心瓣", "二尖瓣", "三尖瓣", "主动脉瓣", "肺动脉瓣", "乳头肌", "腱索", "肉柱", "卵圆窝", "室间隔", "房间隔", "冠状窦", "心包", "心包腔", "心包横窦", "心包斜窦", "心包裸区", "心肌", "心壁", "心内膜", "心外膜", "心底", "心尖", "左心耳", "右心耳", "冠状动脉", "左冠状动脉", "右冠状动脉", "前室间支", "后室间支", "旋支"], fallback: /脉管系统/ },
      { file: "arteries.jpg", category: "脉管系统", title: "全身主要动脉", source: "教材图 · 全身主要动脉", keys: ["主动脉弓", "升主动脉", "降主动脉", "胸主动脉", "腹主动脉", "颈总动脉", "颈内动脉", "颈外动脉", "锁骨下动脉", "腋动脉", "肱动脉", "桡动脉", "尺动脉", "髂总动脉", "髂内动脉", "髂外动脉", "股动脉", "腘动脉", "胫前动脉", "胫后动脉", "足背动脉", "腹腔干", "肠系膜上动脉", "肠系膜下动脉", "肾动脉", "脾动脉", "肝总动脉", "胃左动脉", "椎动脉", "基底动脉", "大脑前动脉", "大脑中动脉", "大脑后动脉", "掌浅弓", "掌深弓", "动脉"], fallback: null },
      { file: "larynx.jpg", category: "内脏学", title: "喉腔与喉软骨", source: "《系统解剖学》第9版 · 喉", keys: ["喉", "喉软骨", "甲状软骨", "环状软骨", "杓状软骨", "会厌", "声门", "声带", "前庭襞", "喉腔", "喉前庭", "喉中间腔", "声门下腔", "声韧带", "喉室", "环甲肌", "环杓", "气管"], fallback: null },
      { file: "lung.jpg", category: "内脏学", title: "肺内侧面和肺根结构", source: "教材图 · 肺内侧面和肺根结构", keys: ["肺", "支气管", "胸膜", "纵隔", "呼吸", "肺门", "肺根", "肺叶", "肺段", "肺泡", "胸膜腔", "肋膈隐窝", "肺尖", "肺底", "肺动脉", "肺静脉", "肺动脉干", "鼻", "鼻腔", "鼻旁窦", "鼻中隔", "鼻甲", "嗅区", "呼吸区"], fallback: null },
      { file: "liver-pancreas.jpg", category: "内脏学", title: "胆道、十二指肠和胰（前面）", source: "教材图 · 胆道、十二指肠和胰", keys: ["肝", "胆囊", "胆总管", "胆道", "胆管", "胰", "十二指肠", "胰头", "胰尾", "肝门", "肝小叶", "胰岛", "胆囊管", "肝总管", "胆汁", "肝胰壶腹", "胆囊三角"], fallback: null },
      { file: "intestines.jpg", category: "内脏学", title: "小肠与大肠", source: "人卫版《系统解剖学》第9版 · 小肠与大肠", keys: ["小肠", "空肠", "回肠", "大肠", "盲肠", "阑尾", "结肠", "升结肠", "横结肠", "降结肠", "乙状结肠", "直肠", "肛管", "肛", "回盲瓣", "结肠带", "结肠袋", "肠脂垂", "肠系膜", "回肠末端", "麦氏点", "齿状线", "肛窦", "肛瓣", "直肠壶腹", "直肠横襞", "直肠静脉丛"], fallback: null },
      { file: "stomach.jpg", category: "内脏学", title: "胃的形态和分部", source: "教材图 · 胃的形态和分部", keys: ["胃", "食管", "贲门", "幽门", "胃底", "胃体", "胃窦", "胃大弯", "胃小弯", "胃壁", "胃黏膜", "消化管", "消化", "腹膜", "网膜", "系膜", "口腔", "舌", "牙", "唾液腺", "腮腺", "腮腺导管", "下颌下腺", "舌下腺", "咽"], fallback: /内脏学/ },
      { file: "kidney.jpg", category: "内脏学", title: "人体的泌尿系统", source: "人卫版《系统解剖学》第9版 · 人体的泌尿系统", keys: ["肾", "输尿管", "膀胱", "尿道", "泌尿", "肾上腺", "肾小球", "肾单位", "肾盂", "肾窦", "肾被膜", "肾皮质", "肾髓质", "肾锥体", "肾柱", "肾蒂", "膀胱三角"], fallback: null },
      { file: "spleen.jpg", category: "脉管系统", title: "脾的位置与形态", source: "教材图 · 脾（图9-1）", keys: ["脾", "脾脏", "脾门", "脾切迹", "脾动脉", "脾静脉", "副脾", "脾肿大", "脾被膜", "脾小梁", "白髓", "红髓", "脾功能"], fallback: null },
      { file: "thyroid.jpg", category: "内脏学", title: "甲状腺和甲状旁腺（后面观）", source: "教材图 · 甲状腺和甲状旁腺", keys: ["甲状腺", "甲状旁腺", "甲状腺素", "甲状旁腺激素", "甲状腺左叶", "甲状腺右叶", "甲状腺峡", "甲状舌骨膜", "甲状腺上动脉", "甲状腺下动脉"], fallback: null },
      { file: "male-reproductive.jpg", category: "内脏学", title: "男性生殖系统", source: "教材图 · 男性生殖系统", keys: ["男性生殖", "男性", "睾丸", "附睾", "输精管", "射精管", "精囊", "前列腺", "尿道球腺", "阴茎", "阴囊", "精子", "精索", "男性尿道", "尿道膜部", "尿道海绵体部", "尿道前列腺部", "尿道外口", "舟状窝", "海绵体", "包皮"], fallback: null },
      { file: "female-reproductive.jpg", category: "内脏学", title: "女性内生殖器", source: "教材图 · 女性内生殖器", keys: ["女性生殖", "卵巢", "卵巢动脉", "卵巢静脉", "输卵管", "子宫", "子宫动脉", "子宫静脉", "阴道", "子宫颈", "子宫体", "子宫底", "子宫腔", "子宫内膜", "卵子", "排卵", "黄体", "前庭大腺", "外阴", "会阴", "乳房", "乳腺", "月经", "子宫角", "子宫峡"], fallback: null },
      { file: "skull-base.jpg", category: "运动系统", title: "颅底内面观", source: "教材图 · 颅底内面观", keys: ["颅底", "颅前窝", "颅中窝", "颅后窝", "枕骨大孔", "卵圆孔", "棘孔", "圆孔", "眶上裂", "破裂孔", "内耳门", "颈静脉孔", "蝶骨", "筛板", "垂体窝", "颅盖", "颅骨", "颅", "翼点", "翼腭窝", "颞下窝", "颞骨", "枕骨", "额骨", "顶骨", "蝶鞍", "颅缝"], fallback: null },
      { file: "knee-joint.jpg", category: "运动系统", title: "膝关节（矢状切面）", source: "教材图 · 膝关节矢状切面", keys: ["膝关节", "半月板", "交叉韧带", "前交叉", "后交叉", "侧副韧带", "髌骨", "髌韧带", "关节囊", "滑膜", "关节腔", "关节面", "关节软骨", "关节唇", "关节盘"], fallback: null },
      { file: "vertebrae.jpg", category: "运动系统", title: "椎骨的一般形态与各部特征", source: "教材图 · 椎骨一般形态与各部特征", keys: ["椎骨", "颈椎", "胸椎", "腰椎", "骶骨", "尾骨", "椎体", "椎弓", "椎孔", "椎管", "椎间孔", "横突孔", "棘突", "横突", "肋凹", "寰椎", "枢椎", "骶管裂孔", "骶角", "骶管", "椎间盘", "脊柱", "椎弓根", "椎板", "关节突"], fallback: null },
      { file: "skeleton.jpg", category: "运动系统", title: "全身骨骼（前面观）", source: "教材图 · 全身骨骼前面观", keys: ["全身骨骼", "骨骼", "上肢骨", "下肢骨", "上肢带骨", "下肢带骨", "自由上肢骨", "自由下肢骨", "肩胛骨", "肱骨", "桡骨", "尺骨", "手骨", "腕骨", "掌骨", "指骨", "髋骨", "股骨", "髌骨", "胫骨", "腓骨", "足骨", "跗骨", "跖骨", "趾骨", "骨盆", "胸廓", "胸骨", "肋骨", "锁骨", "肩胛", "骶髂", "坐骨", "耻骨", "髂骨", "足弓", "解剖学姿势", "切面", "方位"], fallback: /绪论|综合/ },
      { file: "muscles.jpg", category: "运动系统", title: "全身肌的配布（前面/后面）", source: "教材图 · 全身肌的配布", keys: ["肌肉", "骨骼肌", "肌群", "肌的辅助装置", "咀嚼肌", "髋肌", "上肢带肌", "腹前外侧壁", "小腿三头肌", "小腿肌", "手肌", "足肌", "前臂肌", "大腿肌", "舌肌", "咽肌", "三角肌", "肱二头肌", "肱三头肌", "胸大肌", "胸小肌", "背阔肌", "斜方肌", "腹直肌", "腹外斜肌", "腹内斜肌", "腹横肌", "臀大肌", "臀中肌", "臀小肌", "股四头肌", "股二头肌", "腓肠肌", "比目鱼肌", "缝匠肌", "咬肌", "颞肌", "面肌", "膈肌", "膈", "肋间肌", "肌腹", "肌腱", "腱鞘", "筋膜", "长收肌", "大收肌", "梨状肌", "胸锁乳突肌", "前锯肌", "冈上肌", "冈下肌", "肩胛下肌", "小圆肌", "大圆肌", "喙肱肌", "旋前圆肌", "指伸肌", "指浅屈肌", "指深屈肌", "拇长", "髂腰肌", "腰方肌", "闭孔内肌"], fallback: null },
      { file: "bone.jpg", category: "运动系统", title: "骨的构造", source: "人卫版《系统解剖学》第9版配套图 · 骨的构造", keys: ["骨膜", "骨密质", "骨松质", "骨髓", "骨质", "长骨", "骨的构造", "骨外膜", "骨内膜", "板障", "骨单位", "骨小梁", "软骨", "关节", "肩关节", "肘关节", "腕关节", "髋关节", "踝关节", "韧带", "骨"], fallback: /运动系统/ }
    ],
    history: [
      { file: "opium-war.jpg", category: "中国近现代史", title: "鸦片战争形势图", source: "统编历史教材常用图 · 鸦片战争形势图", keys: ["鸦片战争", "南京条约", "虎门销烟", "林则徐", "1840", "1841", "1842", "半殖民地半封建", "近代史的开端", "三元里"], fallback: /第1章|第2章/ },
      { file: "xinhai.jpg", category: "中国近现代史", title: "辛亥革命形势图", source: "统编历史教材常用图 · 辛亥革命形势图", keys: ["辛亥革命", "武昌起义", "中华民国", "孙中山", "三民主义", "1911", "1912", "清帝退位", "临时约法", "同盟会", "黄花岗"], fallback: /第3章/ },
      { file: "may-fourth.jpg", category: "中国近现代史", title: "五四运动与中国共产党成立", source: "教材示意图 · 五四运动与中国共产党成立", keys: ["五四", "新文化", "马克思主义", "中国共产党", "中共一大", "1921", "1919", "红船", "新民主主义革命", "李大钊", "陈独秀"], fallback: /第4章/ },
      { file: "long-march.jpg", category: "中国近现代史", title: "中国工农红军长征路线图", source: "统编历史教材常用图 · 中国工农红军长征路线图", keys: ["长征", "遵义会议", "四渡赤水", "泸定桥", "会宁", "1934", "1935", "1936", "红军", "井冈山", "农村包围城市"], fallback: /第5章/ },
      { file: "anti-japanese.jpg", category: "中国近现代史", title: "抗日根据地形势图（1937—1940）", source: "统编历史教材常用图 · 抗日根据地形势图", keys: ["抗日", "抗战", "九一八", "七七", "卢沟桥", "南京大屠杀", "百团大战", "敌后", "正面战场", "西安事变", "延安", "八路军", "新四军"], fallback: /第6章/ },
      { file: "founding-ceremony.jpg", category: "中国近现代史", title: "开国大典（1949年10月1日）", source: "教材常选历史照片 · 开国大典", keys: ["开国大典", "新中国成立", "中华人民共和国成立", "1949", "中国人民站起来", "天安门", "共同纲领", "土地改革", "抗美援朝", "三大改造", "改革开放", "十一届三中全会", "新时代"], fallback: /第7章|第9章|第10章/ }
    ]
  };
  let ui = {
    filter: { type: "", period: "", chapter: "", topic: "", source: "" },
    shuffle: false,
    termSearch: "",
    termCat: "all",
    notesTab: "textbook",
    mockIndex: 0
  };

  /* ---------------- 基础工具 ---------------- */
  function arr(v) { return Array.isArray(v) ? v : []; }
  function str(v) { return v === null || v === undefined ? "" : String(v); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayKey(ts) {
    const d = new Date(ts || Date.now());
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function dayKeyOffset(offset) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + Number(offset || 0));
    return todayKey(d.getTime());
  }
  function esc(s) {
    return str(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escAttr(s) { return esc(s).replace(/\n/g, " "); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function pct(n, d) { return d > 0 ? Math.round((n / d) * 100) : 0; }
  function formatBytes(...args) { return args; }
  function fmtNum(n) { return new Intl.NumberFormat("zh-CN").format(Number(n) || 0); }
  function fmtTime(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h > 0) return h + "时" + (m ? m + "分" : "");
    return m + "分";
  }
  function fmtClock(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    return pad(Math.floor(s / 60)) + ":" + pad(s % 60);
  }
  function dateLabel(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + "/" + d.getDate();
  }
  function uniqueBy(a, key) {
    const seen = new Set();
    return a.filter(function (x) {
      const k = key == null ? x : (typeof key === "function" ? key(x) : x[key]);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  function shuffled(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = b[i]; b[i] = b[j]; b[j] = t;
    }
    return b;
  }

  /* ---------------- 数据规范化 ---------------- */
  function normalizeItem(q, i) {
    const type = TYPE_ORDER.indexOf(q.type) >= 0 ? q.type : "single";
    const chapter = canonChapter(q.chapter || "未分类");
    const item = {
      id: str(q.id || ("item-" + (i + 1))),
      type: type,
      chapter: chapter,
      period: str(q.period || q.topic || ""),
      topic: str(q.topic || chapter || "未分类"),
      stem: str(q.stem || q.title || ""),
      options: arr(q.options).map(str),
      ans: str(q.ans !== undefined ? q.ans : (q.answer !== undefined ? q.answer : "")),
      explanation: str(q.explanation || q.explain || ""),
      source: str(q.source || ""),
      origin: str(q.origin || "人工拓展"),
      keywords: arr(q.keywords).map(str).filter(Boolean),
      keywordFallback: !!q.keywordFallback,
      accepted: arr(q.accepted).map(str).filter(Boolean),
      points: arr(q.points).map(str).filter(Boolean),
      material: str(q.material || ""),
      materialSource: str(q.materialSource || ""),
      year: str(q.year || ""),
      importance: str(q.importance || "")
    };
    if (type === "judge" && item.options.length === 0) item.options = ["正确", "错误"];
    return item;
  }
  function normalizeTerm(t, i) {
    const cat = (t.category === "formal" || t.category === "正式名解") ? "formal" : "excerpt";
    return {
      id: str(t.id || t.name || ("term-" + (i + 1))),
      name: str(t.name || t.term || t.title || ""),
      aliases: arr(t.aliases).map(str).filter(Boolean),
      definition: str(t.definition || t.body || t.explanation || ""),
      category: cat,
      source: str(t.source || ""),
      chapter: canonChapter(t.chapter || "未分类"),
      note: str(t.note || "")
    };
  }
  function normalizeNote(n, i) {
    return {
      id: str(n.id || ("note-" + (i + 1))),
      title: str(n.title || n.name || ""),
      chapter: canonChapter(n.chapter || "未分类"),
      body: str(n.body || n.text || ""),
      source: str(n.source || ""),
      kind: str(n.kind || "textbook"),
      custom: !!n.custom
    };
  }
  function normalizeBank(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const m = r.meta && typeof r.meta === "object" ? r.meta : {};
    return {
      meta: Object.assign({
        title: "中国近现代史纲要",
        brand: "纲要刷题",
        school: "南华大学",
        grade: "沛沛专属",
        major: "",
        profileText: "沛沛专属",
        course: "中国近现代史纲要 / 中国近代史",
        scope: "待确认",
        textbook: "《中国近现代史纲要》（2023 年版）· 默认版本，待确认",
        target: 60,
        examDate: "",
        dailyQuestions: 20,
        dailyMinutes: 30,
        version: "0.1.0",
        dataStatus: "empty",
        dataStatusText: "尚未导入可核验资料。",
        note: ""
      }, m),
      items: arr(r.items).map(normalizeItem).filter(function (q) { return q.id && q.stem; }),
      terms: arr(r.terms).map(normalizeTerm).filter(function (t) { return t.id && t.name; }),
      notes: arr(r.notes).map(normalizeNote).filter(function (n) { return n.id && (n.title || n.body); }),
      timeline: arr(r.timeline).map(function (t, i) {
        return { id: str(t.id || ("tl-" + i)), year: str(t.year || ""), title: str(t.title || ""), text: str(t.text || ""), chapter: canonChapter(t.chapter || ""), source: str(t.source || "") };
      }).filter(function (t) { return t.title; }),
      comparisons: arr(r.comparisons).map(function (c, i) {
        return {
          id: str(c.id || ("cmp-" + i)), title: str(c.title || ""), left: str(c.left || "甲"), right: str(c.right || "乙"),
          rows: arr(c.rows).map(function (x) { return { a: str(x.a || ""), b: str(x.b || ""), note: str(x.note || "") }; }),
          source: str(c.source || "")
        };
      }).filter(function (c) { return c.title; }),
      cards: arr(r.cards).map(function (c, i) {
        return { id: str(c.id || ("card-" + i)), type: str(c.type || "专题"), title: str(c.title || ""), subtitle: str(c.subtitle || ""), body: str(c.body || ""), source: str(c.source || "") };
      }).filter(function (c) { return c.title; }),
      mock: r.mock && typeof r.mock === "object" ? r.mock : null,
      sources: arr(r.sources).map(function (s, i) {
        return Object.assign({ id: str(s.id || ("src-" + i)) }, s);
      })
    };
  }
  function mergeBanks(base, extra) {
    if (!extra) return base;
    const e = normalizeBank(extra);
    const merge = function (a, b) {
      const seen = new Set();
      const out = [];
      a.concat(b).forEach(function (x) {
        if (!x || !x.id || seen.has(x.id)) return;
        seen.add(x.id); out.push(x);
      });
      return out;
    };
    return {
      meta: base.meta,
      items: merge(base.items, e.items),
      terms: merge(base.terms, e.terms),
      notes: merge(base.notes, e.notes),
      timeline: merge(base.timeline, e.timeline),
      comparisons: merge(base.comparisons, e.comparisons),
      cards: merge(base.cards, e.cards),
      mock: base.mock || e.mock,
      sources: merge(base.sources, e.sources)
    };
  }
  function rebuildData() {
    const custom = state.customData || null;
    DATA = mergeBanks(BASE_BANK, custom);
    const customNotes = arr(state.notes && state.notes.custom).map(function (n) {
      return normalizeNote(Object.assign({}, n, { id: n.id || ("custom-note-" + Date.now()), kind: "textbook", custom: true }), 0);
    }).filter(function (n) { return n.id && (n.title || n.body); });
    DATA.notes = DATA.notes.concat(customNotes).filter(function (n, i, all) { return all.findIndex(function (x) { return x.id === n.id; }) === i; });
    ITEM_BY_ID = new Map(DATA.items.map(function (q) { return [q.id, q]; }));
    TERM_BY_ID = new Map();
    TERM_BY_NAME = new Map();
    DATA.terms.forEach(function (t) {
      TERM_BY_ID.set(t.id, t);
      const names = [t.name].concat(t.aliases);
      names.forEach(function (n) { if (n) TERM_BY_NAME.set(n.toLowerCase(), t); });
    });
    const names = Array.from(new Set(DATA.terms.map(function (t) { return t.name; }).concat(
      DATA.terms.flatMap(function (t) { return t.aliases; })
    ))).filter(function (n) { return n.length >= 2; }).sort(function (a, b) { return b.length - a.length; });
    TERM_REGEX = names.length ? new RegExp(names.map(escapeRegExp).join("|"), "g") : null;
    VIRTUAL_TERMS = new Map();
    const hot = {};
    DATA.items.filter(function (q) { return q.origin === "资料原题"; }).forEach(function (q) {
      arr(q.keywords).forEach(function (id) { hot[id] = (hot[id] || 0) + 1; });
    });
    HOT_TERMS = new Set(Object.keys(hot).filter(function (id) {
      return hot[id] >= 8 && id.indexOf("overview-") !== 0;
    }));
  }
  function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  /* ---------------- 状态 ---------------- */
  function defaultState() {
    return {
      version: VERSION,
      settings: { theme: "light", target: Number(BASE_BANK.meta.target) || 60, examDate: BASE_BANK.meta.examDate || "", dailyQuestions: Number(BASE_BANK.meta.dailyQuestions) || 20 },
      progress: {},
      read: {},
      wrong: {},
      rounds: {
        1: { done: {}, skipped: {} },
        2: { done: {}, skipped: {} },
        3: { done: {}, skipped: {} }
      },
      notes: { selected: {}, mastered: {}, custom: [] },
      days: {},
      stats: { answered: 0, correct: 0, seconds: 0 },
      mocks: [],
      customData: null,
      timer: { duration: 25 * 60, remaining: 25 * 60, running: false, endsAt: 0 }
    };
  }
  function migrateAnatomyState(s, d) {
    const attempts = arr(s.attempts);
    const progress = {};
    const days = {};
    let correct = 0;
    attempts.forEach(function (a) {
      if (!a || !a.q) return;
      const p = progress[a.q] || { attempts: 0, correct: 0, lastResult: false, lastAt: 0 };
      p.attempts += 1;
      if (a.c) { p.correct += 1; correct += 1; }
      p.lastResult = !!a.c;
      p.lastAt = Math.max(Number(p.lastAt) || 0, Number(a.t) || 0);
      progress[a.q] = p;
      const day = todayKey(Number(a.t) || Date.now());
      const dd = days[day] || { answered: 0, correct: 0, seconds: 0 };
      dd.answered += 1;
      if (a.c) dd.correct += 1;
      days[day] = dd;
    });
    const wrong = {};
    Object.keys(s.wrong || {}).forEach(function (id) {
      const w = s.wrong[id] || {};
      wrong[id] = { at: Number(w.t) || Date.now() };
    });
    const selected = (s.knowledge && s.knowledge.selected) || {};
    const mastered = (s.knowledge && s.knowledge.mastered) || {};
    const custom = arr(s.knowledge && s.knowledge.custom).map(function (n) {
      return {
        id: n.id || ("custom-" + Date.now()),
        title: n.title || n.body || "自定义知识点",
        body: n.body || "",
        chapter: n.chapter || "自定义",
        source: n.source || "自定义",
        kind: "textbook",
        custom: true
      };
    });
    return {
      version: VERSION,
      settings: {
        theme: s.theme || "light",
        target: Number(d.settings.target) || 40,
        examDate: s.examDate || d.settings.examDate || "",
        dailyQuestions: 20
      },
      progress: progress,
      read: {},
      wrong: wrong,
      rounds: d.rounds,
      notes: { selected: selected, mastered: mastered, custom: custom },
      days: days,
      stats: { answered: attempts.length, correct: correct, seconds: Number(s.usage && s.usage.totalSec) || 0 },
      mocks: arr(s.mockHistory),
      customData: null,
      timer: {
        duration: Number(s.pomodoro && s.pomodoro.focusMin) * 60 || d.timer.duration,
        remaining: Number(s.pomodoro && s.pomodoro.remaining) || d.timer.remaining,
        running: false,
        endsAt: 0
      }
    };
  }
  function loadState() {
    const d = defaultState();
    try {
      let raw = localStorage.getItem(STORE_KEY);
      let migrated = false;
      if (!raw && LEGACY_KEY) {
        raw = localStorage.getItem(LEGACY_KEY);
        if (raw) migrated = true;
      }
      if (!raw) return d;
      let s = JSON.parse(raw);
      if (!s || typeof s !== "object") return d;
      if (ACTIVE_SUBJECT && ACTIVE_SUBJECT.id === "anatomy" && !s.settings && s.attempts) {
        s = migrateAnatomyState(s, d);
        migrated = true;
      }
      const out = Object.assign({}, d, s);
      out.settings = Object.assign({}, d.settings, s.settings || {});
      out.progress = s.progress && typeof s.progress === "object" ? s.progress : {};
      out.read = s.read && typeof s.read === "object" ? s.read : {};
      out.wrong = s.wrong && typeof s.wrong === "object" ? s.wrong : {};
      out.rounds = Object.assign({}, d.rounds, s.rounds || {});
      [1, 2, 3].forEach(function (r) {
        out.rounds[r] = Object.assign({ done: {}, skipped: {} }, out.rounds[r] || {});
        out.rounds[r].done = out.rounds[r].done || {};
        out.rounds[r].skipped = out.rounds[r].skipped || {};
      });
      out.notes = Object.assign({}, d.notes, s.notes || {});
      out.notes.selected = out.notes.selected || {};
      out.notes.mastered = out.notes.mastered || {};
      out.notes.custom = arr(out.notes.custom);
      out.days = s.days && typeof s.days === "object" ? s.days : {};
      out.stats = Object.assign({}, d.stats, s.stats || {});
      out.mocks = arr(s.mocks);
      out.timer = Object.assign({}, d.timer, s.timer || {});
      if (out.timer.running && (!out.timer.endsAt || out.timer.endsAt <= Date.now())) {
        out.timer.running = false;
        out.timer.remaining = out.timer.duration;
      }
      out.customData = s.customData && typeof s.customData === "object" ? s.customData : null;
      if (migrated) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(out)); } catch (e) { /* storage full */ }
      }
      return out;
    } catch (e) {
      return d;
    }
  }
  function save(silent) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      if (!silent) toast("已保存到本机");
    } catch (e) {
      toast("保存失败：浏览器本地存储不可用或已满");
    }
  }
  function addStudySeconds(sec) {
    if (!state) return;
    const n = Math.max(0, Math.round(sec));
    if (!n) return;
    const key = todayKey();
    state.days[key] = state.days[key] || { answered: 0, correct: 0, seconds: 0 };
    state.days[key].seconds = (state.days[key].seconds || 0) + n;
    state.stats.seconds = (state.stats.seconds || 0) + n;
    save(true);
  }
  function flushVisibleTime() {
    const now = Date.now();
    if (document.visibilityState !== "hidden") {
      const delta = Math.floor((now - lastActiveAt) / 1000);
      if (delta > 0 && delta < 3600) addStudySeconds(delta);
    }
    lastActiveAt = now;
  }

  /* ---------------- 主题 ---------------- */
  function applyTheme() {
    if (!state) {
      document.documentElement.setAttribute("data-theme", "light");
      const meta0 = document.querySelector('meta[name="theme-color"]');
      if (meta0) meta0.setAttribute("content", "#7a1f2b");
      return;
    }
    let theme = state.settings.theme || "light";
    if (theme === "auto") {
      theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", theme === "dark" ? "dark" : "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#171513" : "#7a1f2b");
  }

  /* ---------------- 页面基础 ---------------- */
  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2300);
  }
  function topbar(title, sub, actions) {
    const isProfile = sub && DATA && sub === DATA.meta.profileText;
    const mark = (ACTIVE_SUBJECT && ACTIVE_SUBJECT.icon) || "史";
    return '<div class="topbar">' +
      '<div class="brand"><div class="brand-mark">' + esc(mark) + '</div><div><b>' + esc(title || "学习中心") + '</b>' + (isProfile ? '<small class="profile-big">' + esc(sub) + '</small>' : "") + '</div></div>' +
      '<div class="top-actions">' + (actions || '<button class="icon-btn" type="button" data-action="theme" title="切换深浅色" aria-label="切换深浅色">◐</button>') + '</div>' +
      '</div>';
  }
  function emptyBlock(mark, title, text, actions) {
    return '<div class="card empty"><div class="empty-mark">' + esc(mark || "册") + '</div><b>' + esc(title) + '</b><div>' + esc(text) + '</div>' + (actions ? '<div class="btn-row" style="margin-top:12px">' + actions + '</div>' : "") + '</div>';
  }
  function legendHTML() {
    return '<div class="legend-row" aria-label="标注图例">' +
      '<span class="legend-item term">重点名词 · 蓝色实线</span>' +
      '<span class="legend-item num">年代数字 · 橙色点线</span>' +
      '<span class="legend-item concl">高频结论 · 绿色虚线</span>' +
      '<span class="legend-item warn">易错/否定词 · 红色波浪线</span>' +
      '<span class="legend-item wrong">错误选项 · 红色删除线</span>' +
      '</div>';
  }
  function badge(text, cls) { return '<span class="pill ' + (cls || "") + '">' + esc(text) + '</span>'; }
  function typeBadge(t) { return badge(TYPE_LABELS[t] || t, "ink"); }
  function originBadge(o) { return o ? '<span class="source-tag">' + esc(o) + '</span>' : ""; }
  function progressBar(value, total, cls) {
    return '<div class="progress-line ' + (cls || "") + '"><i style="width:' + clamp(pct(value, total), 0, 100) + '%"></i></div>';
  }

  /* ---------------- 科目中心 ---------------- */
  function subjectById(id) {
    return SUBJECTS.find(function (s) { return s.id === id; }) || null;
  }
  function subjectDays(ds) {
    if (!ds) return null;
    const d = new Date(ds + "T00:00:00");
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.ceil((d.getTime() - today.getTime()) / 86400000);
  }
  function subjectSummary(sub) {
    let s = null;
    try {
      s = JSON.parse(localStorage.getItem("studyhub:v1:" + sub.id) || (sub.legacyKey ? localStorage.getItem(sub.legacyKey) : "") || "null");
    } catch (e) { s = null; }
    let answered = 0, correct = 0;
    if (s && s.stats && typeof s.stats === "object") {
      answered = Number(s.stats.answered) || 0;
      correct = Number(s.stats.correct) || 0;
    } else if (s && Array.isArray(s.attempts)) {
      answered = s.attempts.length;
      correct = s.attempts.filter(function (a) { return a && a.c; }).length;
    }
    const total = Number(sub.stats && sub.stats.source) || 0;
    return {
      answered: answered,
      correct: correct,
      accuracy: answered ? Math.round(correct / answered * 100) : 0,
      total: total
    };
  }
  function chapterTitle() {
    return (ACTIVE_SUBJECT && ACTIVE_SUBJECT.labels && ACTIVE_SUBJECT.labels.chapterTitle) || "按章刷题";
  }
  function renderSubjects() {
    let h = '<div class="page hub-page">' +
      '<div class="hub-head"><h1 class="profile-title">' + esc((ACTIVE_SUBJECT && ACTIVE_SUBJECT.profileText) || "沛沛专属") + '</h1></div>' +
      '<div class="subject-grid">';
    if (!SUBJECTS.length) {
      h += emptyBlock("科", "还没有科目", "在 subjects 中加入一个科目配置和题库。", "");
    }
    SUBJECTS.forEach(function (sub) {
      const sm = subjectSummary(sub);
      const saved = savedSessionSummary(sub);
      const days = subjectDays(sub.examDate);
      const total = Number(sub.hubTotal) || Number(sub.stats && (sub.stats.source || sub.stats.items)) || 0;
      h += '<button class="subject-card" style="--subject-accent:' + escAttr(sub.accent || "#a61b29") + '" type="button" data-action="open-subject" data-subject="' + escAttr(sub.id) + '">' +
        '<span class="subject-icon">' + esc(sub.icon || "科") + '</span>' +
        '<span class="subject-body"><b>' + esc(sub.name) + '</b>' +
        '<span class="subject-meta">目标 ' + esc(sub.target || 60) + ' · ' + (days === null ? "考试日期待定" : (days < 0 ? "已结束" : days + " 天后考试")) + '</span>' +
        progressBar(sm.answered, total) +
        '<span class="subject-meta">已刷 ' + fmtNum(sm.answered) + ' / ' + fmtNum(total) + ' · 正确率 ' + sm.accuracy + '%</span>' +
        (saved ? '<span class="subject-resume">继续上次 · ' + saved.current + ' / ' + saved.total + ' 题</span>' : '') +
        '</span>' +
        '<span class="subject-arrow">›</span></button>';
    });
    h += '</div></div>';
    return h;
  }

  /* ---------------- 日期 / 统计计算 ---------------- */
  function examCountdown() {
    const ds = state.settings.examDate || DATA.meta.examDate || "";
    if (!ds) return null;
    const d = new Date(ds + "T00:00:00");
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.ceil((d.getTime() - today.getTime()) / 86400000);
  }
  function readPlan() {
    const src = sourceItems();
    const today = todayKey();
    let unseen = 0, due = 0, mastered = 0, todaySeen = 0;
    src.forEach(function (q) {
      const r = state.read && state.read[q.id];
      if (!r) { unseen += 1; return; }
      if (r.lastDay === today) todaySeen += 1;
      if ((r.stage || 0) >= 5) mastered += 1;
      else if (!r.due || r.due <= today) due += 1;
    });
    const left = examCountdown();
    const days = Math.max(1, left === null ? 7 : left);
    return {
      total: src.length, unseen: unseen, due: due, mastered: mastered,
      todaySeen: todaySeen, days: days,
      perDay: unseen ? Math.ceil(unseen / days) : 0
    };
  }
  function readDateForStage(stage) {
    const add = [1, 2, 4, 7, 14][Math.min(4, Math.max(0, Number(stage || 1) - 1))];
    return dayKeyOffset(add);
  }
  function recordRead(q, known) {
    if (!q) return;
    if (!state.read || typeof state.read !== "object") state.read = {};
    const today = todayKey();
    const r = state.read[q.id] || { seen: 0, stage: 0, due: today, lastDay: "", again: 0 };
    r.seen = (Number(r.seen) || 0) + 1;
    r.lastDay = today;
    r.lastAt = Date.now();
    if (known) {
      r.stage = Math.min(5, (Number(r.stage) || 0) + 1);
      r.due = readDateForStage(r.stage);
    } else {
      r.stage = Math.max(0, (Number(r.stage) || 0) - 1);
      r.again = (Number(r.again) || 0) + 1;
      r.due = today;
    }
    state.read[q.id] = r;
    save(true);
  }
  function hotTermsFor(q) {
    const list = termsForQuestion(q);
    const hot = list.filter(function (x) { return HOT_TERMS.has(x.term.id); });
    const chosen = hot.length ? hot : list.filter(function (x) {
      return !x.fallback && x.term.category === "formal" && x.term.id.indexOf("overview-") !== 0;
    });
    return chosen.slice(0, 2);
  }
  function overallStats() {
    return {
      answered: Number(state.stats.answered) || 0,
      correct: Number(state.stats.correct) || 0,
      seconds: Number(state.stats.seconds) || 0,
      accuracy: pct(Number(state.stats.correct) || 0, Number(state.stats.answered) || 0),
      wrong: Object.keys(state.wrong || {}).length
    };
  }
  function todayStats() {
    const d = state.days[todayKey()] || {};
    return { answered: Number(d.answered) || 0, correct: Number(d.correct) || 0, seconds: Number(d.seconds) || 0 };
  }
  function studiedOn(dayOffset) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOffset);
    const key = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    const rec = state.days[key];
    return !!(rec && ((rec.answered || 0) > 0 || (rec.seconds || 0) >= 60));
  }
  function streakDays() {
    // 今天还没开始时，连续天数可以从昨天算起；中间断一天就归零。
    let start = studiedOn(0) ? 0 : (studiedOn(1) ? 1 : -1);
    if (start < 0) return 0;
    let count = 0;
    for (let i = start; i < 3650; i++) {
      if (studiedOn(i)) count++;
      else break;
    }
    return count;
  }
  function sourceItems() { return DATA.items.filter(function (q) { return q.origin === "资料原题"; }); }
  function chapterNo(name) {
    const s = String(name || "");
    const digit = s.match(/^第\s*(\d+)\s*章/);
    if (digit) return Number(digit[1]);
    const cn = s.match(/^第\s*([一二三四五六七八九十]+)\s*章/);
    if (cn) {
      const map = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
      const raw = cn[1];
      if (raw.length === 1) return map[raw];
      if (raw[0] === "十") return 10 + (map[raw[1]] || 0);
      return (map[raw[0]] || 0) * 10 + (map[raw[1]] || 0);
    }
    return 999;
  }
  function shortChapter(name) {
    const s = String(name || "");
    const cn = s.match(/^第[一二三四五六七八九十]+章/);
    if (cn) return cn[0];
    const m = s.match(/^第\s*(\d+)\s*章/);
    return m ? "第" + m[1] + "章" : s;
  }
  function canonChapter(name) {
    const s = String(name || "");
    const n = chapterNo(s);
    return n > 0 && n < 999 ? "第" + n + "章" : s;
  }

  /* ---------------- 词条和标注 ---------------- */
  function findTerm(token) {
    if (!token) return null;
    const raw = String(token).trim();
    return TERM_BY_ID.get(raw) || TERM_BY_NAME.get(raw.toLowerCase()) || null;
  }
  function virtualTerm(id, token, q, fallback) {
    if (VIRTUAL_TERMS.has(id)) return VIRTUAL_TERMS.get(id);
    const name = token || (q && (q.period || q.chapter)) || "中国近现代史";
    const t = {
      id: id,
      name: name,
      aliases: [],
      definition: fallback
        ? "本题没有配置独立关键词词条，暂以所属章节/时期作兜底。请结合教材或老师资料补充完整定义。"
        : "该关键词的词条尚未补充。请以教材和老师资料为准。",
      category: "excerpt",
      source: fallback ? "兜底词条（待补）" : "关键词词条待补",
      chapter: (q && q.chapter) || "未分类",
      note: fallback ? "兜底" : "待补"
    };
    VIRTUAL_TERMS.set(id, t);
    return t;
  }
  function termsForQuestion(q) {
    const out = [];
    const seen = new Set();
    function add(t, fallback) {
      if (!t || seen.has(t.id)) return;
      seen.add(t.id);
      out.push({ term: t, fallback: !!fallback });
    }
    arr(q.keywords).forEach(function (token) {
      const t = findTerm(token);
      if (t) add(t, !!(q.keywordFallback && t.id.indexOf("overview-") === 0));
      else {
        const v = virtualTerm("kw:" + token, token, q, false);
        add(v, false);
      }
    });
    if (out.length) return out;
    // 没配 keywords 时，先用题干/选项/解析中出现的正式词条自动匹配
    const hay = [q.stem, arr(q.options).join(" "), q.explanation].join(" ");
    const names = Array.from(new Set(DATA.terms.flatMap(function (t) { return [t.name].concat(t.aliases); })))
      .filter(function (n) { return n && n.length >= 2 && hay.indexOf(n) >= 0; })
      .sort(function (a, b) { return b.length - a.length; }).slice(0, 3);
    names.forEach(function (n) {
      const t = findTerm(n);
      if (t) add(t, false);
    });
    if (out.length) return out;
    // 兜底：必须明确标为兜底
    const base = (q.period || q.chapter || "中国近现代史");
    const overview = DATA.terms.find(function (t) { return t.id === ("overview-" + base) || t.name === (base + "概述"); });
    if (overview) add(overview, true);
    else add(virtualTerm("fallback:" + base, base + "概述", q, true), true);
    return out;
  }
  function annotate(text, opts) {
    const source = str(text);
    if (!source) return "";
    const options = opts || {};
    if (options.plain) return esc(source);
    const marks = [];
    function pushMatches(re, type) {
      if (!re) return;
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(source))) {
        if (!m[0]) { re.lastIndex++; continue; }
        marks.push({ start: m.index, end: m.index + m[0].length, type: type, text: m[0] });
      }
    }
    if (options.terms !== false && TERM_REGEX) pushMatches(TERM_REGEX, "term");
    pushMatches(/(?:18|19|20)\d{2}年(?:\d{1,2}月)?|\d{1,2}月\d{1,2}日/g, "num");
    pushMatches(/标志着|根本原因|最主要|第一次|第一个|开端|转折点|性质是|历史意义|正式形成/g, "concl");
    pushMatches(/不正确|错误|不属于|除外|不包括|不是|无关|失败|没有/g, "warn");
    const prio = { term: 1, num: 2, concl: 3, warn: 4 };
    marks.sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start) || prio[a.type] - prio[b.type]; });
    let pos = 0, html = "";
    marks.forEach(function (m) {
      if (m.start < pos) return;
      html += esc(source.slice(pos, m.start));
      if (m.type === "term") {
        const real = TERM_BY_NAME.get(m.text.toLowerCase());
        if (real) {
          html += '<span role="button" tabindex="0" class="hl-term" data-action="term" data-term="' + escAttr(real.id) + '">' + esc(m.text) + '</span>';
        } else {
          html += esc(m.text);
        }
      } else {
        html += '<span class="hl-' + m.type + '">' + esc(m.text) + '</span>';
      }
      pos = m.end;
    });
    html += esc(source.slice(pos));
    return html;
  }
  function keywordHTML(q) {
    const list = termsForQuestion(q);
    if (!list.length) return "";
    return '<div class="keywords">' +
      list.map(function (x) {
        return '<button type="button" class="term-chip ' + (x.fallback ? "fallback" : "") + '" data-action="term" data-term="' + escAttr(x.term.id) + '">' + esc(x.term.name) + '</button>';
      }).join("") + '</div>';
  }
  function openTerm(id) {
    let t = TERM_BY_ID.get(id) || VIRTUAL_TERMS.get(id);
    if (!t) {
      t = virtualTerm("missing:" + id, "待补词条", null, false);
    }
    const sheet = document.getElementById("termSheet");
    if (!sheet) return;
    document.getElementById("termSheetTitle").textContent = t.name || "名词解释";
    const meta = document.getElementById("termSheetMeta");
    meta.innerHTML = "";
    meta.hidden = true;
    document.getElementById("termSheetBody").innerHTML = annotate(t.definition || "（暂无释义）", { terms: false });
    const src = document.getElementById("termSheetSrc");
    src.textContent = "";
    src.hidden = true;
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeTerm() {
    const sheet = document.getElementById("termSheet");
    if (sheet) sheet.hidden = true;
    document.body.style.overflow = "";
  }

  /* ---------------- 答题判分 ---------------- */
  function normText(s) { return str(s).toLowerCase().replace(/[\s，。、；：！？,.?:;!"'“”‘’（）()《》〈〉【】\[\]]/g, ""); }
  function answerLetters(q) {
    const raw = str(q.ans).toUpperCase();
    const letters = raw.replace(/[^A-H]/g, "");
    return letters ? letters.split("").filter(function (x, i, a) { return a.indexOf(x) === i; }).sort() : [];
  }
  function judgeIsTrue(v) {
    const s = str(v).trim().toLowerCase();
    return ["正确", "对", "√", "t", "true", "1", "是", "a"].indexOf(s) >= 0;
  }
  function judgeAnswer(q) {
    if (answerLetters(q).length === 1) return judgeIsTrue(answerLetters(q)[0]);
    return judgeIsTrue(q.ans);
  }
  function fillAccepted(q) {
    if (q.accepted.length) return q.accepted.slice();
    return str(q.ans).split(/[|｜]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function checkObjective(q, selected, value) {
    if (q.type === "single" || q.type === "multi") {
      const letters = answerLetters(q);
      const sel = selected.slice().sort();
      if (letters.length) {
        if (q.type === "single") return sel.length === 1 && sel[0] === letters[0];
        return sel.length === letters.length && sel.every(function (x, i) { return x === letters[i]; });
      }
      return arr(q.options).findIndex(function (o) { return selected.indexOf(o) >= 0; }) >= 0 && normText(selected[0]) === normText(q.ans);
    }
    if (q.type === "judge") {
      const sel = selected[0];
      const selTrue = sel === "A" || sel === "正确" || sel === "对" || sel === "√" || sel === "true" || sel === "T";
      return selTrue === judgeAnswer(q);
    }
    if (q.type === "fill") {
      const v = normText(value);
      return !!v && fillAccepted(q).some(function (a) { return normText(a) === v; });
    }
    return false;
  }
  function correctAnswerText(q) {
    if (q.type === "single" || q.type === "multi") {
      const letters = answerLetters(q);
      if (!letters.length) return q.ans;
      return letters.map(function (l) {
        const idx = l.charCodeAt(0) - 65;
        const opt = q.options[idx];
        return opt ? l + ". " + opt : l;
      }).join(" / ");
    }
    if (q.type === "judge") return judgeAnswer(q) ? "正确" : "错误";
    if (q.type === "fill") return fillAccepted(q).join(" / ");
    return q.ans || "（参考答案待补充）";
  }
  function usefulExplanation(q) {
    let e = str(q && (q.explanation || q.explain)).trim();
    if (!e) return "";
    e = e.replace(/^通俗解析[：:]\s*/, "").trim();
    e = e.replace(/^原题正确选项是[：:]?\s*[A-H][。.；;]?\s*(?:这个选项不在其中[。.]?)?/i, "").trim();
    if (!e) return "";
    if (/^这个选项(?:不)?在其中[。.]?$/.test(e)) return "";
    if (/^(暂无解析|暂无解释|无解析|暂无|无)[。.!！]?$/.test(e)) return "";
    if (/^资料原句关键词是/.test(e)) return e.replace(/^资料原句关键词是/, "").trim();
    const kw = e.match(/关键词[“「"]([^”」"]+)[”」"][：:][\s\S]+/);
    if (kw) return kw[0].trim();
    if (/先分点作答|参考答案按点给分/.test(e)) return "";
    if (/^本题考查/.test(e) && /先抓题干|先记住答案|题干没有匹配|对应正确项|再对应正确/.test(e)) return "";
    if (/^(判断题重点核对|先看题干要求|先读题干)/.test(e)) return "";
    return e;
  }
  function aiButton(q, label) {
    if (!q || !q.id) return "";
    return '<button class="btn tiny-btn ai-btn" type="button" data-action="ask-ai" data-qid="' + escAttr(q.id) + '">' + esc(label || "问 AI：为什么选这个") + '</button>';
  }
  function isObjective(type) { return ["single", "multi", "judge", "fill"].indexOf(type) >= 0; }
  function recordAnswer(q, ok, roundNo) {
    const p = state.progress[q.id] || { attempts: 0, correct: 0 };
    p.attempts += 1;
    if (ok) p.correct += 1;
    p.lastResult = !!ok;
    p.lastAt = Date.now();
    state.progress[q.id] = p;
    state.stats.answered = (state.stats.answered || 0) + 1;
    if (ok) state.stats.correct = (state.stats.correct || 0) + 1;
    const key = todayKey();
    state.days[key] = state.days[key] || { answered: 0, correct: 0, seconds: 0 };
    state.days[key].answered = (state.days[key].answered || 0) + 1;
    if (ok) state.days[key].correct = (state.days[key].correct || 0) + 1;
    if (ok) delete state.wrong[q.id];
    else if (!q.ephemeral) state.wrong[q.id] = { at: Date.now() };
    if (roundNo) {
      const r = state.rounds[roundNo];
      r.done[q.id] = ok ? "correct" : "wrong";
      r.skipped[q.id] = false;
    }
    save(true);
  }

  /* ---------------- 未完成练习保存 / 恢复 ---------------- */
  function sessionStoreKey() { return STORE_KEY + ":session"; }
  function clearSavedSession() {
    try { localStorage.removeItem(sessionStoreKey()); } catch (e) { /* ignore */ }
    clearTimeout(sessionSaveTimer);
  }
  function saveSession() {
    if (!SESSION) return;
    try {
      if (SESSION.done || SESSION.mode === "termguess") {
        localStorage.removeItem(sessionStoreKey());
        return;
      }
      if (!SESSION.pausedAt) {
        SESSION.elapsed = sessionSeconds();
        SESSION.startedAt = Date.now();
      }
      localStorage.setItem(sessionStoreKey(), JSON.stringify(SESSION));
    } catch (e) { /* storage may be full or unavailable */ }
  }
  function saveSessionSoon() {
    clearTimeout(sessionSaveTimer);
    sessionSaveTimer = setTimeout(saveSession, 120);
  }
  function pauseSessionClock() {
    if (!SESSION || SESSION.done || SESSION.pausedAt) return;
    SESSION.elapsed = sessionSeconds();
    SESSION.pausedAt = Date.now();
  }
  function resumeSessionClock() {
    if (!SESSION || SESSION.done || !SESSION.pausedAt) return;
    SESSION.startedAt = Date.now();
    SESSION.pausedAt = 0;
  }
  function loadSavedSession() {
    if (SESSION) return SESSION;
    try {
      const raw = localStorage.getItem(sessionStoreKey());
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || !Array.isArray(s.ids) || !s.ids.length || s.done || s.mode === "termguess") {
        clearSavedSession();
        return null;
      }
      const ids = s.ids.filter(function (id) { return ITEM_BY_ID.has(id); });
      if (!ids.length) { clearSavedSession(); return null; }
      const currentId = s.ids[s.index];
      let idx = ids.indexOf(currentId);
      if (idx < 0) idx = Math.min(Math.max(0, Number(s.index) || 0), ids.length - 1);
      s.ids = ids;
      s.index = idx;
      s.answers = (s.answers && typeof s.answers === "object") ? s.answers : {};
      s.draft = (s.draft && typeof s.draft === "object") ? s.draft : { selected: [], value: "" };
      if (!Array.isArray(s.draft.selected)) s.draft.selected = [];
      s.drafts = (s.drafts && typeof s.drafts === "object" && !Array.isArray(s.drafts)) ? s.drafts : {};
      s.revealedIds = (s.revealedIds && typeof s.revealedIds === "object" && !Array.isArray(s.revealedIds)) ? s.revealedIds : {};
      s.revealed = !!s.revealed;
      if (s.revealed && currentId) s.revealedIds[currentId] = true;
      s.correct = Number(s.correct) || 0;
      s.total = Number(s.total) || 0;
      s.skipped = Number(s.skipped) || 0;
      s.elapsed = Math.max(0, Number(s.elapsed) || 0);
      s.startedAt = Date.now();
      s.pausedAt = 0;
      s.endedAt = 0;
      s.done = false;
      SESSION = s;
      /* 已记录在本次练习里的错题，若错题本因旧版本异常没写入，这里补回。 */
      let repair = false;
      Object.keys(s.answers).forEach(function (id) {
        const a = s.answers[id];
        const q = ITEM_BY_ID.get(id);
        if (q && a && a.ok === false && !q.ephemeral && state && !state.wrong[id]) {
          state.wrong[id] = { at: Date.now() };
          repair = true;
        }
      });
      if (repair && state) save(true);
      saveSession();
      return SESSION;
    } catch (e) {
      clearSavedSession();
      return null;
    }
  }
  function savedSessionSummary(sub) {
    try {
      const raw = localStorage.getItem("studyhub:v1:" + sub.id + ":session");
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || !Array.isArray(s.ids) || !s.ids.length || s.done) return null;
      return { current: Math.max(1, Number(s.index || 0) + 1), total: s.ids.length, mode: s.mode || "", title: s.title || "刷题" };
    } catch (e) { return null; }
  }

  /* ---------------- 路由 / 导航 ---------------- */
  function routeInfo() {
    const rawHash = location.hash || "";
    if (!rawHash || rawHash === "#" || rawHash === "#/") {
      return { route: "subjects", query: new URLSearchParams(""), subject: "" };
    }
    const raw = rawHash.replace(/^#\/?/, "");
    const parts = raw.split("?");
    const query = new URLSearchParams(parts[1] || "");
    return { route: parts[0] || "subjects", query: query, subject: query.get("subject") || "" };
  }
  function go(path) {
    let p = String(path || "home").replace(/^#?\/?/, "");
    if (p === "subjects") {
      p = "subjects";
    } else if (ACTIVE_SUBJECT && !/[?&]subject=/.test(p)) {
      p += (p.indexOf("?") >= 0 ? "&" : "?") + "subject=" + encodeURIComponent(ACTIVE_SUBJECT.id);
    }
    const target = "#/" + p;
    if (location.hash === target) render();
    else location.hash = target;
  }
  function loadSubjectScript(sub) {
    return new Promise(function (resolve, reject) {
      try { delete window.__DATA__; } catch (e) { window.__DATA__ = undefined; }
      const s = document.createElement("script");
      s.src = sub.dataUrl + (sub.dataVersion ? "?v=" + encodeURIComponent(sub.dataVersion) : "");
      s.async = true;
      s.onload = function () {
        let data = window.__DATA__ || null;
        try { delete window.__DATA__; } catch (e) { window.__DATA__ = undefined; }
        if (s.parentNode) s.parentNode.removeChild(s);
        if (data) resolve(data);
        else reject(new Error("empty subject data"));
      };
      s.onerror = function () {
        if (s.parentNode) s.parentNode.removeChild(s);
        reject(new Error("subject data failed"));
      };
      document.head.appendChild(s);
    });
  }
  async function ensureSubject(sub) {
    if (ACTIVE_SUBJECT && ACTIVE_SUBJECT.id === sub.id && state && DATA) return true;
    const token = ++loadToken;
    ACTIVE_SUBJECT = null;
    state = null;
    DATA = null;
    SESSION = null;
    MSESSION = null;
    ui.filter = { type: "", period: "", chapter: "", topic: "", source: "" };
    ui.termSearch = "";
    ui.mockIndex = 0;
    BASE_BANK = normalizeBank({});
    try {
      const raw = await loadSubjectScript(sub);
      if (token !== loadToken) return false;
      STORE_KEY = "studyhub:v1:" + sub.id;
      LEGACY_KEY = sub.legacyKey || "";
      ACTIVE_SUBJECT = sub;
      BASE_BANK = normalizeBank(raw || {});
      BASE_BANK.meta.brand = sub.brand || BASE_BANK.meta.brand;
      BASE_BANK.meta.profileText = sub.profileText || BASE_BANK.meta.profileText;
      BASE_BANK.meta.target = sub.target || BASE_BANK.meta.target;
      BASE_BANK.meta.examDate = sub.examDate || BASE_BANK.meta.examDate;
      BASE_BANK.meta.name = sub.name || BASE_BANK.meta.name;
      BASE_BANK.meta.subjectId = sub.id;
      if (sub.stats && sub.stats.items && BASE_BANK.items.length !== sub.stats.items) {
        /* 数据文件与配置不一致时，界面仍按真实数据渲染 */
      }
      state = loadState();
      rebuildData();
      loadSavedSession();
      applyTheme();
      return true;
    } catch (e) {
      if (token === loadToken) { ACTIVE_SUBJECT = null; state = null; }
      return false;
    }
  }
  function render() {
    const info = routeInfo();
    const main = document.getElementById("main");
    if (!main) return;
    const seq = ++renderSeq;
    if (info.route === "subjects") {
      loadToken++;
      ACTIVE_SUBJECT = null;
      state = null;
      DATA = null;
      SESSION = null;
      MSESSION = null;
      BASE_BANK = normalizeBank({});
      document.body.classList.add("hub-mode");
      document.body.classList.remove("in-quiz");
      document.documentElement.setAttribute("data-theme", "light");
      main.innerHTML = renderSubjects();
      renderTabbar("subjects");
      markViewAndMaybeScroll("subjects");
      return;
    }
    document.body.classList.remove("hub-mode");
    let sub = info.subject ? subjectById(info.subject) : null;
    if (!sub && ACTIVE_SUBJECT) sub = ACTIVE_SUBJECT;
    if (!sub) sub = subjectById("history") || SUBJECTS[0];
    if (!sub) {
      main.innerHTML = emptyBlock("科", "还没有科目", "在 subjects 中加入一个科目配置和题库。", "");
      renderTabbar("subjects");
      markViewAndMaybeScroll("nosub");
      return;
    }
    closeTermIfRouteChanged();
    if (!ACTIVE_SUBJECT || ACTIVE_SUBJECT.id !== sub.id || !DATA || !state) {
      main.innerHTML = '<div class="loading">正在打开科目…</div>';
      markViewAndMaybeScroll("loading|" + sub.id);
      ensureSubject(sub).then(function (ok) {
        if (seq !== renderSeq) return;
        if (!ok) {
          main.innerHTML = emptyBlock("科", "题库没有加载成功", "检查网络后再试一次。", '<button class="btn primary" data-action="subjects">回到科目中心</button>');
          renderTabbar("subjects");
          return;
        }
        render();
      });
      return;
    }
    const route = info.route;
    if (route !== "quiz") closeQuizNav();
    applyTheme();
    document.body.classList.toggle("in-quiz", route === "quiz" && !!SESSION && !SESSION.done);
    let html = "";
    switch (route) {
      case "home": html = renderHome(); break;
      case "quiz": html = renderQuizRoute(); break;
      case "rounds": html = renderRounds(); break;
      case "notes": html = renderNotes(); break;
      case "gallery": html = renderGallery(); break;
      case "terms": html = renderTerms(); break;
      case "stats": html = renderStats(); break;
      case "wrong": html = renderWrong(); break;
      case "mock": html = renderMock(); break;
      case "pomodoro": html = renderPomodoro(); break;
      case "data": html = renderData(); break;
      case "settings": html = renderSettings(); break;
      case "sources": html = renderSources(); break;
      case "me": html = renderMe(); break;
      default: html = renderHome();
    }
    main.innerHTML = html;
    renderTabbar(route);
    markViewAndMaybeScroll(viewKey(info, sub));
  }
  let renderSeq = 0;
  let lastViewKey = "";
  function viewKey(info, sub) {
    let key = info.route + "|" + (sub ? sub.id : "") + "|" + (location.hash || "");
    if (info.route === "quiz" && SESSION) {
      const qid = SESSION.ids && SESSION.ids[SESSION.index] ? SESSION.ids[SESSION.index] : "";
      key += "|q:" + qid + "|done:" + (SESSION.done ? "1" : "0");
    } else if (info.route === "mock" && MSESSION) {
      key += "|m:" + (MSESSION.phase || "") + ":" + String(MSESSION.index || 0);
    }
    if (ui) {
      key += "|nt:" + (ui.notesTab || "") + "|tc:" + (ui.termCat || "");
      if (ui.filter) key += "|f:" + [ui.filter.type, ui.filter.chapter, ui.filter.period, ui.filter.topic, ui.filter.source].join(",");
    }
    return key;
  }
  function markViewAndMaybeScroll(key) {
    if (key === lastViewKey) return;
    lastViewKey = key;
    try { window.scrollTo(0, 0); } catch (err) { /* jsdom / embedded webviews */ }
  }
  let lastRouteForTerm = "";
  function closeTermIfRouteChanged() {
    const r = routeInfo().route;
    if (r !== lastRouteForTerm) {
      closeTerm();
      lastRouteForTerm = r;
    }
  }
  function renderTabbar(route) {
    const nav = document.getElementById("tabbar");
    if (!nav) return;
    if (route === "subjects") {
      nav.innerHTML = "";
      nav.hidden = true;
      return;
    }
    nav.hidden = false;
    const active = ROUTE_TABS[route] || "";
    const tabs = [
      { key: "home", label: "首页", ico: "⌂", path: "home" },
      { key: "quiz", label: "刷题", ico: "✎", path: "quiz" },
      { key: "notes", label: "教材", ico: "册", path: "notes" },
      { key: "terms", label: "词条", ico: "释", path: "terms" },
      { key: "me", label: "我的", ico: "我", path: "me" }
    ];
    nav.innerHTML = tabs.map(function (t) {
      return '<button class="tab ' + (active === t.key ? "active" : "") + '" type="button" data-action="nav" data-path="' + t.path + '"><span class="tab-ico">' + t.ico + '</span>' + t.label + '</button>';
    }).join("");
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    const savedSession = savedSessionSummary(ACTIVE_SUBJECT);
    const st = overallStats(), cnt = examCountdown();
    const src = sourceItems();
    const target = Number(state.settings.target) || Number(DATA.meta.target) || 60;
    const hasBank = DATA.items.length > 0;

    let h = '<div class="page">';
    h += topbar(DATA.meta.brand || "纲要刷题", "", '<button class="icon-btn" type="button" data-action="subjects" title="科目中心" aria-label="科目中心">科</button><button class="icon-btn" type="button" data-action="theme" title="切换深浅色" aria-label="切换深浅色">◐</button>');
    h += '<section class="hero">' +
      '<h1 class="profile-title">' + esc(DATA.meta.profileText || "沛沛专属") + '</h1>' +
      '<div class="hero-metrics">' +
      '<div class="hero-metric"><b>' + target + '</b><span>目标</span></div>' +
      '<div class="hero-metric"><b>' + (cnt === null ? "—" : (cnt < 0 ? "已结束" : cnt + "天")) + '</b><span>距考试</span></div>' +
      '<div class="hero-metric"><b>' + st.accuracy + '<small style="font-size:11px">%</small></b><span>正确率</span></div>' +
      '</div>' +
      '<div class="hero-actions">' +
      (hasBank ? '<button class="btn primary" type="button" data-action="nav" data-path="quiz">开始刷题</button>' : '<button class="btn primary" type="button" data-action="nav" data-path="data">导入题库</button>') +
      '<button class="btn" type="button" data-action="nav" data-path="wrong">错题本</button>' +
      '</div>' +
      '</section>';

    if (hasBank && savedSession && savedSession.mode !== "termguess") {
      h += '<button class="card resume-card" type="button" data-action="resume-session">' +
        '<span class="resume-kicker">继续上次</span>' +
        '<span class="resume-title">' + esc(savedSession.title || "刷题") + '</span>' +
        '<span class="resume-meta">第 ' + savedSession.current + ' / ' + savedSession.total + ' 题</span>' +
        '</button>';
    }

    if (hasBank) {
      const plan = readPlan();
      const dailyTarget = Math.max(1, plan.perDay + plan.due);
      h += '<section class="read-plan">' +
        '<div class="read-plan-head"><b>' + plan.days + ' 天过完 ' + fmtNum(plan.total) + ' 题</b></div>' +
        progressBar(plan.todaySeen, dailyTarget) +
        '<div class="read-plan-foot"><span>今日 ' + fmtNum(plan.todaySeen) + ' / ' + fmtNum(dailyTarget) + '</span><button class="btn primary" type="button" data-action="start-read">看题背答案</button></div>' +
        '</section>';
    }
    if (!hasBank) {
      h += '<div class="notice warn">还没有题库，请先导入学习资料。</div>';
    }

    const chapters = uniqueBy(src.map(function (q) { return q.chapter; }).filter(Boolean)).sort(function (a, b) { return chapterNo(a) - chapterNo(b); });
    if (chapters.length) {
      h += '<div class="section-head"><h2>' + esc(chapterTitle()) + '</h2></div>';
      h += '<div class="chapter-grid">';
      chapters.forEach(function (ch) {
        const n = src.filter(function (q) { return q.chapter === ch; }).length;
        h += '<button class="chapter-btn" type="button" data-action="start-chapter" data-chapter="' + escAttr(ch) + '"><b>' + esc(shortChapter(ch)) + '</b><span>' + Math.min(n, BATCH_SIZE) + ' 题/组</span></button>';
      });
      h += '</div>';
    }

    h += '<div class="section-head"><h2>常用</h2></div>';
    h += '<div class="quick-grid">' +
      quickCard("教材图库", "gallery", "图") +
      quickCard("错题本", "wrong", "↺") +
      quickCard("模拟考", "mock", "◎") +
      quickCard("教材过关", "notes", "册") +
      quickCard("名词解释", "terms", "释") +
      '</div>';
    h += '</div>';
    return h;
  }
  function renderGallery() {
    const subjectId = ACTIVE_SUBJECT && ACTIVE_SUBJECT.id ? ACTIVE_SUBJECT.id : "";
    const figs = arr(AI_FIGURES[subjectId] || []).slice();
    const groups = [];
    const groupMap = {};
    figs.forEach(function (fig) {
      const cat = fig.category || "知识点图";
      if (!groupMap[cat]) { groupMap[cat] = { name: cat, items: [] }; groups.push(groupMap[cat]); }
      groupMap[cat].items.push(fig);
    });
    let h = '<div class="page">';
    h += topbar("教材图库", "", '<button class="icon-btn" type="button" data-action="nav" data-path="home" title="返回首页" aria-label="返回首页">⌂</button><button class="icon-btn" type="button" data-action="nav" data-path="quiz" title="去刷题" aria-label="去刷题">✎</button><button class="icon-btn" type="button" data-action="theme" title="切换深浅色" aria-label="切换深浅色">◐</button>');
    h += '<section class="gallery-hero">' +
      '<div class="gallery-kicker">知识点图库</div>' +
      '<h1>教材图库</h1>' +
      '<p>按系统整理 ' + figs.length + ' 张教材图。刷题时同一张图会显示在题目外侧；也可以先在这里把知识点图过一遍。</p>' +
      '<div class="gallery-meta"><span>共 ' + groups.length + ' 类</span><span>' + figs.length + ' 张图</span><span>' + esc(AI_FIGURE_NOTE) + '</span></div>' +
      '</section>';
    if (!figs.length) {
      h += emptyBlock("图", "还没有教材图", "当前科目暂未配置教材图库。", '<button class="btn primary" type="button" data-action="nav" data-path="home">返回首页</button>');
    } else {
      groups.forEach(function (g) {
        h += '<div class="section-head gallery-section-head"><h2>' + esc(g.name) + '</h2><span class="gallery-count">' + g.items.length + ' 张</span></div>';
        h += '<div class="gallery-grid">';
        g.items.forEach(function (fig) {
          const tags = arr(fig.keys).slice(0, 6).map(function (k) { return '<span class="gallery-tag">' + esc(k) + '</span>'; }).join("");
          h += '<figure class="gallery-item">' +
            '<div class="gallery-imgwrap"><img src="' + esc(AI_FIGURE_BASE + fig.file) + '" alt="' + esc(fig.title) + '" loading="lazy" decoding="async"></div>' +
            '<figcaption><b>' + esc(fig.title) + '</b>' +
            '<span class="gallery-source">' + esc(fig.source) + '</span>' +
            '<div class="gallery-tags">' + tags + '</div></figcaption></figure>';
        });
        h += '</div>';
      });
    }
    h += '</div>';
    return h;
  }
  function quickCard(title, path, ico) {
    return '<button class="quick" type="button" data-action="nav" data-path="' + path + '"><span class="q-ico">' + ico + '</span><b>' + esc(title) + '</b></button>';
  }

  /* ---------------- 刷题菜单 ---------------- */
  function filterItems() {
    const f = ui.filter;
    return sourceItems().filter(function (q) {
      return !f.type || q.type === f.type;
    });
  }
  function takeBatch(list) {
    const wrong = [], fresh = [], seen = [];
    list.forEach(function (q) {
      if (state.wrong[q.id]) wrong.push(q);
      else if (!state.progress[q.id]) fresh.push(q);
      else seen.push(q);
    });
    return wrong.concat(fresh, seen).slice(0, BATCH_SIZE);
  }
  function renderQuizRoute() {
    if (SESSION) return renderQuiz();
    return renderPracticeMenu();
  }
  function renderPracticeMenu() {
    const savedSession = savedSessionSummary(ACTIVE_SUBJECT);
    const f = ui.filter;
    const all = sourceItems();
    const counts = {};
    all.forEach(function (q) { counts[q.type] = (counts[q.type] || 0) + 1; });
    const chapters = uniqueBy(all.map(function (q) { return q.chapter; }).filter(Boolean)).sort(function (a, b) { return chapterNo(a) - chapterNo(b); });
    const list = filterItems();
    let h = '<div class="page">' + topbar("练习", "");
    if (!all.length) {
      h += '<div class="notice warn">还没有题库，请先导入学习资料。</div>';
    } else {
      if (savedSession) {
        h += '<button class="card resume-card" type="button" data-action="resume-session">' +
          '<span class="resume-kicker">继续上次</span>' +
          '<span class="resume-title">' + esc(savedSession.title || "刷题") + '</span>' +
          '<span class="resume-meta">第 ' + savedSession.current + ' / ' + savedSession.total + ' 题</span></button>';
      }
      h += '<div class="card read-entry"><div><b>看题背答案</b></div><button class="btn primary" type="button" data-action="start-read">开始</button></div>';
      h += '<div class="section-head"><h2>考前模式</h2></div>';
      h += '<div class="mode-grid">' +
        modeCard("考前 20 题", "冲", "start-quick") +
        modeCard("看释义猜名词", "猜", "start-term-guess") +
        (ACTIVE_SUBJECT.features && ACTIVE_SUBJECT.features.allBank ? modeCard("全部题库", "库", "start-all-bank") : "") +
        '</div>';
      h += '<div class="section-head"><h2>' + esc(chapterTitle()) + '</h2></div><div class="chapter-grid">';
      chapters.forEach(function (ch) {
        const n = all.filter(function (q) { return q.chapter === ch; }).length;
        h += '<button class="chapter-btn" type="button" data-action="start-chapter" data-chapter="' + escAttr(ch) + '"><b>' + esc(shortChapter(ch)) + '</b><span>' + Math.min(n, BATCH_SIZE) + ' 题/组</span></button>';
      });
      h += '</div>';
      h += '<div class="section-head"><h2>按题型</h2></div>';
      h += '<div class="chips">' +
        '<button class="chip ' + (!f.type ? "active" : "") + '" type="button" data-action="filter-type" data-value="">全部</button>' +
        TYPE_ORDER.filter(function (t) { return counts[t]; }).map(function (t) {
          return '<button class="chip ' + (f.type === t ? "active" : "") + '" type="button" data-action="filter-type" data-value="' + t + '">' + TYPE_LABELS[t].replace("题", "") + '</button>';
        }).join("") + '</div>';
      if (list.length) h += '<button class="btn primary block" type="button" data-action="start-practice">开始 ' + Math.min(list.length, BATCH_SIZE) + ' 题</button>';
    }
    h += '</div>';
    return h;
  }
  function modeCard(title, ico, action) {
    return '<button class="quick" type="button" data-action="' + action + '"><span class="q-ico">' + ico + '</span><span><b>' + esc(title) + '</b></span></button>';
  }
  function startChapter(ch) {
    const list = sourceItems().filter(function (q) { return q.chapter === ch; });
    if (!list.length) { toast("这一章暂时没有资料原题"); return; }
    const batch = takeBatch(list);
    SESSION = newSession(batch.map(function (q) { return q.id; }), "practice", shortChapter(ch), null);
    SESSION.chapter = ch;
    go("quiz");
  }
  function startPractice() {
    const list = filterItems();
    if (!list.length) { toast("当前筛选没有题目"); return; }
    const ordered = takeBatch(list);
    if (!ordered.length) { toast("当前筛选没有题目"); return; }
    const title = ui.filter.type ? TYPE_LABELS[ui.filter.type] : "刷题";
    SESSION = newSession(ordered.map(function (q) { return q.id; }), "practice", title, null);
    SESSION.practice = true;
    go("quiz");
  }
  function startQuick() {
    const src = sourceItems();
    if (!src.length) { toast("还没有题库"); return; }
    const wrong = shuffled(src.filter(function (q) { return !!state.wrong[q.id]; }));
    const fresh = shuffled(src.filter(function (q) { return !state.progress[q.id] && !state.wrong[q.id]; }));
    const rest = shuffled(src.filter(function (q) { return !!state.progress[q.id] && !state.wrong[q.id]; }));
    const ids = wrong.concat(fresh, rest).slice(0, 20).map(function (q) { return q.id; });
    SESSION = newSession(ids, "quick", "考前 20 题", null);
    go("quiz");
  }
  function startAllBank() {
    const pool = DATA.items;
    if (!pool.length) { toast("还没有题库"); return; }
    const ordered = takeBatch(pool);
    SESSION = newSession(ordered.map(function (q) { return q.id; }), "practice", "全部题库", null);
    SESSION.practice = true;
    go("quiz");
  }
  function startReadDrill() {
    const src = sourceItems();
    if (!src.length) { toast("还没有题库"); return; }
    const plan = readPlan();
    const today = todayKey();
    const due = src.filter(function (q) {
      const r = state.read && state.read[q.id];
      return r && (r.stage || 0) < 5 && (!r.due || r.due <= today);
    }).sort(function (a, b) {
      const ra = state.read[a.id] || {}, rb = state.read[b.id] || {};
      return (ra.stage || 0) - (rb.stage || 0) || String(ra.due || "").localeCompare(String(rb.due || ""));
    });
    const unseen = src.filter(function (q) { return !(state.read && state.read[q.id]); });
    let ids = due.concat(unseen).slice(0, BATCH_SIZE).map(function (q) { return q.id; });
    if (!ids.length) {
      const learning = src.filter(function (q) {
        const r = state.read && state.read[q.id];
        return r && (r.stage || 0) < 5;
      });
      ids = learning.slice(0, BATCH_SIZE).map(function (q) { return q.id; });
    }
    if (!ids.length) { toast("这些题已经全部掌握，可以继续自由练习"); return; }
    SESSION = newSession(ids, "read", "看题背答案", null);
    SESSION.readKnown = 0;
    SESSION.readAgain = 0;
    SESSION.readTotal = ids.length;
    go("quiz");
  }
  function markRead(ok) {
    const q = currentItem();
    if (!q || !SESSION) return;
    recordRead(q, !!ok);
    SESSION.readKnown = (SESSION.readKnown || 0) + (ok ? 1 : 0);
    SESSION.readAgain = (SESSION.readAgain || 0) + (ok ? 0 : 1);
    SESSION.total = (SESSION.total || 0) + 1;
    SESSION.correct = (SESSION.correct || 0) + (ok ? 1 : 0);
    advance();
  }
  function registerDynamicItems(list) {
    list.forEach(function (q) {
      if (!ITEM_BY_ID.has(q.id)) { DATA.items.push(q); ITEM_BY_ID.set(q.id, q); }
    });
  }
  function termGuessPool() {
    return DATA.terms.filter(function (t) {
      return t.category === "formal" && t.id.indexOf("overview-") !== 0 && t.name.length >= 2 && t.definition.length >= 12;
    });
  }
  function buildTermGuess() {
    const pool = termGuessPool();
    if (pool.length < 4) return [];
    const picked = shuffled(pool).slice(0, 10);
    return picked.map(function (term, idx) {
      const same = shuffled(pool.filter(function (t) { return t.id !== term.id && t.chapter === term.chapter; }));
      const other = shuffled(pool.filter(function (t) { return t.id !== term.id && t.chapter !== term.chapter; }));
      const names = [term.name];
      same.concat(other).forEach(function (t) {
        if (names.length < 4 && names.indexOf(t.name) < 0) names.push(t.name);
      });
      const options = shuffled(names);
      const ans = String.fromCharCode(65 + options.indexOf(term.name));
      const overviewTerm = DATA.terms.find(function (t) {
        return t.id.indexOf("overview-") === 0 && t.name && term.chapter && t.name.indexOf(term.chapter) >= 0;
      }) || DATA.terms.find(function (t) { return t.id.indexOf("overview-") === 0; });
      const overview = overviewTerm ? overviewTerm.id : "";
      return {
        id: "dyn-term-" + term.id + "-" + Date.now().toString(36) + "-" + idx,
        type: "single",
        chapter: term.chapter || "名词解释",
        period: "",
        topic: "看释义猜名词",
        stem: "下面这条释义说的是哪个名词？\n\n" + term.definition,
        options: options,
        ans: ans,
        explanation: "「" + term.name + "」：" + term.definition,
        source: term.source || "自建名词解释",
        origin: "人工拓展",
        keywords: overview ? [overview] : [],
        keywordFallback: true,
        accepted: [],
        points: [],
        material: "",
        materialSource: "",
        year: "",
        importance: "",
        ephemeral: true,
        noAnnotate: true
      };
    });
  }
  function startTermGuess() {
    const list = buildTermGuess();
    if (!list.length) { toast("词条数量不足，暂时不能生成猜名词"); return; }
    registerDynamicItems(list);
    SESSION = newSession(list.map(function (q) { return q.id; }), "termguess", "看释义猜名词", null);
    go("quiz");
  }
  function newSession(ids, mode, title, round) {
    clearSavedSession();
    return {
      ids: ids.slice(), index: 0, mode: mode, title: title, round: round || null,
      answers: {}, draft: { selected: [], value: "" }, drafts: {}, revealed: false, revealedIds: {},
      startedAt: Date.now(), endedAt: 0,
      elapsed: 0, pausedAt: 0, correct: 0, total: 0, done: false, skipped: 0
    };
  }
  function sessionSeconds() {
    if (!SESSION) return 0;
    const base = Math.max(0, Number(SESSION.elapsed) || 0);
    if (SESSION.pausedAt) return base;
    const end = SESSION.endedAt || Date.now();
    return Math.max(0, base + Math.floor((end - SESSION.startedAt) / 1000));
  }
  function finishSession() {
    if (!SESSION) return;
    if (!SESSION.done) {
      SESSION.elapsed = sessionSeconds();
      SESSION.startedAt = Date.now();
      SESSION.endedAt = SESSION.startedAt;
      SESSION.pausedAt = 0;
      SESSION.done = true;
      clearSavedSession();
    }
  }
  function quizStatusHTML(total) {
    return '<span class="timer quiz-status"><button class="quiz-status-btn" type="button" data-action="quiz-nav" aria-label="查看本组全部题目" title="查看全部题目">' + (SESSION.index + 1) + ' / ' + total +
      '</button><span class="clock" id="sessionClock">' + fmtClock(sessionSeconds()) + '</span></span>';
  }
  function quizPagerHTML(total) {
    const idx = SESSION.index;
    const atStart = idx <= 0;
    const atEnd = idx >= total - 1;
    return '<div class="quiz-pager" role="navigation" aria-label="题目切换">' +
      '<button class="qp-btn" type="button" data-action="prev-q"' + (atStart ? ' disabled' : '') + '>‹ 上一题</button>' +
      '<button class="qp-mid" type="button" data-action="quiz-nav" aria-label="查看本组全部题目"><b>题卡 ' + (idx + 1) + ' / ' + total + '</b><small>点开看全部 ' + total + ' 题</small></button>' +
      '<button class="qp-btn" type="button" data-action="next-q"' + (atEnd ? ' disabled' : '') + '>下一题 ›</button>' +
      '</div>';
  }
  function sessionTick() {
    const el = document.getElementById("sessionClock");
    if (!el || !SESSION) return;
    const text = fmtClock(sessionSeconds());
    if (el.textContent !== text) el.textContent = text;
  }
  function renderReadQuiz() {
    if (!SESSION) return renderPracticeMenu();
    if (SESSION.done) return renderReadResult();
    const q = currentItem();
    if (!q) { finishSession(); return renderReadResult(); }
    const why = usefulExplanation(q);
    const total = SESSION.ids.length;
    const hot = hotTermsFor(q);
    const keyText = str(q.topic || q.chapter || "");
    const prevQ = SESSION.index > 0 ? ITEM_BY_ID.get(SESSION.ids[SESSION.index - 1]) : null;
    const showType = !prevQ || prevQ.type !== q.type;
    const focusText = hot.slice(0, 3).map(function (x) { return x.term.name; }).join("、") || keyText;
    let h = '<div class="quiz-wrap read-wrap clean-quiz">';
    h += '<div class="quiz-top"><button class="back" type="button" data-action="exit-quiz" aria-label="退出本次练习">‹</button><div class="meta"><b>看题背答案</b></div>' + quizStatusHTML(total) + '</div>';
    h += '<div class="quiz-progress"><i style="width:' + pct(SESSION.index, total) + '%"></i></div>';
    h += quizPagerHTML(total);
    h += '<div class="q-card read-card">';
    if (showType) h += '<div class="q-meta">' + typeBadge(q.type) + '</div>';
    if (q.material) h += '<div class="read-material">' + esc(q.material).replace(/\n/g, "<br>") + '</div>';
    h += '<div class="read-stem serif">' + esc(q.stem).replace(/\n/g, "<br>") + '</div>';
    if (["single", "multi", "judge"].indexOf(q.type) >= 0) {
      const letters = answerLetters(q);
      h += '<div class="read-options">';
      q.options.forEach(function (opt, i) {
        const key = String.fromCharCode(65 + i);
        let correct;
        if (q.type === "judge") correct = (key === "A") === judgeAnswer(q);
        else correct = letters.length ? letters.indexOf(key) >= 0 : normText(opt) === normText(q.ans);
        h += '<div class="read-option ' + (correct ? "correct" : "") + '"><span class="k">' + key + '</span><span class="txt">' + esc(opt) + '</span>' + (correct ? '<span class="ra-check">✓</span>' : '') + '</div>';
      });
      h += '</div>';
    }
    let main, detail = "";
    if (q.type === "single" || q.type === "multi") {
      const letters = answerLetters(q);
      if (letters.length) {
        main = letters.join("");
        detail = letters.map(function (l) { const opt = q.options[l.charCodeAt(0) - 65]; return opt ? opt : ""; }).filter(Boolean).join(' / ');
      } else main = str(q.ans);
    } else if (q.type === "judge") main = judgeAnswer(q) ? "正确" : "错误";
    else if (q.type === "fill") main = fillAccepted(q).join(" / ");
    else main = str(q.ans) || "（参考答案待补充）";
    h += '<div class="read-answer"><div class="ra-label">' + (isObjective(q.type) ? "正确答案" : "参考答案") + '</div><div class="ra-text ' + (str(main).length > 28 ? "long" : "") + '">' + esc(main) + '</div>' + (detail ? '<div class="ra-detail">' + esc(detail) + '</div>' : '') + '</div>';
    if (focusText) h += '<div class="read-key"><span class="rk-label">重点</span><span class="read-key-text">' + esc(focusText) + '</span></div>';
    if (why) h += '<div class="read-why"><b>解析</b>' + annotate(why) + '</div>';
    h += '<div class="read-ai">' + aiButton(q, "问 AI：这题怎么理解") + '</div>';
    h += '<div class="read-actions"><button class="btn bad" type="button" data-action="read-again">再记一次</button><button class="btn primary" type="button" data-action="read-know">记住了</button></div>';
    h += renderAIFigures(q);
    h += '</div>';
    h += '</div>';
    return h;
  }
  function renderReadResult() {
    const total = Number(SESSION.total) || SESSION.ids.length;
    const known = Number(SESSION.readKnown) || 0;
    const again = Number(SESSION.readAgain) || 0;
    let h = '<div class="page">' + topbar("本组完成");
    h += '<div class="result-hero"><div class="big">' + pct(known, total) + '<small>%</small></div><p>记住率</p>' +
      '<div class="result-grid three"><div class="result-cell"><b>' + fmtClock(sessionSeconds()) + '</b><span>用时</span></div>' +
      '<div class="result-cell"><b>' + known + '</b><span>记住</span></div>' +
      '<div class="result-cell"><b>' + again + '</b><span>再看</span></div></div></div>';
    h += '<div class="btn-row"><button class="btn primary" type="button" data-action="start-read">下一组 ' + BATCH_SIZE + ' 题</button><button class="btn" type="button" data-action="session-home">回到首页</button></div>';
    h += '</div>';
    return h;
  }
  function renderQuiz() {
    if (!SESSION) return renderPracticeMenu();
    saveSession();
    if (SESSION.mode === "read") return renderReadQuiz();
    if (SESSION.done) return renderQuizResult();
    const qid = SESSION.ids[SESSION.index];
    const q = ITEM_BY_ID.get(qid);
    if (!q) { finishSession(); return renderQuizResult(); }
    const why = usefulExplanation(q);
    const a = SESSION.answers[qid] || null;
    const answered = !!a;
    const revealed = answered || SESSION.revealed;
    const sel = answered ? a.selected : SESSION.draft.selected;
    const value = answered ? a.value : SESSION.draft.value;
    const total = SESSION.ids.length;
    const isLast = SESSION.index >= total - 1;
    const modeText = SESSION.mode === "round" ? "第 " + SESSION.round + " 轮" : SESSION.title;
    const prevQ = SESSION.index > 0 ? ITEM_BY_ID.get(SESSION.ids[SESSION.index - 1]) : null;
    const showType = !prevQ || prevQ.type !== q.type;
    const marked = answered || SESSION.revealed;
    let h = '<div class="quiz-wrap clean-quiz">';
    h += '<div class="quiz-top"><button class="back" type="button" data-action="exit-quiz" aria-label="退出本次练习">‹</button><div class="meta"><b>' + esc(modeText) + '</b></div>' + quizStatusHTML(total) + '</div>';
    h += '<div class="quiz-progress"><i style="width:' + pct(SESSION.index + (marked ? 1 : 0), total) + '%"></i></div>';
    h += quizPagerHTML(total);
    h += '<div class="q-card">';
    if (showType) h += '<div class="q-meta">' + typeBadge(q.type) + '</div>';
    if (q.material) h += '<div class="card2" style="margin-bottom:10px;font-size:14px;line-height:1.8">' + ((q.noAnnotate || !marked) ? esc(q.material).replace(/\n/g, "<br>") : annotate(q.material)) + '</div>';
    h += '<div class="q-stem serif">' + ((q.noAnnotate || !marked) ? esc(q.stem).replace(/\n/g, "<br>") : annotate(q.stem)) + '</div>';
    if (["single", "multi", "judge"].indexOf(q.type) >= 0) {
      h += '<div class="options">';
      q.options.forEach(function (opt, i) {
        const key = String.fromCharCode(65 + i);
        const selected = sel.indexOf(key) >= 0;
        const letters = answerLetters(q);
        const isCorrect = answered && q.type !== "judge" && letters.indexOf(key) >= 0;
        const judgeCorrect = answered && q.type === "judge" && (judgeAnswer(q) ? key === "A" : key === "B");
        const isRight = isCorrect || judgeCorrect;
        const isWrong = answered && selected && !isRight;
        const cls = ["option", selected ? "selected" : "", isRight ? "correct" : "", isWrong ? "wrong" : "", answered ? "locked" : ""].filter(Boolean).join(" ");
        let text = (q.noAnnotate || !answered) ? esc(opt) : annotate(opt);
        if (isWrong) text = '<span class="opt-wrong">' + text + '</span>';
        h += '<button class="' + cls + '" type="button" data-action="opt" data-key="' + key + '" ' + (answered ? "disabled" : "") + '><span class="k">' + key + '</span><span class="txt">' + text + '</span></button>';
      });
      h += '</div>';
    }
    if (q.type === "fill") {
      h += '<div class="flash-area"><input class="flash-input" id="fillInput" type="text" placeholder="在这里填写答案" value="' + escAttr(value) + '" ' + (answered ? "disabled" : "") + ' autocomplete="off"></div>';
    }
    if (answered && q.type === "fill") {
      h += '<div class="card2" style="margin-top:10px;font-size:13px">你的答案：' + esc(a.value || "（空）") + '</div>';
    }
    if (SESSION.mode === "round" && !answered && !SESSION.revealed) {
      h += '<div class="quiz-actions"><button class="btn ghost" type="button" data-action="skip">跳过</button><button class="btn primary" type="button" data-action="submit" ' + (q.type === "fill" ? "" : "") + '>提交答案</button></div>';
    } else if (!answered && !SESSION.revealed) {
      h += '<div class="quiz-actions"><button class="btn ghost" type="button" data-action="exit-quiz">退出</button><button class="btn primary" type="button" data-action="submit">' + (q.type === "fill" ? "提交答案" : (isObjective(q.type) ? "提交答案" : "查看参考答案")) + '</button></div>';
    } else if (!answered && SESSION.revealed) {
      h += '<div class="self-row"><button class="btn bad" type="button" data-action="self" data-ok="0">还要再看</button><button class="btn primary" type="button" data-action="self" data-ok="1">已经掌握</button></div>';
    } else {
      h += '<div class="quiz-actions"><button class="btn primary" type="button" data-action="next">' + (isLast ? (SESSION.mode === "round" ? "完成本轮" : "查看结果") : "下一题") + '</button></div>';
    }
    if (revealed) {
      h += '<div class="feedback ' + (answered ? (a.ok ? "good" : "bad") : "") + '">';
      h += '<div class="fb-title">' + (answered ? (a.ok ? "答对了" : "答错了") : "参考答案") + '</div>';
      h += '<div class="fb-line"><b>答案：</b>' + esc(correctAnswerText(q)) + '</div>';
      if (why) h += '<div class="fb-explain"><b>解析：</b>' + annotate(why) + '</div>';
      if (q.points && q.points.length) h += '<div class="fb-explain"><b>给分点：</b><ul class="points">' + q.points.map(function (p) { return '<li>' + annotate(p) + '</li>'; }).join("") + '</ul></div>';
      h += keywordHTML(q);
      h += '<div class="fb-ai">' + aiButton(q, (answered && a && a.ok === false) ? "问 AI：我为什么选错" : "问 AI：为什么选这个") + '</div>';
      h += '</div>';
    }
    h += renderAIFigures(q);
    h += '</div>';
    h += '</div>';
    return h;
  }
  function currentItem() {
    if (!SESSION) return null;
    return ITEM_BY_ID.get(SESSION.ids[SESSION.index]) || null;
  }
  function submitCurrent() {
    const q = currentItem();
    if (!q || !SESSION) return;
    const a = SESSION.answers[q.id];
    if (a) return;
    const selected = SESSION.draft.selected.slice();
    const value = SESSION.draft.value;
    if (q.type === "single" || q.type === "multi" || q.type === "judge") {
      if (!selected.length) { toast("先选择一个选项"); return; }
    }
    if (q.type === "fill" && !str(value).trim()) { toast("先填写答案"); return; }
    if (isObjective(q.type)) {
      const ok = checkObjective(q, selected, value);
      SESSION.answers[q.id] = { selected: selected, value: value, ok: ok, revealed: true };
      SESSION.correct += ok ? 1 : 0;
      SESSION.total += 1;
      recordAnswer(q, ok, SESSION.mode === "round" ? SESSION.round : null);
      render();
    } else {
      SESSION.revealed = true;
      SESSION.revealedIds = SESSION.revealedIds || {};
      SESSION.revealedIds[q.id] = true;
      saveSession();
      render();
    }
  }
  function selfScore(ok) {
    const q = currentItem();
    if (!q || !SESSION) return;
    const a = SESSION.answers[q.id] || { selected: SESSION.draft.selected.slice(), value: SESSION.draft.value, revealed: true };
    a.ok = !!ok;
    a.revealed = true;
    SESSION.answers[q.id] = a;
    if (SESSION.revealedIds) delete SESSION.revealedIds[q.id];
    SESSION.correct += ok ? 1 : 0;
    SESSION.total += 1;
    recordAnswer(q, !!ok, SESSION.mode === "round" ? SESSION.round : null);
    render();
  }
  function rememberCurrentDraft() {
    if (!SESSION) return;
    if (!SESSION.drafts || typeof SESSION.drafts !== "object") SESSION.drafts = {};
    if (!SESSION.revealedIds || typeof SESSION.revealedIds !== "object") SESSION.revealedIds = {};
    const q = currentItem();
    if (!q) return;
    if (SESSION.answers[q.id]) return;
    const d = SESSION.draft || { selected: [], value: "" };
    const selected = arr(d.selected).slice();
    const value = str(d.value);
    if (selected.length || value) SESSION.drafts[q.id] = { selected: selected, value: value };
    else delete SESSION.drafts[q.id];
    if (SESSION.revealed) SESSION.revealedIds[q.id] = true;
  }
  function hydrateCurrentQuestion() {
    if (!SESSION) return;
    const q = currentItem();
    if (!q) { SESSION.draft = { selected: [], value: "" }; SESSION.revealed = false; return; }
    if (SESSION.answers[q.id]) {
      SESSION.draft = { selected: [], value: "" };
      SESSION.revealed = false;
      return;
    }
    const d = SESSION.drafts && SESSION.drafts[q.id];
    SESSION.draft = d && typeof d === "object" ? { selected: arr(d.selected).slice(), value: str(d.value) } : { selected: [], value: "" };
    SESSION.revealed = !!(SESSION.revealedIds && SESSION.revealedIds[q.id]);
  }
  function moveToQuestion(target) {
    if (!SESSION) return;
    const total = SESSION.ids.length;
    if (!total) return;
    const next = clamp(Number(target) || 0, 0, total - 1);
    rememberCurrentDraft();
    SESSION.index = next;
    hydrateCurrentQuestion();
    saveSession();
  }
  function stepQuestion(delta) {
    if (!SESSION || SESSION.done) return;
    const target = SESSION.index + Number(delta || 0);
    if (target < 0) { toast("已经是第一题"); return; }
    if (target >= SESSION.ids.length) { toast("已经是最后一题"); return; }
    closeQuizNav();
    moveToQuestion(target);
    render();
  }
  function jumpToQuestion(index) {
    if (!SESSION || SESSION.done) return;
    const target = clamp(Number(index) || 0, 0, SESSION.ids.length - 1);
    closeQuizNav();
    if (target === SESSION.index) return;
    moveToQuestion(target);
    render();
  }
  function quizQuestionStatus(q, idx) {
    if (!q) return { cls: "todo", label: "未答" };
    if (SESSION.mode === "read") return { cls: idx === SESSION.index ? "current" : "todo", label: idx === SESSION.index ? "当前" : "待复习" };
    const a = SESSION.answers && SESSION.answers[q.id];
    if (a) return { cls: a.ok ? "ok" : "bad", label: a.ok ? "答对" : "答错" };
    if ((SESSION.revealedIds && SESSION.revealedIds[q.id]) || (idx === SESSION.index && SESSION.revealed)) return { cls: "seen", label: "已看答案" };
    if (SESSION.mode === "round" && SESSION.round && state && state.rounds && state.rounds[SESSION.round] && state.rounds[SESSION.round].done && state.rounds[SESSION.round].done[q.id] === "skipped") {
      return { cls: "skip", label: "跳过" };
    }
    if (idx === SESSION.index) return { cls: "current", label: "当前" };
    return { cls: "todo", label: "未答" };
  }
  function openQuizNav() {
    if (!SESSION) return;
    const sheet = document.getElementById("quizNavSheet");
    const body = document.getElementById("quizNavBody");
    const summary = document.getElementById("quizNavSummary");
    if (!sheet || !body) return;
    const total = SESSION.ids.length;
    let answered = 0;
    let right = 0;
    let seen = 0;
    const items = SESSION.ids.map(function (id, idx) {
      const q = ITEM_BY_ID.get(id);
      const st = quizQuestionStatus(q, idx);
      const a = SESSION.answers && SESSION.answers[id];
      if (a) { answered++; if (a.ok) right++; }
      if (st.cls === "seen") seen++;
      const stem = q ? str(q.stem).replace(/\s+/g, " ").trim() : "（题目缺失）";
      const short = stem.length > 34 ? stem.slice(0, 34) + "…" : stem;
      return '<button class="qn-item ' + st.cls + (idx === SESSION.index ? " current" : "") + '" type="button" data-action="jump-q" data-index="' + idx + '"' + (idx === SESSION.index ? ' aria-current="true"' : '') + '>' +
        '<span class="qn-num">' + (idx + 1) + '</span>' +
        '<span class="qn-stem">' + esc(short) + '</span>' +
        '<span class="qn-state">' + esc(st.label) + '</span></button>';
    }).join("");
    if (summary) {
      summary.textContent = "共 " + total + " 题 · 已答 " + answered + (SESSION.mode !== "read" ? "（答对 " + right + "）" : "") +
        (seen ? " · 已看答案 " + seen : "") + " · 未答 " + Math.max(0, total - answered) + " · 点任意题直接跳转";
    }
    body.innerHTML = items;
    sheet.hidden = false;
  }
  function closeQuizNav() {
    const sheet = document.getElementById("quizNavSheet");
    if (sheet) sheet.hidden = true;
  }
  function skipCurrent() {
    const q = currentItem();
    if (!q || !SESSION) return;
    if (SESSION.mode === "round" && SESSION.round) {
      state.rounds[SESSION.round].done[q.id] = "skipped";
      state.rounds[SESSION.round].skipped[q.id] = true;
      save(true);
      SESSION.skipped += 1;
    }
    advance();
  }
  function advance() {
    if (!SESSION) return;
    if (SESSION.index >= SESSION.ids.length - 1) {
      finishSession();
      render();
      return;
    }
    moveToQuestion(SESSION.index + 1);
    render();
  }
  function exitQuiz() {
    if (SESSION && !SESSION.done) {
      const q = currentItem();
      if (q && SESSION.answers[q.id]) {
        if (SESSION.index + 1 < SESSION.ids.length) {
          SESSION.index++;
          SESSION.revealed = false;
          SESSION.draft = { selected: [], value: "" };
        } else {
          finishSession();
        }
      }
      if (SESSION && !SESSION.done) saveSession();
    }
    SESSION = null;
    go("home");
  }
  function renderQuizResult() {
    const total = SESSION.total || 0;
    const acc = pct(SESSION.correct, total);
    let wrongs = [];
    SESSION.ids.forEach(function (id) {
      const a = SESSION.answers[id];
      const q = ITEM_BY_ID.get(id);
      if (q && a && a.ok === false) wrongs.push({ q: q, a: a });
    });
    let h = '<div class="page">';
    h += '<div class="result-hero"><div class="big">' + acc + '<small>%</small></div><p>' + (SESSION.mode === "round" ? "第 " + SESSION.round + " 轮已走完" : "正确率") + '</p>' +
      '<div class="result-grid"><div class="result-cell"><b>' + fmtClock(sessionSeconds()) + '</b><span>用时</span></div>' +
      '<div class="result-cell"><b>' + SESSION.correct + '</b><span>答对</span></div>' +
      '<div class="result-cell"><b>' + Math.max(0, total - SESSION.correct) + '</b><span>答错</span></div>' +
      '<div class="result-cell"><b>' + SESSION.skipped + '</b><span>跳过</span></div></div></div>';
    if (SESSION.mode === "round") {
      const src = sourceItems();
      const done = src.filter(function (q) { return !!state.rounds[SESSION.round].done[q.id]; }).length;
      h += '<div class="notice ink">本轮进度 ' + done + ' / ' + src.length + ' 道。跳过和未掌握都已记录；回到三轮页可继续下一轮或重做。</div>';
    }
    h += '<div class="btn-row"><button class="btn primary" type="button" data-action="session-home">回到首页</button>' +
      (SESSION.mode === "round" ? '<button class="btn" type="button" data-action="session-rounds">三轮复习</button>' : '<button class="btn" type="button" data-action="session-again">下一组 ' + (SESSION.mode === "termguess" ? 10 : BATCH_SIZE) + ' 题</button>') + '</div>';
    if (wrongs.length) {
      h += '<div class="section-head"><h2>本次错题</h2></div><div class="wrong-list">';
      wrongs.forEach(function (x) {
        const why = usefulExplanation(x.q);
        h += '<div class="wrong-item"><div class="wi-stem">' + annotate(x.q.stem) + '</div><div class="wi-ans">答案：' + esc(correctAnswerText(x.q)) + '</div>' + (why ? '<div class="wi-why">' + annotate(why) + '</div>' : '') + keywordHTML(x.q) + '<div class="btn-row" style="margin-top:9px">' + aiButton(x.q, "问 AI：我为什么选错") + '</div></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }
  function sessionAgain() {
    if (SESSION.mode === "quick") { startQuick(); return; }
    if (SESSION.mode === "termguess") { startTermGuess(); return; }
    if (SESSION.mode === "read") { startReadDrill(); return; }
    if (SESSION.mode === "wrong") { startWrong(); return; }
    if (SESSION.chapter) { startChapter(SESSION.chapter); return; }
    if (SESSION.practice) { startPractice(); return; }
    const ids = SESSION.ids.slice();
    SESSION = newSession(ids, SESSION.mode, SESSION.title, SESSION.round);
    render();
  }

  /* ---------------- 三轮复习 ---------------- */
  function renderRounds() {
    const src = sourceItems();
    let h = '<div class="page">' + topbar("三轮资料原题", "只做资料原题 · 每轮覆盖本轮全部");
    h += '<div class="notice"><strong>规则：</strong>前三轮只看“资料原题”，不混入自动拓展题。每轮进度、跳过、正确率都保存在本机；可以随时回来继续。</div>';
    if (!src.length) {
      h += emptyBlock("轮", "还没有资料原题", "没有可核验的南华资料时，暂不编原题。请先导入老师资料或题库包。", '<button class="btn primary small" data-action="nav" data-path="data">导入资料</button><button class="btn small" data-action="nav" data-path="sources">看检索报告</button>');
    } else {
      [1, 2, 3].forEach(function (r) {
        const done = src.filter(function (q) { return !!state.rounds[r].done[q.id]; }).length;
        const skipped = src.filter(function (q) { return state.rounds[r].skipped[q.id] === true; }).length;
        const correct = src.filter(function (q) { return state.rounds[r].done[q.id] === "correct"; }).length;
        const complete = done >= src.length;
        h += '<div class="card"><div class="section-head" style="margin:0 0 4px"><h2>第 ' + r + ' 轮</h2><span class="pill ' + (complete ? "good" : "") + '">' + (complete ? "已完成" : (done ? "进行中" : "未开始")) + '</span></div>' +
          '<div class="start-line"><span>覆盖全部资料原题</span><b>' + done + ' / ' + src.length + ' 道</b></div>' +
          progressBar(done, src.length, r === 2 ? "teal" : (r === 3 ? "gold" : "")) +
          '<div class="start-line" style="margin-top:9px"><span>正确 ' + correct + ' 道 · 跳过 ' + skipped + ' 道</span><span>每轮独立记录</span></div>' +
          '<div class="btn-row" style="margin-top:11px"><button class="btn ' + (complete ? "" : "primary") + '" type="button" data-action="start-round" data-round="' + r + '">' + (complete ? "重做本轮" : (done ? "继续本轮" : "开始第 " + r + " 轮")) + '</button></div>' +
          '</div>';
      });
    }
    h += '<div class="card summary-card"><div class="section-head" style="margin:0 0 6px"><h2>为什么只做原题</h2></div><p>先把老师资料里的原题、改写题吃透，再用教材知识点查漏补缺，最后用扩展题和模拟考检验。这样不会被重复的自动题淹没。</p></div>';
    h += '</div>';
    return h;
  }
  function startRound(r) {
    const src = sourceItems();
    if (!src.length) { toast("还没有资料原题"); return; }
    const round = Number(r);
    const done = state.rounds[round].done;
    let queue = src.filter(function (q) { return !done[q.id]; });
    if (!queue.length) {
      const ok = window.confirm("第 " + round + " 轮已经走完。要清空本轮记录并重做吗？");
      if (!ok) return;
      state.rounds[round] = { done: {}, skipped: {} };
      queue = src.slice();
      save(true);
    }
    SESSION = newSession(queue.map(function (q) { return q.id; }), "round", "第 " + round + " 轮", round);
    go("quiz");
  }

  /* ---------------- 教材 / 速记 / 时间轴 / 对比 / 卡片 ---------------- */
  function renderNotes() {
    const feats = (ACTIVE_SUBJECT && ACTIVE_SUBJECT.features) || {};
    const tabs = [
      ["textbook", "教材过关"], ["memory", "速记"], ["timeline", "时间轴"], ["compare", "对比"], ["cards", "卡片"]
    ].filter(function (t) {
      if (t[0] === "textbook" || t[0] === "memory") return true;
      return !!feats[t[0]];
    });
    let tab = ui.notesTab || "textbook";
    if (!tabs.some(function (t) { return t[0] === tab; })) tab = "textbook";
    let h = '<div class="page">' + topbar("教材与速记");
    h += '<div class="seg">' + tabs.map(function (t) {
      return '<button class="' + (tab === t[0] ? "active" : "") + '" type="button" data-action="notes-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join("") + '</div>';
    if (tab === "textbook") h += renderTextbookNotes();
    else if (tab === "memory") h += renderMemoryNotes();
    else if (tab === "timeline") h += renderTimeline();
    else if (tab === "compare") h += renderComparisons();
    else h += renderCards();
    h += '</div>';
    return h;
  }
  function renderTextbookNotes() {
    const notes = DATA.notes.filter(function (n) { return n.kind !== "memory"; });
    const selected = notes.filter(function (n) { return state.notes.selected[n.id]; });
    const mastered = selected.filter(function (n) { return state.notes.mastered[n.id]; });
    let h = '<div class="card"><div class="start-line"><span>已选知识点</span><b>' + selected.length + ' / ' + notes.length + '</b></div>' + progressBar(selected.length, notes.length, "teal") +
      '<div class="start-line" style="margin-top:8px"><span>已掌握 / 已选</span><b>' + mastered.length + ' / ' + selected.length + '</b></div></div>';
    if (!notes.length) {
      h += emptyBlock("册", "教材知识点还没有导入", "确认教材版本和老师给的范围后，按章节导入知识点；也可以先用下面的表单添加自己的知识点。", "");
    } else {
      const groups = {};
      notes.forEach(function (n) { (groups[n.chapter] = groups[n.chapter] || []).push(n); });
      Object.keys(groups).forEach(function (chapter) {
        const list = groups[chapter];
        const sel = list.filter(function (n) { return state.notes.selected[n.id]; }).length;
        h += '<div class="chapter-title"><h3>' + esc(chapter) + '</h3></div>';
        h += '<div class="btn-row" style="margin-top:-3px"><button class="btn tiny-btn" type="button" data-action="chapter-select" data-chapter="' + escAttr(chapter) + '" data-on="1">本章全选</button><button class="btn tiny-btn" type="button" data-action="chapter-select" data-chapter="' + escAttr(chapter) + '" data-on="0">本章清空</button></div>';
        list.forEach(function (n) {
          const on = !!state.notes.selected[n.id];
          const done = !!state.notes.mastered[n.id];
          h += '<div class="note-card ' + (on ? "" : "unselected") + '">' +
            '<div class="note-head"><button class="check ' + (on ? "on" : "") + '" type="button" data-action="toggle-note" data-id="' + escAttr(n.id) + '" aria-label="勾选知识点">' + (on ? "✓" : "") + '</button>' +
            '<div class="nh-body"><b>' + esc(n.title) + '</b></div></div>' +
            (n.body ? '<div class="note-body">' + annotate(n.body) + '</div>' : "") +
            '<div class="note-actions">' +
            (on ? '<button class="btn tiny-btn ' + (done ? "primary" : "") + '" type="button" data-action="toggle-mastery" data-id="' + escAttr(n.id) + '">' + (done ? "已掌握" : "还要再看") + '</button>' : '') +
            '</div></div>';
        });
      });
    }
    h += '<div class="card"><div class="section-head" style="margin:0 0 8px"><h2>添加自定义知识点</h2></div>' +
      '<div class="form-grid"><label class="field"><span>章节 / 专题</span><input id="customNoteChapter" type="text" placeholder="例如：辛亥革命"></label><label class="field"><span>标题</span><input id="customNoteTitle" type="text" placeholder="知识点标题"></label></div>' +
      '<label class="field" style="margin-top:10px"><span>要点（可选）</span><textarea id="customNoteBody" placeholder="记下老师强调的结论或易错点"></textarea></label>' +
      '<button class="btn block" style="margin-top:11px" type="button" data-action="add-note">添加到教材过关</button></div>';
    return h;
  }
  function renderMemoryNotes() {
    const notes = DATA.notes.filter(function (n) { return n.kind === "memory"; });
    if (!notes.length) return emptyBlock("记", "还没有速记页", "导入速记 / 高频结论 / 易混点后，会在这里按专题显示，并支持点击名词。", "");
    let h = '';
    notes.forEach(function (n) {
      h += '<div class="note-card"><div class="note-head"><div class="nh-body"><b>' + esc(n.title) + '</b></div></div>' +
        '<div class="note-body">' + annotate(n.body) + '</div></div>';
    });
    return h;
  }
  function renderTimeline() {
    const list = DATA.timeline.slice().sort(function (a, b) { return String(a.year).localeCompare(String(b.year)); });
    if (!list.length) return emptyBlock("年", "时间轴还是空的", "导入时间轴数据后，会按年代排列，并标注重点名词和易混年份。", "");
    let h = '<div class="card"><div class="timeline">';
    list.forEach(function (t) {
      h += '<div class="tl-item"><div class="tl-year">' + esc(t.year) + '</div><b>' + annotate(t.title) + '</b><p>' + annotate(t.text) + '</p></div>';
    });
    h += '</div></div>';
    return h;
  }
  function renderComparisons() {
    const list = DATA.comparisons;
    if (!list.length) return emptyBlock("对", "还没有对比卡片", "导入“会议 / 条约 / 文件 / 人物 / 易混时间与意义”对比数据后显示。", "");
    let h = '';
    list.forEach(function (c) {
      h += '<div class="card compare-card"><div class="compare-head"><b>' + esc(c.title) + '</b></div>' +
        '<table class="compare-table"><thead><tr><th>' + esc(c.left) + '</th><th>' + esc(c.right) + '</th></tr></thead><tbody>' +
        c.rows.map(function (r) { return '<tr><td>' + annotate(r.a) + '</td><td>' + annotate(r.b) + '</td></tr>' + (r.note ? '<tr><td colspan="2" class="tiny muted">' + annotate(r.note) + '</td></tr>' : ""); }).join("") +
        '</tbody></table></div>';
    });
    return h;
  }
  function renderCards() {
    const list = DATA.cards;
    if (!list.length) return emptyBlock("卡", "还没有专题卡片", "导入会议 / 条约 / 文件 / 人物卡片数据后显示。", "");
    let h = '<div class="card-grid">';
    list.forEach(function (c) {
      h += '<div class="info-card"><div class="ic-type">' + esc(c.type) + '</div><b>' + esc(c.title) + '</b><p>' + annotate(c.body) + '</p></div>';
    });
    h += '</div>';
    return h;
  }
  function toggleNote(id) {
    if (!id) return;
    if (state.notes.selected[id]) {
      delete state.notes.selected[id];
      delete state.notes.mastered[id];
    } else {
      state.notes.selected[id] = true;
    }
    save(true); rebuildData(); render();
  }
  function toggleMastery(id) {
    if (!id || !state.notes.selected[id]) { toast("先勾选这个知识点"); return; }
    if (state.notes.mastered[id]) delete state.notes.mastered[id];
    else state.notes.mastered[id] = true;
    save(true); render();
  }
  function chapterSelect(chapter, on) {
    DATA.notes.filter(function (n) { return n.chapter === chapter && n.kind !== "memory"; }).forEach(function (n) {
      if (on) state.notes.selected[n.id] = true;
      else { delete state.notes.selected[n.id]; delete state.notes.mastered[n.id]; }
    });
    save(true); render();
  }
  function addCustomNote() {
    const ch = document.getElementById("customNoteChapter");
    const ti = document.getElementById("customNoteTitle");
    const bo = document.getElementById("customNoteBody");
    const chapter = ch ? ch.value.trim() : "";
    const title = ti ? ti.value.trim() : "";
    const body = bo ? bo.value.trim() : "";
    if (!title) { toast("给知识点写个标题"); return; }
    const id = "custom-note-" + Date.now().toString(36);
    state.notes.custom.push({ id: id, title: title, chapter: chapter || "自定义", body: body, source: "用户自建", kind: "textbook", custom: true });
    state.notes.selected[id] = true;
    save(true); rebuildData(); render();
    toast("已添加并勾选");
  }

  /* ---------------- 词条 ---------------- */
  function renderTerms() {
    let h = '<div class="page">' + topbar("名词解释");
    h += '<div class="search-box"><span>⌕</span><input id="termSearch" type="search" placeholder="搜索名词" value="' + escAttr(ui.termSearch) + '" autocomplete="off"></div>';
    h += '<div id="termList" class="term-list">' + termListHTML() + '</div>';
    h += '</div>';
    return h;
  }
  function termListHTML() {
    const q = ui.termSearch.trim().toLowerCase();
    const list = DATA.terms.filter(function (t) {
      if (!q) return true;
      return (t.name + " " + t.aliases.join(" ") + " " + t.definition + " " + t.chapter).toLowerCase().indexOf(q) >= 0;
    });
    if (!DATA.terms.length) return emptyBlock("释", "还没有名词词条", "资料不足时先报告缺口，不硬编释义。每个词条都要有来源，并区分正式名解与资料原句。", "");
    if (!list.length) return '<div class="empty">没有匹配“' + esc(ui.termSearch) + '”的词条。</div>';
    return list.map(function (t) {
      return '<button class="term-item" type="button" data-action="term" data-term="' + escAttr(t.id) + '">' +
        '<b>' + esc(t.name) + '</b>' +
        '<p>' + esc(t.definition || "（暂无释义）") + '</p></button>';
    }).join("");
  }
  function renderTermListOnly() {
    const box = document.getElementById("termList");
    if (box) box.innerHTML = termListHTML();
  }

  /* ---------------- 统计 ---------------- */
  function aggBy(items, keyFn) {
    const map = new Map();
    items.forEach(function (q, i) {
      const p = state.progress[q.id];
      if (!p || !p.attempts) return;
      const k = keyFn(q);
      if (!k) return;
      if (!map.has(k)) map.set(k, { attempts: 0, correct: 0 });
      const r = map.get(k); r.attempts += p.attempts; r.correct += p.correct;
    });
    return Array.from(map.entries()).map(function (e) { return { name: e[0], attempts: e[1].attempts, correct: e[1].correct, accuracy: pct(e[1].correct, e[1].attempts) }; });
  }
  function renderStats() {
    const st = overallStats(), td = todayStats();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
      const rec = state.days[key] || {};
      days.push({ key: key, label: i === 0 ? "今天" : (d.getMonth() + 1) + "/" + d.getDate(), seconds: rec.seconds || 0, answered: rec.answered || 0 });
    }
    const maxSec = Math.max(60, ...days.map(function (d) { return d.seconds; }));
    const weakTopics = aggBy(DATA.items, function (q) { return q.chapter; }).filter(function (x) { return x.attempts >= 2; }).sort(function (a, b) { return a.accuracy - b.accuracy; }).slice(0, 6);
    const weakTypes = aggBy(DATA.items, function (q) { return TYPE_LABELS[q.type] || q.type; }).filter(function (x) { return x.attempts >= 2; }).sort(function (a, b) { return a.accuracy - b.accuracy; });
    const weakSources = aggBy(DATA.items, function (q) { return q.source || "未标来源"; }).filter(function (x) { return x.attempts >= 2; }).sort(function (a, b) { return a.accuracy - b.accuracy; }).slice(0, 6);
    let h = '<div class="page">' + topbar("学习统计");
    h += '<div class="stat-grid">' +
      statCard("总正确率", st.answered ? st.accuracy + '<small>%</small>' : '—', st.answered ? "答对 " + st.correct + " / " + st.answered + " 次" : "还没有答题记录") +
      statCard("错误率", st.answered ? (100 - st.accuracy) + '<small>%</small>' : '—', "") +
      statCard("学习时长", st.seconds ? fmtTime(st.seconds) : '—', "今天 " + fmtTime(td.seconds)) +
      statCard("连续天数", streakDays() + '<small>天</small>', "") +
      '</div>';
    h += '<div class="card"><div class="section-head" style="margin:0 0 3px"><h2>最近 7 天</h2></div><div class="day-chart">' +
      days.map(function (d) {
        const height = Math.max(3, Math.round((d.seconds / maxSec) * 88));
        return '<div class="day-col ' + (d.label === "今天" ? "today" : "") + '"><div class="day-min">' + (d.seconds ? Math.round(d.seconds / 60) : '') + '</div><div class="day-bar" style="height:' + height + '%"></div><div class="day-label">' + esc(d.label) + '</div></div>';
      }).join("") + '</div></div>';
    h += '<div class="card"><div class="section-head" style="margin:0 0 6px"><h2>薄弱章节 / 专题</h2></div>' +
      (weakTopics.length ? barRows(weakTopics) : '<div class="empty">至少答过 2 道题后才会分析薄弱章节。</div>') + '</div>';
    h += '<div class="card"><div class="section-head" style="margin:0 0 6px"><h2>薄弱题型</h2></div>' +
      (weakTypes.length ? barRows(weakTypes) : '<div class="empty">答过题后显示。</div>') + '</div>';
    h += '<div class="card"><div class="section-head" style="margin:0 0 6px"><h2>模拟考成绩</h2><button class="link" type="button" data-action="nav" data-path="mock">去模拟考</button></div>' +
      (state.mocks.length ? state.mocks.slice(0, 8).map(function (m) {
        return '<div class="metric-item"><span>' + esc(m.title) + ' · ' + esc(new Date(m.at).toLocaleDateString("zh-CN")) + '</span><b>' + esc(m.score) + ' / ' + esc(m.total) + '</b></div>';
      }).join("") : '<div class="empty">还没有模拟考记录。</div>') + '</div>';
    h += '</div>';
    return h;
  }
  function statCard(label, value, note) {
    return '<div class="stat-card"><div class="label">' + esc(label) + '</div><div class="value">' + value + '</div><div class="note">' + esc(note) + '</div></div>';
  }
  function barRows(rows) {
    return '<div class="bars">' + rows.map(function (r) {
      return '<div class="bar-row"><span class="name" title="' + escAttr(r.name) + '">' + esc(r.name) + '</span><span class="bar-track"><i style="width:' + clamp(r.accuracy, 0, 100) + '%;background:' + (r.accuracy >= 80 ? "var(--good)" : (r.accuracy >= 60 ? "var(--gold)" : "var(--bad)")) + '"></i></span><span class="val">' + r.accuracy + '% · ' + r.attempts + '次</span></div>';
    }).join("") + '</div>';
  }

  /* ---------------- 错题本 ---------------- */
  function wrongItems() {
    return Object.keys(state.wrong || {}).map(function (id) { return ITEM_BY_ID.get(id); }).filter(Boolean);
  }
  function renderWrong() {
    const list = wrongItems();
    let h = '<div class="page">' + topbar("错题本", list.length + " 道待复习 · 做对自动移出");
    if (!list.length) {
      h += emptyBlock("✓", "错题本是空的", "刷题做错的题会自动进来；以后同类题做对，会自动移出。", '<button class="btn primary small" data-action="nav" data-path="quiz">去刷题</button>');
    } else {
      h += '<div class="btn-row"><button class="btn primary" type="button" data-action="start-wrong">复习 ' + Math.min(list.length, BATCH_SIZE) + ' 道错题</button><button class="btn" type="button" data-action="nav" data-path="stats">看统计</button></div>';
      list.forEach(function (q) {
        const why = usefulExplanation(q);
        h += '<div class="wrong-item">' +
          '<div class="wi-stem">' + annotate(q.stem) + '</div><div class="wi-ans">答案：' + esc(correctAnswerText(q)) + '</div>' +
          (why ? '<div class="wi-why">' + annotate(why) + '</div>' : '') +
          '<div class="btn-row" style="margin-top:9px">' + aiButton(q, "问 AI：为什么选这个") + '<button class="btn tiny-btn" type="button" data-action="remove-wrong" data-id="' + escAttr(q.id) + '">移出错题本</button></div></div>';
      });
    }
    h += '</div>';
    return h;
  }
  function removeWrong(id) {
    delete state.wrong[id];
    save(true); render(); toast("已移出错题本");
  }
  function startWrong() {
    const list = takeBatch(wrongItems());
    if (!list.length) { toast("错题本是空的"); return; }
    SESSION = newSession(list.map(function (q) { return q.id; }), "wrong", "错题复习", null);
    SESSION.wrong = true;
    go("quiz");
  }

  /* ---------------- 模拟考 ---------------- */
  function mockScoreFor(sec, q) {
    const n = Number(sec.perItem || sec.scoreEach || (sec.scoreMax && sec.items ? sec.scoreMax / sec.items.length : 1));
    return isNaN(n) ? 1 : n;
  }
  function renderMock() {
    if (MSESSION) return renderMockExam();
    const mock = DATA.mock;
    let h = '<div class="page">' + topbar("模拟考", "100 分制 · 客观自动判分 · 主观自评");
    if (state.mocks.length) {
      h += '<div class="card"><div class="section-head" style="margin:0 0 5px"><h2>历史成绩</h2></div>' +
        state.mocks.slice(0, 10).map(function (m) {
          return '<div class="metric-item"><span>' + esc(m.title) + ' · ' + esc(new Date(m.at).toLocaleDateString("zh-CN")) + '</span><b>' + esc(m.score) + ' / ' + esc(m.total) + '</b></div>';
        }).join("") + '</div>';
    }
    if (!mock || !arr(mock.sections).length) {
      h += emptyBlock("考", "模拟卷还没有配置", "需要先确认学校题型、分值和考试范围，再按 100 分制组卷。不会拿其他学校试卷冒充南华真题。", '<button class="btn primary small" data-action="nav" data-path="settings">查看范围设置</button>');
    } else {
      const total = Number(mock.total) || 100;
      h += '<div class="mock-card"><h3>' + esc(mock.title || "模拟考") + '</h3>' +
        '<p class="mock-line">满分 ' + total + ' · 建议 ' + (mock.suggestMinutes || 120) + ' 分钟</p>' +
        '<button class="btn primary block" style="margin-top:13px" type="button" data-action="start-mock">开始模拟考</button></div>';
    }
    h += '</div>';
    return h;
  }
  function startMock() {
    const mock = DATA.mock;
    if (!mock || !arr(mock.sections).length) { toast("还没有模拟卷"); return; }
    MSESSION = { mock: mock, answers: {}, phase: "taking", startedAt: Date.now(), result: null };
    SESSION = null;
    go("mock");
  }
  function mockAllQuestions() {
    if (!MSESSION) return [];
    const out = [];
    arr(MSESSION.mock.sections).forEach(function (sec) {
      arr(sec.items).forEach(function (id) {
        const q = ITEM_BY_ID.get(id);
        if (q) out.push({ sec: sec, q: q });
      });
    });
    return out;
  }
  function mockAnswer(qid) {
    if (!MSESSION) return { selected: [], value: "", selfScore: null };
    if (!MSESSION.answers[qid]) MSESSION.answers[qid] = { selected: [], value: "", selfScore: null };
    return MSESSION.answers[qid];
  }
  function renderMockExam() {
    const mock = MSESSION.mock;
    let h = '<div class="page">' + topbar(mock.title || "模拟考", "满分 " + (mock.total || 100) + " · 建议 " + (mock.suggestMinutes || 120) + " 分钟");
    const taking = MSESSION.phase === "taking";
    const grading = MSESSION.phase === "grading";
    const done = MSESSION.phase === "done";
    if (done && MSESSION.result) return renderMockResult();
    if (grading) {
      h += '<div class="notice ink">客观题已自动判分。请给主观题自评，再点“完成自评并计分”。</div>';
    }
    h += '<div class="mock-total"><span class="total">' + (mock.total || 100) + '<small style="font-size:12px"> 分</small></span></div>';
    arr(mock.sections).forEach(function (sec, si) {
      h += '<div class="section-head"><h2>' + esc(sec.name || TYPE_LABELS[sec.type] || "题型") + '</h2></div>';
      arr(sec.items).forEach(function (qid, qi) {
        const q = ITEM_BY_ID.get(qid);
        if (!q) return;
        const a = mockAnswer(qid);
        const why = usefulExplanation(q);
        const objective = isObjective(q.type);
        const ok = objective ? checkObjective(q, a.selected, a.value) : null;
        const maxEach = mockScoreFor(sec, q);
        const reveal = !taking;
        h += '<div class="mock-question">';
        h += '<div class="q-meta">' + (reveal ? '<span class="pill ' + (ok === true ? "good" : (ok === false ? "bad" : "soft")) + '">' + (ok === true ? "正确" : (ok === false ? "错误" : "主观题")) + '</span>' : "") + '</div>';
        if (q.material) h += '<div class="card2" style="margin-bottom:9px;font-size:12.5px;line-height:1.65">' + annotate(q.material) + '</div>';
        h += '<div class="q-stem serif" style="font-size:16px">' + annotate(q.stem) + '</div>';
        if (["single", "multi", "judge"].indexOf(q.type) >= 0) {
          h += '<div class="options">';
          q.options.forEach(function (opt, i) {
            const key = String.fromCharCode(65 + i);
            const sel = a.selected.indexOf(key) >= 0;
            const letters = answerLetters(q);
            const isRight = reveal && ((q.type === "judge" && ((judgeAnswer(q) && key === "A") || (!judgeAnswer(q) && key === "B"))) || (q.type !== "judge" && letters.indexOf(key) >= 0));
            const isWrong = reveal && sel && !isRight;
            h += '<button class="option ' + (sel ? "selected" : "") + ' ' + (isRight ? "correct" : "") + ' ' + (isWrong ? "wrong" : "") + '" type="button" data-action="mock-opt" data-qid="' + escAttr(qid) + '" data-key="' + key + '" ' + (reveal ? "disabled" : "") + '><span class="k">' + key + '</span><span class="txt">' + (isWrong ? '<span class="opt-wrong">' + annotate(opt) + '</span>' : annotate(opt)) + '</span></button>';
          });
          h += '</div>';
        }
        if (q.type === "fill") {
          h += '<div class="flash-area"><input class="flash-input" type="text" data-mock-fill="' + escAttr(qid) + '" placeholder="填写答案" value="' + escAttr(a.value) + '" ' + (reveal ? "disabled" : "") + '></div>';
        }
        if (!objective) {
          h += '<div class="answer-box"><div class="ab-label">参考答案</div><div class="ab-body">' + (reveal ? esc(correctAnswerText(q)) : "交卷后显示参考答案") + '</div>';
          if (reveal && q.points && q.points.length) h += '<ul class="points">' + q.points.map(function (p) { return '<li>' + annotate(p) + '</li>'; }).join("") + '</ul>';
          h += '</div>';
          if (reveal) {
            h += '<div class="self-row"><button class="btn bad" type="button" data-action="mock-self" data-qid="' + escAttr(qid) + '" data-score="0">0 分</button><button class="btn" type="button" data-action="mock-self" data-qid="' + escAttr(qid) + '" data-score="' + (maxEach / 2) + '">' + (maxEach / 2) + ' 分</button><button class="btn primary" type="button" data-action="mock-self" data-qid="' + escAttr(qid) + '" data-score="' + maxEach + '">' + maxEach + ' 分</button></div>';
          }
        }
        if (reveal && why) h += '<div class="feedback" style="margin-top:9px"><div class="fb-explain" style="border:0;padding:0;margin:0"><b>解析：</b>' + annotate(why) + '</div></div>';
        if (reveal) h += '<div class="fb-ai">' + aiButton(q, objective && a.selected.length ? "问 AI：我为什么选错 / 为什么选这个" : "问 AI：帮我理解这道题") + '</div>';
        h += '</div>';
      });
    });
    if (taking) h += '<div class="btn-row"><button class="btn primary" type="button" data-action="mock-submit">交卷并判分</button></div>';
    if (grading) h += '<div class="btn-row"><button class="btn primary" type="button" data-action="mock-finalize">完成自评并计分</button><button class="btn" type="button" data-action="mock-cancel">放弃本次</button></div>';
    h += '</div>';
    return h;
  }
  function renderMockResult() {
    const r = MSESSION.result;
    let h = '<div class="page">' + topbar("模拟考结果", MSESSION.mock.title || "模拟考");
    h += '<div class="result-hero"><div class="big">' + r.score + '<small> / ' + r.total + '</small></div><p>' + (r.score >= (MSESSION.mock.pass || 60) ? "达到及格线" : "还没到及格线") + ' · 用时 ' + fmtTime(r.duration) + '</p><div class="result-grid"><div class="result-cell"><b>' + r.correctCount + '</b><span>正确题数</span></div><div class="result-cell"><b>' + r.subjectiveCount + '</b><span>主观题数</span></div><div class="result-cell"><b>' + r.wrongCount + '</b><span>错题数</span></div></div></div>';
    h += '<div class="btn-row"><button class="btn primary" type="button" data-action="mock-history">返回模拟考</button><button class="btn" type="button" data-action="mock-retry">再考一次</button></div>';
    if (r.wrongList.length) {
      h += '<div class="section-head"><h2>错题回顾</h2></div><div class="wrong-list">';
      r.wrongList.forEach(function (x) {
        const why = usefulExplanation(x.q);
        h += '<div class="wrong-item"><div class="wi-stem">' + annotate(x.q.stem) + '</div><div class="wi-ans">答案：' + esc(correctAnswerText(x.q)) + '</div>' + (why ? '<div class="wi-why">' + annotate(why) + '</div>' : '') + keywordHTML(x.q) + '<div class="btn-row" style="margin-top:9px">' + aiButton(x.q, "问 AI：我为什么选错") + '</div></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }
  function mockSubmit() {
    if (!MSESSION) return;
    MSESSION.phase = "grading";
    render();
  }
  function mockFinalize() {
    if (!MSESSION) return;
    let total = 0, correctCount = 0, subjectiveCount = 0, wrongList = [];
    mockAllQuestions().forEach(function (x) {
      const q = x.q, a = mockAnswer(q.id), max = mockScoreFor(x.sec, q);
      if (isObjective(q.type)) {
        const ok = checkObjective(q, a.selected, a.value);
        if (ok) { total += max; correctCount++; } else wrongList.push({ q: q, a: a });
        recordAnswer(q, ok, null);
      } else {
        subjectiveCount++;
        const s = Number(a.selfScore || 0);
        total += s;
        const ok = s >= max / 2;
        if (ok) correctCount++;
        else wrongList.push({ q: q, a: a });
        recordAnswer(q, ok, null);
      }
    });
    total = Math.round(total * 10) / 10;
    const res = {
      score: total, total: Number(MSESSION.mock.total) || 100,
      duration: Math.max(1, Math.floor((Date.now() - MSESSION.startedAt) / 1000)),
      correctCount: correctCount, subjectiveCount: subjectiveCount, wrongCount: wrongList.length, wrongList: wrongList
    };
    MSESSION.result = res;
    MSESSION.phase = "done";
    state.mocks.unshift({
      id: "mock-" + Date.now(), title: MSESSION.mock.title || "模拟考", at: Date.now(),
      score: res.score, total: res.total, duration: res.duration
    });
    state.mocks = state.mocks.slice(0, 20);
    save(true);
    render();
  }

  /* ---------------- 番茄钟 ---------------- */
  function renderPomodoro() {
    const t = state.timer || defaultState().timer;
    const remaining = t.running ? Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000)) : t.remaining;
    const used = Math.max(0, t.duration - remaining);
    const percent = pct(used, t.duration);
    let h = '<div class="page">' + topbar("番茄钟", "专注一小段时间，再回来刷题");
    h += '<div class="card"><div class="timer-wrap"><div class="timer-ring" id="timerRing" style="--p:' + percent + '%"><div class="timer-display"><b id="timerDisplay">' + fmtClock(remaining) + '</b><span>' + (t.running ? "专注中" : "已暂停 / 待开始") + '</span></div></div>';
    h += '<div class="chips">' + [15, 25, 45].map(function (m) { return '<button class="chip ' + (t.duration === m * 60 ? "active" : "") + '" type="button" data-action="timer-set" data-min="' + m + '">' + m + ' 分钟</button>'; }).join("") + '</div>';
    h += '<div class="timer-actions"><button class="btn primary" type="button" data-action="timer-toggle">' + (t.running ? "暂停" : "开始专注") + '</button><button class="btn" type="button" data-action="timer-reset">重置</button></div></div></div>';
    return h;
  }
  function timerSet(min) {
    const sec = Number(min) * 60;
    state.timer = { duration: sec, remaining: sec, running: false, endsAt: 0 };
    save(true); render();
  }
  function timerToggle() {
    const t = state.timer;
    if (t.running) {
      t.remaining = Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000));
      t.running = false; t.endsAt = 0;
    } else {
      if (!t.remaining) t.remaining = t.duration;
      t.endsAt = Date.now() + t.remaining * 1000;
      t.running = true;
    }
    save(true); render();
  }
  function timerReset() {
    state.timer.running = false;
    state.timer.remaining = state.timer.duration;
    state.timer.endsAt = 0;
    save(true); render();
  }
  function timerTick() {
    sessionTick();
    if (!state) return;
    const t = state.timer;
    if (!t || !t.running) return;
    const rem = Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000));
    const ring = document.getElementById("timerRing");
    const display = document.getElementById("timerDisplay");
    if (ring) ring.style.setProperty("--p", pct(t.duration - rem, t.duration) + "%");
    if (display) display.textContent = fmtClock(rem);
    if (rem <= 0) {
      t.running = false; t.remaining = t.duration; t.endsAt = 0;
      save(true);
      if (routeInfo().route === "pomodoro") render();
      toast("番茄钟结束：休息一下，再回来刷题");
    }
  }

  /* ---------------- 数据 / 设置 / 来源 ---------------- */
  function renderData() {
    const counts = typeCounts();
    let h = '<div class="page">' + topbar("题库与备份");
    h += '<div class="card"><div class="section-head" style="margin:0 0 5px"><h2>题库概况</h2></div>' +
      '<div class="kv-row"><span>题目总数</span><b>' + fmtNum(DATA.items.length) + '</b></div>' +
      '<div class="kv-row"><span>资料原题</span><b>' + fmtNum(sourceItems().length) + '</b></div>' +
      '<div class="kv-row"><span>名词词条</span><b>' + fmtNum(DATA.terms.length) + '</b></div>' +
      '<div class="kv-row"><span>知识点</span><b>' + fmtNum(DATA.notes.length) + '</b></div>' +
      '</div>';
    h += '<div class="card"><div class="section-head" style="margin:0 0 4px"><h2>数据操作</h2></div>' +
      '<div class="file-row"><button class="btn primary" type="button" data-action="export-backup">导出 JSON 备份</button><button class="btn" type="button" data-action="import-backup">导入备份</button></div>' +
      '<div class="file-row"><button class="btn" type="button" data-action="download-template">下载题库模板</button><button class="btn" type="button" data-action="import-pack">导入题库 / 资料包</button></div>' +
      '<div class="file-row"><button class="btn" type="button" data-action="save-now">立即保存</button><button class="btn danger" type="button" data-action="clear-data">清空本机学习数据</button></div></div>';
    h += '</div>';
    return h;
  }
  function typeCounts() {
    const c = {};
    DATA.items.forEach(function (q) { c[q.type] = (c[q.type] || 0) + 1; });
    return c;
  }
  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function exportBackup() {
    const sid = ACTIVE_SUBJECT ? ACTIVE_SUBJECT.id : "subject";
    const payload = { kind: "studyhub-backup", app: "study-hub", subject: sid, version: VERSION, exportedAt: new Date().toISOString(), state: state };
    download("studyhub-" + sid + "-backup-" + todayKey() + ".json", JSON.stringify(payload, null, 2));
    toast("备份已导出，请保存到网盘或电脑");
  }
  function makeTemplate() {
    return {
      kind: "studyhub-pack",
      version: 1,
      meta: { note: "空白导入模板：items/terms/notes/timeline/comparisons/cards/mock 均可选；不要放个人隐私或未授权试卷。" },
      items: [],
      terms: [],
      notes: [],
      timeline: [],
      comparisons: [],
      cards: [],
      mock: null
    };
  }
  function importBackupFile(file) {
    readJSON(file, function (obj) {
      if (!obj || !obj.state || (obj.kind && obj.kind !== "studyhub-backup" && obj.kind !== "modern-history-review-backup")) { toast("这不是有效的刷题备份文件"); return; }
      if (obj.subject && ACTIVE_SUBJECT && obj.subject !== ACTIVE_SUBJECT.id) { toast("这份备份属于另一个科目"); return; }
      if (!window.confirm("导入备份会覆盖当前学习进度，确定吗？")) return;
      state = loadStateFromObject(obj.state);
      rebuildData(); save(true); applyTheme(); render(); toast("备份已导入");
    });
  }
  function loadStateFromObject(s) {
    const d = defaultState();
    const out = Object.assign({}, d, s || {});
    out.settings = Object.assign({}, d.settings, (s && s.settings) || {});
    out.progress = (s && s.progress && typeof s.progress === "object") ? s.progress : {};
    out.wrong = (s && s.wrong && typeof s.wrong === "object") ? s.wrong : {};
    out.rounds = Object.assign({}, d.rounds, (s && s.rounds) || {});
    [1, 2, 3].forEach(function (r) { out.rounds[r] = Object.assign({ done: {}, skipped: {} }, out.rounds[r] || {}); });
    out.notes = Object.assign({}, d.notes, (s && s.notes) || {});
    out.notes.selected = out.notes.selected || {}; out.notes.mastered = out.notes.mastered || {}; out.notes.custom = arr(out.notes.custom);
    out.days = (s && s.days) || {};
    out.stats = Object.assign({}, d.stats, (s && s.stats) || {});
    out.mocks = arr(s && s.mocks);
    out.timer = Object.assign({}, d.timer, (s && s.timer) || {});
    out.customData = s && s.customData && typeof s.customData === "object" ? s.customData : null;
    return out;
  }
  function importPackFile(file) {
    readJSON(file, function (obj) {
      if (!obj || (!Array.isArray(obj.items) && !Array.isArray(obj.terms) && !Array.isArray(obj.notes))) { toast("题库包至少要有 items/terms/notes 数组"); return; }
      const bad = arr(obj.items).filter(function (q) { return !q || !q.id || !q.stem; });
      if (bad.length) { toast("有题目缺少 id 或 stem，已取消导入"); return; }
      const originBad = arr(obj.items).filter(function (q) { return ORIGINS.indexOf(q.origin) < 0; });
      if (originBad.length) { toast("有题目来源标签不在允许范围，已取消导入"); return; }
      const kwBad = arr(obj.items).filter(function (q) { return !Array.isArray(q.keywords) || !q.keywords.length; });
      if (kwBad.length) { toast("有题目缺少 keywords；每题至少要有一个可点关键词"); return; }
      if (!window.confirm("导入本地题库包会合并到当前站点内容，确定吗？")) return;
      state.customData = obj;
      rebuildData(); save(true); render(); toast("题库包已导入");
    });
  }
  function readJSON(file, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try { cb(JSON.parse(String(reader.result || ""))); }
      catch (e) { toast("JSON 解析失败：" + e.message); }
    };
    reader.onerror = function () { toast("文件读取失败"); };
    reader.readAsText(file, "utf-8");
  }
  function renderSettings() {
    const s = state.settings;
    const cnt = examCountdown();
    const examDate = s.examDate || DATA.meta.examDate || "";
    let h = '<div class="page">' + topbar("设置");
    h += '<div class="card">' +
      '<div class="form-grid">' +
      '<label class="field"><span>目标分</span><input id="setTarget" type="number" min="0" max="100" value="' + escAttr(s.target) + '"></label>' +
      '<label class="field"><span>考试日期</span><input id="setExamDate" type="date" value="' + escAttr(examDate) + '"></label>' +
      '<label class="field"><span>每日题量</span><input id="setDaily" type="number" min="1" max="500" value="' + escAttr(s.dailyQuestions) + '"></label>' +
      '<label class="field"><span>外观</span><select id="setTheme"><option value="light" ' + (s.theme === "light" ? "selected" : "") + '>浅色</option><option value="dark" ' + (s.theme === "dark" ? "selected" : "") + '>深色</option><option value="auto" ' + (s.theme === "auto" ? "selected" : "") + '>跟随系统</option></select></label>' +
      '</div>' +
      '<button class="btn primary block" style="margin-top:12px" type="button" data-action="save-settings">保存设置</button></div>';
    const ai = loadAIConfig();
    h += '<div class="card" style="margin-top:12px">' +
      '<div class="section-head"><h2>问 AI</h2></div>' +
      '<div class="form-grid">' +
      '<label class="field field-full"><span>API 地址</span><input id="aiEndpoint" type="url" value="' + escAttr(ai.endpoint) + '" placeholder="' + escAttr(AI_DEFAULT.endpoint) + '"></label>' +
      '<label class="field"><span>模型</span><input id="aiModel" type="text" value="' + escAttr(ai.model) + '" placeholder="' + escAttr(AI_DEFAULT.model) + '"></label>' +
      '<label class="field"><span>API Key（可留空）</span><input id="aiKey" type="password" value="' + escAttr(ai.key) + '" placeholder="sk-..." autocomplete="off"></label>' +
      '</div>' +
      '<div class="btn-row" style="margin-top:12px"><button class="btn primary" type="button" data-action="save-ai">保存 AI 设置</button><button class="btn" type="button" data-action="test-ai">测试连接</button><button class="btn" type="button" data-action="free-ai">免费默认</button></div></div>';
    h += '</div>';
    return h;
  }
  function saveSettings() {
    const t = document.getElementById("setTarget");
    const e = document.getElementById("setExamDate");
    const d = document.getElementById("setDaily");
    const th = document.getElementById("setTheme");
    state.settings.target = clamp(Number(t && t.value) || 60, 0, 100);
    state.settings.examDate = e ? e.value : "";
    state.settings.dailyQuestions = clamp(Number(d && d.value) || 20, 1, 500);
    state.settings.theme = th ? th.value : "light";
    save(true); applyTheme(); render(); toast("设置已保存");
  }
  /* ---------------- 问 AI ---------------- */
  function loadAIConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(AI_STORE_KEY) || "{}");
      const saved = raw && typeof raw === "object" ? raw : {};
      const savedEndpoint = str(saved.endpoint).trim().replace(/\/+$/, "");
      const savedModel = str(saved.model).trim();
      const savedKey = str(saved.key).trim();
      const oldDeepSeekDefault = savedEndpoint === AI_LEGACY_ENDPOINT && savedModel === "deepseek-chat" && !savedKey;
      // 旧版匿名 Serveo 地址最多 10 分钟就会失效；没有自定义 Key 时直接迁回免费默认。
      const legacyServeoDefault = isLegacyTunnelEndpoint(savedEndpoint) && !savedKey;
      // 内置免费模型已升级为百炼 DeepSeek-V4.1-Flash-1214；旧的免费模型配置自动迁移。
      const oldFreeDefault = savedModel === AI_LEGACY_FREE_MODEL && !savedKey && isAutoAIEndpoint(savedEndpoint);
      if (oldDeepSeekDefault || legacyServeoDefault || oldFreeDefault) return Object.assign({}, AI_DEFAULT);
      return Object.assign({}, AI_DEFAULT, saved);
    } catch (e) { return Object.assign({}, AI_DEFAULT); }
  }
  function saveAIConfig(cfg) {
    try {
      localStorage.setItem(AI_STORE_KEY, JSON.stringify({
        endpoint: str(cfg.endpoint || AI_DEFAULT.endpoint).trim() || AI_DEFAULT.endpoint,
        model: str(cfg.model || AI_DEFAULT.model).trim() || AI_DEFAULT.model,
        key: str(cfg.key || "").trim()
      }));
    } catch (e) { toast("AI 设置保存失败：本地存储不可用"); }
  }
  function isTunnelEndpoint(value) {
    const v = str(value).trim();
    if (!/^https:\/\//i.test(v)) return false;
    try {
      const host = new URL(v).hostname.toLowerCase();
      return AI_TUNNEL_HOSTS.some(function (suffix) { return host === suffix || host.slice(-(suffix.length + 1)) === "." + suffix; });
    } catch (e) { return false; }
  }
  function isLegacyTunnelEndpoint(value) {
    const v = str(value).trim().replace(/\/+$/, "");
    if (!/^https:\/\//i.test(v)) return false;
    try { return /(^|\.)serveousercontent\.com$/i.test(new URL(v).hostname); } catch (e) { return false; }
  }
  function isAutoAIEndpoint(value) {
    const v = str(value).trim().replace(/\/+$/, "");
    return !v || v === AI_DEFAULT.endpoint || v === AI_LOCAL_ENDPOINT || isTunnelEndpoint(v);
  }
  function extractAIMeta(data) {
    if (!data || typeof data !== "object") return null;
    const file = data.files && data.files["ai-endpoint.json"];
    if (file && typeof file.content === "string") {
      try { return JSON.parse(file.content); } catch (e) { return null; }
    }
    return data;
  }
  function fetchAIMeta(timeoutMs) {
    let idx = 0;
    function next() {
      if (idx >= AI_ENDPOINT_META_URLS.length) return Promise.resolve(null);
      const base = AI_ENDPOINT_META_URLS[idx++];
      const url = base + (base.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now();
      const controller = window.AbortController ? new AbortController() : null;
      const timer = setTimeout(function () { if (controller) controller.abort(); }, timeoutMs);
      return fetch(url, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (data) {
        clearTimeout(timer);
        return extractAIMeta(data);
      }).catch(function () {
        clearTimeout(timer);
        return null;
      }).then(function (meta) {
        return meta ? meta : next();
      });
    }
    return next();
  }
  function applyAIMeta(current, currentModel, meta) {
    let endpoint = current;
    let model = currentModel;
    const remoteEndpoint = str(meta && meta.endpoint).trim().replace(/\/+$/, "");
    if (remoteEndpoint && isTunnelEndpoint(remoteEndpoint) && /\/v1\/chat\/completions$/i.test(remoteEndpoint)) endpoint = remoteEndpoint;
    const remoteModel = str(meta && meta.model).trim();
    if (remoteModel && /^[A-Za-z0-9_.:/-]{2,120}$/.test(remoteModel) && currentModel === AI_DEFAULT.model) model = remoteModel;
    return { endpoint: endpoint, model: model };
  }
  function resolveAITarget(cfg, forceFresh) {
    const current = str(cfg.endpoint || AI_DEFAULT.endpoint).trim() || AI_DEFAULT.endpoint;
    const currentModel = str(cfg.model || AI_DEFAULT.model).trim() || AI_DEFAULT.model;
    if (!isAutoAIEndpoint(current)) return Promise.resolve({ endpoint: current, model: currentModel });
    if (forceFresh) aiMetaCache = null;
    if (!forceFresh && aiMetaCache && aiMetaCache.cfgKey === current && Date.now() - aiMetaCache.at < AI_META_TTL) {
      return Promise.resolve(applyAIMeta(current, currentModel, aiMetaCache.meta));
    }
    return fetchAIMeta(forceFresh ? 6000 : 5000).then(function (meta) {
      if (meta) aiMetaCache = { meta: meta, at: Date.now(), cfgKey: current };
      return applyAIMeta(current, currentModel, meta);
    });
  }
  function aiFormConfig() {
    const ep = document.getElementById("aiEndpoint");
    const md = document.getElementById("aiModel");
    const ky = document.getElementById("aiKey");
    return {
      endpoint: str(ep && ep.value || AI_DEFAULT.endpoint).trim() || AI_DEFAULT.endpoint,
      model: str(md && md.value || AI_DEFAULT.model).trim() || AI_DEFAULT.model,
      key: str(ky && ky.value || "").trim()
    };
  }
  function selectedForAI(qid) {
    if (SESSION && SESSION.answers && SESSION.answers[qid]) return SESSION.answers[qid].selected || [];
    if (MSESSION && MSESSION.answers && MSESSION.answers[qid]) return MSESSION.answers[qid].selected || [];
    return [];
  }
  function aiPrompt(q) {
    const lines = ["题目：" + str(q.stem)];
    if (q.material) lines.push("材料：" + str(q.material));
    if (arr(q.options).length) lines.push("选项：\n" + q.options.map(function (o, i) { return String.fromCharCode(65 + i) + ". " + o; }).join("\n"));
    lines.push("正确答案：" + correctAnswerText(q));
    const sel = selectedForAI(q.id);
    if (sel.length) lines.push("我的选择：" + sel.join("、"));
    const wasWrong = !sel.length && state && state.wrong && state.wrong[q.id];
    if (wasWrong) lines.push("我之前做错过这道题，但记不清当时选了哪个选项。");
    const wrong = sel.length && !checkObjective(q, sel, "");
    if (q.type === "fill" || q.type === "term" || q.type === "short" || q.type === "material") {
      lines.push("请用通俗易懂的话解释：为什么参考答案这样说？如果我是初学者，最容易卡住的地方是什么？");
    } else if (wrong) {
      lines.push("请用通俗易懂的话解释：我为什么选错了，错在哪里，正确选项为什么对。不要复述题干，要讲清关键概念和其他选项为什么不对。");
    } else if (wasWrong) {
      lines.push("请用通俗易懂的话解释：这道题的正确答案为什么对？我可能把哪个时间、人物、概念或选项弄混了，怎么避免再错？不要复述题干。");
    } else {
      lines.push("请用通俗易懂的话解释：为什么选这个答案？不要复述题干，要讲清关键概念和其他选项为什么不对。");
    }
    lines.push("请严格按下面 5 个部分输出，用最有利于记忆的方式讲解。不要输出 Markdown 代码块、不要寒暄、不要展示思考过程：\n**🎯 一句话结论**：直接给正确答案 + 一句最核心的理由\n**🔗 顺一遍逻辑**：用“因为……所以……”讲清因果，再用一个生活化类比或画面帮助理解（2 句内）\n**⚖️ 对错对照**：客观题逐项写 A/B/C/D，每个选项单独一行，例如“A ✅ 关键词”和“B ❌ 错在……”；非客观题可省略这一栏\n**🧠 记忆钩子**：给一个口诀、对比或画面联想，尽量短、有节奏、好复述（不超过 2 句）\n**🔁 5 秒自测**：给一个遮住上面能自问自答的小问题，并附一句极简答案");
    lines.push("说明：先讲人话再扣概念，不要复述题干；每个选项单独一行，错项只写最关键的错词；总字数控制在 220 字以内，像面对面讲题一样通俗、具体、有画面感。");
    return lines.join("\n\n");
  }
  function renderAIQuickCard(q) {
    if (!q) return "";
    const ansText = str(correctAnswerText(q));
    const shortAns = ansText.length > 96 ? ansText.slice(0, 96) + "…" : ansText;
    let h = '<div class="aiq-row aiq-ans"><span class="aiq-badge ok">✓ 正确答案</span><span class="aiq-val">' + esc(shortAns) + '</span></div>';
    const sel = selectedForAI(q.id);
    if (isObjective(q.type) && sel.length) {
      const a = SESSION && SESSION.answers ? SESSION.answers[q.id] : null;
      const right = !!(a && a.ok);
      h += '<div class="aiq-row"><span class="aiq-badge ' + (right ? "ok" : "bad") + '">' + (right ? "✓ 你选对了" : "✗ 你的选择") + '</span><span class="aiq-val">' + esc(sel.join("、")) + '</span></div>';
      if (!right) h += '<div class="aiq-tip">先看「为什么错」，再看正确项为什么对、其他选项为什么不选。</div>';
    }
    return h;
  }
  function pickAIFigures(q) {
    q = q || {};
    let subjectId = ACTIVE_SUBJECT && ACTIVE_SUBJECT.id ? ACTIVE_SUBJECT.id : "";
    const chapter = str(q.chapter);
    if (!AI_FIGURES[subjectId]) {
      if (/运动系统|内脏学|脉管系统|感觉器|神经系统/.test(chapter)) subjectId = "anatomy";
      else if (/第\d+章|近代|革命|抗战|新中国|改革开放/.test(chapter)) subjectId = "history";
    }
    const pool = AI_FIGURES[subjectId] || [];
    if (!pool.length) return [];
    const stemText = [q.stem, q.material].join(" ");
    const optText = arr(q.options).join(" ");
    const restText = [q.explain, q.explanation, arr(q.keywords).join(" "), chapter].join(" ");
    let best = null, bestScore = 0;
    pool.forEach(function (fig) {
      function keyScore(text, base, lenCap) {
        if (!text) return 0;
        const hits = [];
        arr(fig.keys).forEach(function (k) {
          if (k && text.indexOf(k) >= 0 && hits.indexOf(k) < 0) hits.push(k);
        });
        if (!hits.length) return 0;
        const kept = hits.filter(function (k) {
          return !hits.some(function (o) { return o !== k && o.indexOf(k) >= 0; });
        });
        kept.sort(function (a, b) { return b.length - a.length; });
        let s = base + Math.min(lenCap, kept[0].length);
        s += Math.min(10, (kept.length - 1) * 2);
        return s;
      }
      let score = keyScore(stemText, 20, 8);
      if (!score) score = keyScore(optText, 4, 4);
      if (!score) {
        const hasRest = arr(fig.keys).some(function (k) { return k && restText.indexOf(k) >= 0; });
        if (hasRest) score = 3;
      }
      if (score > bestScore) { bestScore = score; best = fig; }
    });
    if (best && bestScore > 0) return [best];
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].fallback && pool[i].fallback.test(chapter)) return [pool[i]];
    }
    return [];
  }
  function renderAIFigures(q) {
    const figs = pickAIFigures(q);
    if (!figs.length) return "";
    return figs.map(function (fig) {
      const src = AI_FIGURE_BASE + fig.file;
      return '<figure class="ai-figure">' +
        '<div class="ai-figure-head"><span>📖 教材图解</span><b>' + esc(fig.title) + '</b></div>' +
        '<div class="ai-figure-imgwrap"><img src="' + esc(src) + '" alt="' + esc(fig.title) + '" loading="eager" decoding="async"></div>' +
        '<figcaption><span class="ai-figure-cap">' + esc(fig.source) + '</span><span class="ai-figure-note">' + esc(AI_FIGURE_NOTE) + '</span></figcaption>' +
        '</figure>';
    }).join("");
  }
  function renderAIRich(text, q) {
    const raw = str(text).replace(/\r\n/g, "\n").trim();
    if (!raw) return "";
    const safe = esc(raw);
    const lines = safe.split("\n");
    const correctSet = q && isObjective(q.type) ? answerLetters(q) : [];
    let html = "";
    let list = [];
    function inline(s) {
      return s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
    }
    function flushList() {
      if (!list.length) return;
      html += '<div class="ai-list">' + list.join("") + '</div>';
      list = [];
    }
    lines.forEach(function (lineRaw) {
      const line = lineRaw.trim();
      if (!line) { flushList(); return; }
      const opt = line.match(/^(?:[-*•]\s*)?(?:\*\*)?([A-F])(?:\*\*)?\s*[\.、:：．]\s*(.+)$/);
      if (opt && q && isObjective(q.type)) {
        flushList();
        const key = opt[1];
        const body = opt[2];
        const explicitWrong = /❌|✗/.test(body);
        const explicitRight = /✅|✓/.test(body);
        const isRight = explicitWrong ? false : (explicitRight || correctSet.indexOf(key) >= 0);
        html += '<div class="ai-opt-row ' + (isRight ? "is-right" : "is-wrong") + '"><span class="ai-opt-key">' + key + '</span><span class="ai-opt-txt">' + inline(body) + '</span><span class="ai-opt-mark">' + (isRight ? "✓" : "✗") + '</span></div>';
        return;
      }
      if (q && isObjective(q.type) && /(^|[；;]\s*)[A-F]\s*[✅❌✓✗]/.test(line)) {
        const segs = line.split(/[；;]\s*(?=[A-F]\s*[✅❌✓✗])/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (segs.length >= 1 && segs.every(function (s) { return /^[A-F]\s*[✅❌✓✗]/.test(s); })) {
          flushList();
          segs.forEach(function (seg) {
            const m = seg.match(/^([A-F])\s*[\.、:：．]?\s*(.+)$/);
            if (!m) return;
            const key = m[1];
            const rawBody = m[2];
            const explicitWrong = /❌|✗/.test(rawBody);
            const explicitRight = /✅|✓/.test(rawBody);
            const isRight = explicitWrong ? false : (explicitRight || correctSet.indexOf(key) >= 0);
            const body = rawBody.replace(/^(?:✅|❌|✓|✗)\s*/, "");
            html += '<div class="ai-opt-row ' + (isRight ? "is-right" : "is-wrong") + '"><span class="ai-opt-key">' + key + '</span><span class="ai-opt-txt">' + inline(body) + '</span><span class="ai-opt-mark">' + (isRight ? "✓" : "✗") + '</span></div>';
          });
          return;
        }
      }
      let heading = "";
      let rest = "";
      const hash = line.match(/^#{1,4}\s*(.+)$/);
      if (hash) { heading = hash[1].replace(/^[*_`]+|[*_`]+$/g, ""); }
      else {
        const boldLead = line.match(/^\*\*([^*]{2,24})\*\*\s*[:：]?\s*(.*)$/);
        const bracketLead = line.match(/^【([^】]{2,24})】\s*[:：]?\s*(.*)$/);
        if (boldLead) { heading = boldLead[1]; rest = boldLead[2]; }
        else if (bracketLead) { heading = bracketLead[1]; rest = bracketLead[2]; }
      }
      heading = heading.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/u, "").trim();
      if (heading) {
        flushList();
        if (rest && /^[（(].*(客观题|非客观题|小标题|字数|逐项写)/.test(rest)) rest = "";
        let icon = "💡", cls = "tip";
        if (/结论|答案|一句话/.test(heading)) { icon = "🎯"; cls = "concl"; }
        else if (/逻辑|因果|顺一遍|理解|为什么对|为什么选/.test(heading)) { icon = "🔗"; cls = "good"; }
        else if (/对错|选项|对照/.test(heading)) { icon = "⚖️"; cls = "tip"; }
        else if (/错|不对|不选|排除/.test(heading)) { icon = "❌"; cls = "bad"; }
        else if (/自测|回忆|遮住/.test(heading)) { icon = "🔁"; cls = "memo"; }
        else if (/口诀|记忆|钩子|易错|提醒|窍门/.test(heading)) { icon = "📌"; cls = "memo"; }
        html += '<div class="ai-sec-head ' + cls + '"><span class="ai-sec-ico">' + icon + '</span><b>' + inline(heading) + '</b></div>';
        if (rest) html += '<p class="ai-p ai-sec-rest">' + inline(rest) + '</p>';
        return;
      }
      const bullet = line.match(/^(?:[-*•]|\d+[\.、)])\s+(.+)$/);
      if (bullet) {
        const mark = bullet[1].match(/^(✅|❌|✓|✗)/);
        list.push('<div class="ai-li' + (mark ? " marked" : "") + '"><span class="ai-li-dot">•</span><span>' + inline(bullet[1]) + '</span></div>');
        return;
      }
      flushList();
      html += '<p class="ai-p">' + inline(line) + '</p>';
    });
    flushList();
    return html || '<p class="ai-p">' + inline(safe) + '</p>';
  }
  function simpleHash(text) {
    let h = 5381;
    const s = str(text);
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
    return (h >>> 0).toString(36);
  }
  function aiCacheKey(cfg, q) {
    const source = isAutoAIEndpoint(cfg.endpoint) ? "free" : (str(cfg.endpoint) + "|" + str(cfg.model));
    return source + "|" + (ACTIVE_SUBJECT ? ACTIVE_SUBJECT.id : "") + "|" + q.id + "|" + simpleHash(aiPrompt(q));
  }
  function loadAIAnswerCache() {
    if (aiAnswerCache) return aiAnswerCache;
    try {
      const raw = JSON.parse(localStorage.getItem(AI_ANSWER_CACHE_KEY) || "{}");
      aiAnswerCache = raw && typeof raw === "object" && raw.items && typeof raw.items === "object" ? raw : { v: 1, items: {} };
    } catch (e) { aiAnswerCache = { v: 1, items: {} }; }
    return aiAnswerCache;
  }
  function getCachedAIAnswer(key) {
    if (!key) return "";
    const cache = loadAIAnswerCache();
    const row = cache.items[key];
    return row && str(row.text).trim() ? str(row.text) : "";
  }
  function saveCachedAIAnswer(key, text) {
    const clean = str(text).trim();
    if (!key || !clean) return;
    const cache = loadAIAnswerCache();
    cache.items[key] = { text: clean, at: Date.now() };
    const keys = Object.keys(cache.items);
    if (keys.length > AI_CACHE_LIMIT) {
      keys.sort(function (a, b) { return (Number(cache.items[a].at) || 0) - (Number(cache.items[b].at) || 0); });
      keys.slice(0, keys.length - AI_CACHE_LIMIT).forEach(function (k) { delete cache.items[k]; });
    }
    try { localStorage.setItem(AI_ANSWER_CACHE_KEY, JSON.stringify(cache)); } catch (e) { /* storage may be full */ }
  }
  function canProbeLocalAI() {
    if (typeof navigator === "undefined") return false;
    const ua = String(navigator.userAgent || "");
    if (/iPhone|iPad|iPod|Android|Mobile|HarmonyOS/i.test(ua)) return false;
    if (/Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/i.test(ua)) return false;
    return true;
  }
  function probeLocalAI() {
    if (aiLocalProbe && Date.now() - aiLocalProbe.at < 30000) return Promise.resolve(aiLocalProbe.ok);
    if (!canProbeLocalAI()) {
      aiLocalProbe = { ok: false, at: Date.now() };
      return Promise.resolve(false);
    }
    if (typeof fetch !== "function" || typeof AbortController === "undefined") return Promise.resolve(false);
    const healthUrl = AI_LOCAL_ENDPOINT.replace(/\/v1\/chat\/completions$/, "/health");
    const ctl = new AbortController();
    const timer = setTimeout(function () { try { ctl.abort(); } catch (e) { /* ignore */ } }, 700);
    return fetch(healthUrl, { mode: "no-cors", cache: "no-store", signal: ctl.signal }).then(function () {
      clearTimeout(timer);
      aiLocalProbe = { ok: true, at: Date.now() };
      return true;
    }).catch(function () {
      clearTimeout(timer);
      aiLocalProbe = { ok: false, at: Date.now() };
      return false;
    });
  }
  function requestAI(cfg, messages, signal, onDelta) {
    const streaming = typeof onDelta === "function";
    let sawDelta = false;
    function call(endpoint, model) {
      sawDelta = false;
      // 免费公网隧道会按分片限速，逐段 SSE 反而比一次返回慢很多；本机/自定义接口仍保留流式。
      const useStream = streaming && !isTunnelEndpoint(endpoint);
      return fetch(endpoint, {
        method: "POST",
        headers: cfg.key ? { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key } : { "Content-Type": "application/json" },
        body: JSON.stringify({ model: model, messages: messages, temperature: 0.2, stream: useStream }),
        signal: signal
      }).then(function (r) {
        if (!r.ok) {
          return r.text().catch(function () { return ""; }).then(function (raw) {
            let detail = "";
            try { const j = JSON.parse(raw); detail = j && j.error && j.error.message; } catch (e) { /* non-json error body */ }
            const err = new Error(detail || ("接口返回 HTTP " + r.status));
            err.status = r.status;
            throw err;
          });
        }
        const ct = ((r.headers && r.headers.get && r.headers.get("content-type")) || "").toLowerCase();
        const isSSE = ct.indexOf("text/event-stream") >= 0;
        if (useStream && isSSE && r.body && r.body.getReader) {
          const reader = r.body.getReader();
          const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;
          let buf = "";
          let text = "";
          let streamDone = false;
          function handleLine(line) {
            line = line.trim();
            if (!line || line.indexOf("data:") !== 0) return;
            const payload = line.slice(5).trim();
            if (!payload) return;
            if (payload === "[DONE]") { streamDone = true; return; }
            let j;
            try { j = JSON.parse(payload); } catch (e) { return; }
            if (j && j.error) throw new Error((j.error && j.error.message) || "AI 接口返回错误");
            const choice = j && j.choices && j.choices[0];
            const delta = choice && (choice.delta || choice.message);
            const piece = delta && typeof delta.content === "string" ? delta.content : (choice && typeof choice.text === "string" ? choice.text : "");
            if (piece) {
              text += piece;
              sawDelta = true;
              onDelta(text);
            }
          }
          function finishStream() {
            const finalText = text.trim();
            if (!finalText) throw new Error("接口没有返回内容");
            return finalText;
          }
          function pump() {
            return reader.read().then(function (res) {
              if (res.done) {
                if (buf.trim()) handleLine(buf);
                return finishStream();
              }
              if (decoder) buf += decoder.decode(res.value, { stream: true });
              else buf += String.fromCharCode.apply(null, res.value);
              let idx;
              while ((idx = buf.indexOf("\n")) >= 0) {
                const line = buf.slice(0, idx);
                buf = buf.slice(idx + 1);
                handleLine(line);
                if (streamDone) break;
              }
              if (streamDone) {
                try { reader.cancel(); } catch (e) { /* ignore */ }
                return finishStream();
              }
              return pump();
            });
          }
          return pump();
        }
        return r.text().then(function (raw) {
          let data = null;
          try { data = JSON.parse(raw); } catch (e) { /* maybe SSE without content-type */ }
          if (data) {
            const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
            if (!text) throw new Error("接口没有返回内容");
            const clean = String(text).trim();
            if (streaming) { sawDelta = true; onDelta(clean); }
            return clean;
          }
          if (streaming && /^\s*data:/m.test(raw)) {
            let text = "";
            raw.split(/\r?\n/).forEach(function (line) {
              line = line.trim();
              if (!line || line.indexOf("data:") !== 0) return;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") return;
              try {
                const j = JSON.parse(payload);
                const choice = j && j.choices && j.choices[0];
                const delta = choice && (choice.delta || choice.message);
                const piece = delta && typeof delta.content === "string" ? delta.content : (choice && typeof choice.text === "string" ? choice.text : "");
                if (piece) text += piece;
              } catch (e) { /* skip malformed line */ }
            });
            const clean = text.trim();
            if (!clean) throw new Error("接口没有返回内容");
            sawDelta = true;
            onDelta(clean);
            return clean;
          }
          const plain = str(raw).trim();
          if (!plain) throw new Error("接口没有返回内容");
          if (streaming) { sawDelta = true; onDelta(plain); }
          return plain;
        });
      }).catch(function (err) {
        if (err && !err.status && /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(String(err.message || ""))) err.network = true;
        if (sawDelta) err.partial = true;
        throw err;
      });
    }
    function retryable(err) {
      return !!(err && !err.partial && (err.network || err.status === 502 || err.status === 503 || err.status === 504));
    }
    function fallbackLocal(endpoint, model, originalError) {
      if (signal && signal.aborted) return Promise.reject(originalError);
      if (endpoint === AI_LOCAL_ENDPOINT || !canProbeLocalAI()) return Promise.reject(originalError);
      return call(AI_LOCAL_ENDPOINT, model).catch(function () { throw originalError; });
    }
    const configuredEndpoint = str(cfg.endpoint || AI_DEFAULT.endpoint).trim() || AI_DEFAULT.endpoint;
    const autoMode = isAutoAIEndpoint(configuredEndpoint);
    const configuredModel = str(cfg.model || AI_DEFAULT.model).trim() || AI_DEFAULT.model;
    const initialTarget = autoMode
      ? probeLocalAI().then(function (localOk) {
          return localOk ? { endpoint: AI_LOCAL_ENDPOINT, model: configuredModel } : resolveAITarget(cfg, false);
        })
      : resolveAITarget(cfg, false);
    return initialTarget.then(function (target) {
      return call(target.endpoint, target.model).catch(function (err) {
        if (!retryable(err)) throw err;
        if (!autoMode) return fallbackLocal(target.endpoint, target.model, err);
        return resolveAITarget(cfg, true).then(function (fresh) {
          if (fresh.endpoint && fresh.endpoint !== target.endpoint) {
            return call(fresh.endpoint, fresh.model).catch(function (err2) {
              return fallbackLocal(fresh.endpoint, fresh.model, err2);
            });
          }
          return fallbackLocal(target.endpoint, target.model, err);
        });
      });
    });
  }
  function closeAISheet() {
    aiSeq++;
    if (aiAbort) { try { aiAbort.abort(); } catch (e) { /* ignore */ } aiAbort = null; }
    aiContext = null;
    const el = document.getElementById("aiSheet");
    const wasOpen = !!(el && !el.hidden);
    if (el) el.hidden = true;
    if (wasOpen) {
      const y = aiPageScrollY;
      try { window.scrollTo(0, y); } catch (e) { /* ignore */ }
      try { requestAnimationFrame(function () { window.scrollTo(0, y); }); } catch (e2) { /* ignore */ }
    }
  }
  let aiPageScrollY = 0;
  function openAISheet(qid, forceFresh) {
    const q = ITEM_BY_ID.get(qid);
    if (!q) { toast("找不到这道题"); return; }
    const sheetEl = document.getElementById("aiSheet");
    if (!sheetEl || sheetEl.hidden) {
      try { aiPageScrollY = window.scrollY || 0; } catch (e) { aiPageScrollY = 0; }
    }
    if (aiAbort) { try { aiAbort.abort(); } catch (e) { /* ignore */ } aiAbort = null; }
    aiContext = { qid: qid, seq: ++aiSeq, partial: "" };
    const sheet = document.getElementById("aiSheet");
    const body = document.getElementById("aiSheetBody");
    const actions = document.getElementById("aiSheetActions");
    if (!sheet || !body || !actions) return;
    let answerEl = document.getElementById("aiAnswerText");
    let quickEl = document.getElementById("aiQuickCard");
    if (!answerEl) {
      answerEl = document.createElement("div");
      answerEl.id = "aiAnswerText";
      answerEl.className = "ai-answer-text";
      body.appendChild(answerEl);
    }
    sheet.hidden = false;
    body.classList.remove("ai-streaming");
    answerEl.classList.remove("ai-streaming", "ai-error");
    answerEl.innerHTML = "";
    actions.innerHTML = "";
    if (quickEl) {
      quickEl.innerHTML = renderAIQuickCard(q);
      quickEl.hidden = !quickEl.innerHTML;
    }
    const cfg = loadAIConfig();
    const cacheKey = aiCacheKey(cfg, q);
    if (!forceFresh) {
      const cached = getCachedAIAnswer(cacheKey);
      if (cached) {
        answerEl.innerHTML = renderAIRich(cached, q);
        actions.innerHTML = '<span class="ai-meta">本机缓存 · 秒回</span><button class="btn" type="button" data-action="ai-retry">重新生成</button>';
        return;
      }
    }
    const seq = aiContext.seq;
    const controller = window.AbortController ? new AbortController() : null;
    aiAbort = controller;
    const startedAt = Date.now();
    let firstDelta = false;
    const loading = document.createElement("span");
    loading.className = "ai-loading";
    const loadingText = document.createElement("span");
    loadingText.textContent = "正在连接 AI…";
    const elapsedEl = document.createElement("span");
    elapsedEl.className = "ai-elapsed";
    elapsedEl.textContent = "0s";
    loading.appendChild(loadingText);
    loading.appendChild(elapsedEl);
    answerEl.appendChild(loading);
    const timer = setTimeout(function () { if (controller) controller.abort(); }, 60000);
    const ticker = setInterval(function () {
      if (!aiContext || aiContext.seq !== seq) return;
      const sec = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      elapsedEl.textContent = sec + "s";
      if (!firstDelta) {
        if (sec < 4) loadingText.textContent = "正在连接 AI…";
        else if (sec < 10) loadingText.textContent = "老师正在思考…";
        else loadingText.textContent = "老师正在组织讲解，马上就好…";
      }
    }, 400);
    function finishTimer() { clearTimeout(timer); clearInterval(ticker); }
    requestAI(cfg, [
      { role: "system", content: "你是一位耐心、严谨的辅导老师，擅长把题目讲得通俗易懂。只解释题目本身，不编造课外事实，不说空话。" },
      { role: "user", content: aiPrompt(q) }
    ], controller ? controller.signal : undefined, function (text) {
      if (!aiContext || aiContext.seq !== seq) return;
      if (!firstDelta) { firstDelta = true; answerEl.innerHTML = ""; answerEl.classList.add("ai-streaming"); }
      aiContext.partial = text;
      answerEl.innerHTML = renderAIRich(text, q);
    }).then(function (text) {
      finishTimer();
      if (!aiContext || aiContext.seq !== seq) return;
      answerEl.classList.remove("ai-streaming");
      answerEl.innerHTML = renderAIRich(text, q);
      saveCachedAIAnswer(cacheKey, text);
      const sec = ((Date.now() - startedAt) / 1000).toFixed(1).replace(/\.0$/, "");
      actions.innerHTML = '<span class="ai-meta">用时 ' + sec + ' 秒 · 已缓存，再问秒回</span><button class="btn" type="button" data-action="ai-retry">重新生成</button>';
    }).catch(function (err) {
      finishTimer();
      if (!aiContext || aiContext.seq !== seq) return;
      answerEl.classList.remove("ai-streaming");
      const partial = aiContext.partial ? aiContext.partial.trim() : "";
      if (partial && err && err.partial) {
        answerEl.innerHTML = renderAIRich(partial, q) + '<p class="ai-p ai-err-note">（连接中断，回答可能不完整。可以点“重试”再试一次。）</p>';
      } else {
        answerEl.classList.add("ai-error");
        answerEl.textContent = "请求失败：" + (err && err.name === "AbortError" ? "连接超时" : (err && err.network ? "暂时连不上 AI 服务（免费通道可能离线）" : (err && err.message ? err.message : "请检查 API 设置")));
      }
      actions.innerHTML = '<button class="btn" type="button" data-action="ai-retry">重试</button><button class="btn" type="button" data-action="ai-settings">设置</button>';
    });
  }
  function saveAISettings() {
    const cfg = aiFormConfig();
    if (!/^https?:\/\//i.test(cfg.endpoint)) { toast("API 地址需要以 http:// 或 https:// 开头"); return; }
    saveAIConfig(cfg);
    render();
    toast("AI 设置已保存");
  }
  function testAIConnection() {
    const cfg = aiFormConfig();
    if (!/^https?:\/\//i.test(cfg.endpoint)) { toast("API 地址需要以 http:// 或 https:// 开头"); return; }
    saveAIConfig(cfg);
    const controller = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(function () { if (controller) controller.abort(); }, 30000);
    toast("正在测试连接…");
    requestAI(cfg, [
      { role: "system", content: "只回复“连接正常”。" },
      { role: "user", content: "测试连接" }
    ], controller ? controller.signal : undefined).then(function (text) {
      clearTimeout(timer);
      toast("连接成功：" + text.slice(0, 30));
    }).catch(function (err) {
      clearTimeout(timer);
      toast("连接失败：" + (err && err.name === "AbortError" ? "连接超时" : (err && err.message ? err.message : "请检查设置")));
    });
  }
  function renderSources() {
    let h = '<div class="page">' + topbar("资料与来源");
    h += '<div class="card"><div class="source-list">';
    DATA.sources.forEach(function (s) {
      h += '<div class="source-item"><b>' + esc(s.title || s.id) + '</b>' +
        (s.url ? '<a class="source-url" href="' + escAttr(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.url) + '</a>' : '') + '</div>';
    });
    h += '</div></div>';
    if (ACTIVE_SUBJECT && ACTIVE_SUBJECT.reportUrl) {
      h += '<div class="card"><a class="link" href="' + escAttr(ACTIVE_SUBJECT.reportUrl) + '" target="_blank" rel="noopener">打开检索报告</a></div>';
    }
    h += '</div>';
    return h;
  }

  /* ---------------- 我的 ---------------- */
  function renderMe() {
    let h = '<div class="page">' + topbar("我的");
    const rows = [
      ["科目中心", "subjects", "科"],
      ["学习统计", "stats", "▥"],
      ["错题本", "wrong", "↺"],
      ["模拟考", "mock", "◎"],
      ["番茄钟", "pomodoro", "◷"],
      ["题库与备份", "data", "⇩"],
      ["资料与来源", "sources", "⌕"],
      ["设置", "settings", "⚙"]
    ];
    h += '<div class="card"><div class="menu-list">' + rows.map(function (r) {
      return '<button class="menu-row" type="button" data-action="nav" data-path="' + r[1] + '"><span class="mr-ico">' + r[2] + '</span><span class="mr-body"><b>' + r[0] + '</b></span><span class="mr-arrow">›</span></button>';
    }).join("") + '</div></div>';
    h += '</div>';
    return h;
  }

  /* ---------------- 事件 ---------------- */
  function handleClick(e) {
    const termEl = e.target.closest('[data-action="term"]');
    if (termEl) { e.preventDefault(); openTerm(termEl.getAttribute("data-term")); return; }
    const actEl = e.target.closest("[data-action]");
    if (!actEl) return;
    const action = actEl.getAttribute("data-action");
    switch (action) {
      case "nav": go(actEl.getAttribute("data-path") || "home"); break;
      case "subjects": go("subjects"); break;
      case "open-subject": {
        const sid = actEl.getAttribute("data-subject") || "";
        if (sid) location.hash = "#/home?subject=" + encodeURIComponent(sid);
        break;
      }
      case "theme":
        state.settings.theme = (document.documentElement.getAttribute("data-theme") === "dark") ? "light" : "dark";
        save(true); applyTheme(); render(); break;
      case "filter-type": ui.filter.type = actEl.getAttribute("data-value") || ""; render(); break;
      case "filter-chapter": ui.filter.chapter = actEl.getAttribute("data-value") || ""; render(); break;
      case "start-chapter": startChapter(actEl.getAttribute("data-chapter") || ""); break;
      case "filter-period": ui.filter.period = actEl.getAttribute("data-value") || ""; render(); break;
      case "filter-reset": ui.filter = { type: "", period: "", chapter: "", topic: "", source: "" }; render(); break;
      case "start-practice": startPractice(); break;
      case "start-quick": startQuick(); break;
      case "start-all-bank": startAllBank(); break;
      case "start-term-guess": startTermGuess(); break;
      case "start-read": startReadDrill(); break;
      case "read-know": markRead(true); break;
      case "read-again": markRead(false); break;
      case "opt": {
        if (!SESSION) break;
        const q = currentItem();
        if (!q || SESSION.answers[q.id]) break;
        const key = actEl.getAttribute("data-key");
        if (q.type === "multi") {
          const i = SESSION.draft.selected.indexOf(key);
          if (i >= 0) SESSION.draft.selected.splice(i, 1); else SESSION.draft.selected.push(key);
        } else {
          SESSION.draft.selected = [key];
        }
        render(); break;
      }
      case "submit": submitCurrent(); break;
      case "skip": skipCurrent(); break;
      case "next": advance(); break;
      case "prev-q": stepQuestion(-1); break;
      case "next-q": stepQuestion(1); break;
      case "quiz-nav": openQuizNav(); break;
      case "jump-q": jumpToQuestion(Number(actEl.getAttribute("data-index"))); break;
      case "self": selfScore(actEl.getAttribute("data-ok") === "1"); break;
      case "exit-quiz": exitQuiz(); break;
      case "start-round": startRound(actEl.getAttribute("data-round")); break;
      case "session-home": SESSION = null; clearSavedSession(); go("home"); break;
      case "session-rounds": SESSION = null; clearSavedSession(); go("rounds"); break;
      case "resume-session": if (!SESSION) loadSavedSession(); if (SESSION) go("quiz"); break;
      case "session-again": sessionAgain(); break;
      case "start-wrong": startWrong(); break;
      case "remove-wrong": removeWrong(actEl.getAttribute("data-id")); break;
      case "notes-tab": ui.notesTab = actEl.getAttribute("data-tab") || "textbook"; render(); break;
      case "toggle-note": toggleNote(actEl.getAttribute("data-id")); break;
      case "toggle-mastery": toggleMastery(actEl.getAttribute("data-id")); break;
      case "chapter-select": chapterSelect(actEl.getAttribute("data-chapter"), actEl.getAttribute("data-on") === "1"); break;
      case "add-note": addCustomNote(); break;
      case "term-cat": ui.termCat = actEl.getAttribute("data-cat") || "all"; render(); break;
      case "start-mock": startMock(); break;
      case "mock-opt": handleMockOption(actEl); break;
      case "mock-submit": mockSubmit(); break;
      case "mock-finalize": mockFinalize(); break;
      case "mock-cancel": if (window.confirm("放弃本次模拟考？")) { MSESSION = null; render(); } break;
      case "mock-self": handleMockSelf(actEl); break;
      case "mock-history": MSESSION = null; render(); break;
      case "mock-retry": startMock(); break;
      case "timer-toggle": timerToggle(); break;
      case "timer-reset": timerReset(); break;
      case "timer-set": timerSet(actEl.getAttribute("data-min")); break;
      case "export-backup": exportBackup(); break;
      case "import-backup": { const f = document.getElementById("fileBackup"); if (f) { f.value = ""; f.click(); } break; }
      case "import-pack": { const f = document.getElementById("filePack"); if (f) { f.value = ""; f.click(); } break; }
      case "download-template": download("studyhub-pack-template.json", JSON.stringify(makeTemplate(), null, 2)); toast("模板已下载"); break;
      case "save-now": save(); break;
      case "clear-data": if (window.confirm("清空本机学习进度、错题、导入包和设置？题库文件不受影响。")) { localStorage.removeItem(STORE_KEY); clearSavedSession(); state = defaultState(); SESSION = null; MSESSION = null; rebuildData(); applyTheme(); render(); toast("本机学习数据已清空"); } break;
      case "save-settings": saveSettings(); break;
      case "ask-ai": openAISheet(actEl.getAttribute("data-qid") || ""); break;
      case "ai-retry": if (aiContext && aiContext.qid) openAISheet(aiContext.qid, true); break;
      case "ai-settings": closeAISheet(); go("settings"); break;
      case "save-ai": saveAISettings(); break;
      case "test-ai": testAIConnection(); break;
      case "free-ai": saveAIConfig(AI_DEFAULT); render(); toast("已切回免费额度"); break;
      default: break;
    }
  }
  function handleMockOption(el) {
    if (!MSESSION || MSESSION.phase !== "taking") return;
    const qid = el.getAttribute("data-qid"), key = el.getAttribute("data-key");
    const q = ITEM_BY_ID.get(qid); if (!q) return;
    const a = mockAnswer(qid);
    if (q.type === "multi") {
      const i = a.selected.indexOf(key); if (i >= 0) a.selected.splice(i, 1); else a.selected.push(key);
    } else a.selected = [key];
    const box = el.closest(".options");
    if (box) {
      box.querySelectorAll(".option").forEach(function (b) {
        const k = b.getAttribute("data-key");
        b.classList.toggle("selected", a.selected.indexOf(k) >= 0);
      });
    }
  }
  function handleMockSelf(el) {
    if (!MSESSION) return;
    const qid = el.getAttribute("data-qid"), score = Number(el.getAttribute("data-score"));
    const a = mockAnswer(qid); a.selfScore = score;
    render();
  }
  function handleInput(e) {
    const t = e.target;
    if (t.id === "termSearch") { ui.termSearch = t.value; renderTermListOnly(); return; }
    if (t.id === "fillInput" && SESSION) { SESSION.draft.value = t.value; saveSessionSoon(); return; }
    if (t.getAttribute && t.getAttribute("data-mock-fill") && MSESSION) {
      const qid = t.getAttribute("data-mock-fill"); mockAnswer(qid).value = t.value; return;
    }
  }
  function handleChange(e) {
    const t = e.target;
    if (t.getAttribute && t.getAttribute("data-filter")) {
      ui.filter[t.getAttribute("data-filter")] = t.value;
      if (t.getAttribute("data-filter") === "chapter") ui.filter.topic = "";
      render();
      return;
    }
    if (t.getAttribute && t.getAttribute("data-action") === "shuffle-toggle") { ui.shuffle = t.checked; return; }
  }
  function handleKeydown(e) {
    if (e.key === "Escape") {
      const ai = document.getElementById("aiSheet");
      if (ai && !ai.hidden) { closeAISheet(); return; }
      const qn = document.getElementById("quizNavSheet");
      if (qn && !qn.hidden) { closeQuizNav(); return; }
      closeTerm();
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const t = e.target;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "") || t.isContentEditable)) return;
    if (routeInfo().route !== "quiz" || !SESSION || SESSION.done) return;
    const ai = document.getElementById("aiSheet");
    if (ai && !ai.hidden) return;
    const qn = document.getElementById("quizNavSheet");
    if (qn && !qn.hidden) return;
    e.preventDefault();
    stepQuestion(e.key === "ArrowRight" ? 1 : -1);
  }
  function handleQuizTouchStart(e) {
    quizNavTouch = null;
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest(".quiz-wrap")) return;
    if (t.closest("input, textarea, select, .sheet-backdrop, .quiz-pager")) return;
    const ai = document.getElementById("aiSheet");
    if (ai && !ai.hidden) return;
    const qn = document.getElementById("quizNavSheet");
    if (qn && !qn.hidden) return;
    if (routeInfo().route !== "quiz" || !SESSION || SESSION.done) return;
    quizNavTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }
  function handleQuizTouchEnd(e) {
    if (!quizNavTouch) return;
    const start = quizNavTouch;
    quizNavTouch = null;
    if (!e.changedTouches || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = Date.now() - start.t;
    if (dt > 650) return;
    // 只有明确的横向滑动才切题；上下滚动不能触发切题，否则页面会被重置到顶部
    if (Math.abs(dy) > 46) return;
    if (Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 2.2) return;
    stepQuestion(dx < 0 ? 1 : -1);
  }
  function bindEvents() {
    document.addEventListener("click", handleClick);
    document.addEventListener("input", handleInput);
    document.addEventListener("change", handleChange);
    document.addEventListener("keydown", handleKeydown);
    document.addEventListener("touchstart", handleQuizTouchStart, { passive: true });
    document.addEventListener("touchend", handleQuizTouchEnd, { passive: true });
    document.addEventListener("touchcancel", function () { quizNavTouch = null; }, { passive: true });
    const qn = document.getElementById("quizNavSheet");
    if (qn) qn.addEventListener("click", function (e) { if (e.target === qn) closeQuizNav(); });
    const qnClose = document.getElementById("quizNavClose");
    if (qnClose) qnClose.addEventListener("click", closeQuizNav);
    const tb = document.getElementById("termSheet");
    if (tb) tb.addEventListener("click", function (e) { if (e.target === tb) closeTerm(); });
    const close = document.getElementById("termSheetClose");
    if (close) close.addEventListener("click", closeTerm);
    const aiSheet = document.getElementById("aiSheet");
    if (aiSheet) aiSheet.addEventListener("click", function (e) { if (e.target === aiSheet) closeAISheet(); });
    const aiClose = document.getElementById("aiSheetClose");
    if (aiClose) aiClose.addEventListener("click", closeAISheet);
    const fb = document.getElementById("fileBackup");
    if (fb) fb.addEventListener("change", function () { if (fb.files && fb.files[0]) importBackupFile(fb.files[0]); });
    const fp = document.getElementById("filePack");
    if (fp) fp.addEventListener("change", function () { if (fp.files && fp.files[0]) importPackFile(fp.files[0]); });
    window.addEventListener("hashchange", render);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        flushVisibleTime();
        pauseSessionClock();
        saveSession();
      } else {
        lastActiveAt = Date.now();
        resumeSessionClock();
      }
    });
    window.addEventListener("pagehide", function () { flushVisibleTime(); saveSession(); });
    setInterval(function () {
      if (document.visibilityState !== "hidden") {
        const now = Date.now();
        const delta = Math.floor((now - lastActiveAt) / 1000);
        if (delta >= 10 && delta < 3600) { lastActiveAt = now; addStudySeconds(delta); refreshLiveTime(); }
      }
    }, 10000);
    setInterval(timerTick, 500);
  }
  function refreshLiveTime() {
    const route = routeInfo().route;
    if (route === "home" || route === "stats") {
      // 不回渲染正文，避免打断输入；首页时长在下次进入时更新
    }
  }
  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      });
    }
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    bindEvents();
    registerServiceWorker();
    lastActiveAt = Date.now();
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  // 轻量测试接口（不暴露 localStorage 中的个人信息）
  window.__MH_TEST__ = {
    get key() { return STORE_KEY; },
    getSubject: function () { return ACTIVE_SUBJECT ? JSON.parse(JSON.stringify(ACTIVE_SUBJECT)) : null; },
    getStore: function () { return { key: STORE_KEY, legacyKey: LEGACY_KEY, subject: ACTIVE_SUBJECT && ACTIVE_SUBJECT.id }; },
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    getData: function () { return DATA; },
    getUsefulExplanation: function (id) { const q = ITEM_BY_ID.get(id); return q ? usefulExplanation(q) : ""; },
    getAIPrompt: function (id) { const q = ITEM_BY_ID.get(id); return q ? aiPrompt(q) : ""; },
    aiDefault: function () { return { endpoint: AI_DEFAULT.endpoint, model: AI_DEFAULT.model }; },
    getAIConfig: function () { return loadAIConfig(); },
    getSession: function () { return SESSION ? JSON.parse(JSON.stringify({ ids: SESSION.ids, index: SESSION.index, mode: SESSION.mode, round: SESSION.round, done: SESSION.done, total: SESSION.total, correct: SESSION.correct })) : null; },
    getKeywords: function (id) { const q = DATA.items.find(function (x) { return x.id === id; }); return q ? termsForQuestion(q).map(function (x) { return { id: x.term.id, name: x.term.name, fallback: x.fallback, category: x.term.category }; }) : []; },
    getMSession: function () { return MSESSION ? JSON.parse(JSON.stringify({ phase: MSESSION.phase, result: MSESSION.result })) : null; },
    rebuild: function () { rebuildData(); render(); },
    setState: function (s) { state = loadStateFromObject(s); rebuildData(); save(true); render(); }
  };
})();
