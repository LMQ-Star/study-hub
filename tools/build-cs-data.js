/* 由原始学习通/复习资料批次构建计算机科目题库与模拟卷：
 * 1) 清洗零宽字符、javascript:;、空解析尾巴、知识点链接串、AI 对话串词、相邻题目串入、病句与多余标记
 * 2) 跨批次去重（同题干需正确答案文本一致才合并，防止把错题答案或不同考点并在一起），已分配 ID 永不重排
 * 3) 缺官方解析的题补写简短准确的考点解析；无官方解析依据的不编造“官方说”
 * 4) 生成按知识模块划分的 chapter、多套 100 分原卷 mocks、核心名词 terms、速记 notes，并同步 config.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const { B1, B2, B3, B4 } = require(path.join(ROOT, "sources/cs/batches-1.js"));
const { B5, B6, B7, B8 } = require(path.join(ROOT, "sources/cs/batches-2.js"));
const { B9, B10 } = require(path.join(ROOT, "sources/cs/batches-3.js"));
const { B11 } = require(path.join(ROOT, "sources/cs/batches-4.js"));
const { B12 } = require(path.join(ROOT, "sources/cs/batches-5.js"));

const CS_EXAM_DATE = "2026-12-26"; // 用户确认：本周六（2026-12-26）考试

/* ---------------- 文本清洗 ---------------- */
function cleanBasic(s) {
  return String(s || "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/javascript\s*:\s*;?/gi, "")    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function cleanStem(raw, type) {
  let s = cleanBasic(raw);
  const forceSingle = /此题为单选/.test(s);
  s = s.replace(/（\s*此题为单选\s*）|\(\s*此题为单选\s*\)/g, "");
  s = s.replace(/[（(]\s*多选\s*[)）]\s*$/g, "");
  s = s.replace(/（\s*）|\(\s*\)/g, "（ ）");
  s = s.replace(/([每任])—(?=[页张])/g, "$1一");
  s = s.replace(/\s+([，。；：？！])/g, "$1").replace(/\(\s+/g, "（").replace(/\s+\)/g, "）");
  s = s.replace(/[ \t]{2,}/g, " ").trim();
  return { stem: s, forceSingle: forceSingle || (type === "single") };
}
function cleanOption(raw) {
  let s = cleanBasic(raw).replace(/\s+/g, " ").trim();
  s = s.replace(/([每任])—(?=[页张])/g, "$1一");
  s = s.replace(/^[""](.*)[""]$/, "$1");
  return s;
}
function cleanExp(raw) {
  let s = String(raw || "");
  // 剥掉末尾“知识点：”及超星知识图谱链接区
  const km = s.search(/知识点\s*[：:]/);
  if (km >= 0) s = s.slice(0, km);
  // 剥掉网页复制混入的 AI 对话提示词
  const aiJunk = s.search(/再生成\s*\d+\s*道|以下是\s*\d+\s*道新的/);
  if (aiJunk >= 0) s = s.slice(0, aiJunk);
  // 剥掉第 52 题解析后粘进来的下一道题
  const crossQ = s.indexOf("下列选项中,必须借助人工智能技术才能实现的是");
  if (crossQ >= 0) s = s.slice(0, crossQ);
  s = cleanBasic(s)
    .replace(/^答案解析\s*[：:]\s*/, "")
    .replace(/^[A-D][。.]\s*(?=\S)/, "") // 去掉“B。大语言模型……”里的答案字母前缀
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  if (!s || /^答案解析\s*$/.test(s)) return "";
  // 去掉解析末尾残留的“所以答案选X”前的多余空格保留原句即可
  return s;
}
function normKey(stem) {
  return String(stem || "").replace(/[^0-9a-z一-龥]/gi, "").toLowerCase();
}

/* ---------------- 缺官方解析题的补充解析（按归一化题干匹配） ---------------- */
const FILL_LIST = [
  // B1 信息与大数据 30 题
  ["（ ）是信息的载体和表现形式，包括符号、文字、数字、语音、图像、视频等。", "数据是信息的载体和表现形式（文字、数字、符号、图像、视频等）；信息是数据所表达的含义，知识是对信息加工提炼后的规律认识。注意本题定义问的是载体形式，选“数据”。"],
  ["第三次信息化浪潮的标志是（ ）。", "三次信息化浪潮对应记忆：第一次是个人计算机的普及，第二次是互联网的广泛应用，第三次是物联网、云计算和大数据技术的兴起。所以选 C。"],
  ["以下不是大数据基本特征的是（ ）。", "大数据典型特征为 4V：数据量大（Volume）、数据种类多样（Variety）、处理/响应速度快（Velocity）、价值密度低（Value）。大数据总体价值高，但单位数据的价值密度低，所以“价值密度高”不是特征。"],
  ["大数据的核心是（ ）驱动决策，而不是依赖决策者的直觉和经验。", "大数据强调用客观数据分析结果辅助和驱动决策，减少单凭直觉与经验拍脑袋，故填“数据”。"],
  ["（ ）是将数据分析结果以直观的方式（表格、图形等）呈现出来。", "数据可视化是把枯燥的数据和分析结果转化为图表、图形等直观形式，便于快速理解和发现规律。"],
  ["大数据技术的核心环节是（ ）。", "按本题教材口径，大数据技术的核心环节是数据分析：采集、存储、传输是基础环节，只有通过分析挖掘规律才能产生价值、支撑决策。"],
  ["大数据不仅包括传统的结构化数据（如数据库中的表格数据），还包括半结构化数据（如XML、JSON文件）和非结构化数据（如文本、图片、音频、视频等）。这里阐述的是大数据的哪个特征？", "题干列举结构化、半结构化、非结构化等多种数据形式并存，体现的是大数据的“数据多样性”（Variety）。"],
  ["将用户数据中的手机号码中间几位用“*”代替，该操作属于（ ）。", "把敏感信息（手机号、身份证号等）部分隐藏或变形以防泄露，属于数据脱敏。数据清洗是纠错去重，数据集成是多源合并，数据转换是格式规范化。"],
  ["大数据技术的目标是处理哪类数据？", "大数据技术面向全类型数据：结构化、半结构化和非结构化数据都在其处理范围内，因此选“所有选项所述类型”。"],
  ["大数据的处理流程中，最先进行的是（ ）。", "大数据处理一般流程：数据采集与预处理 → 数据存储与管理 → 数据处理与分析 → 数据可视化。源头第一步是采集与预处理。"],
  ["下列属于结构化数据的是（ ）。", "二维数据表（行、列固定，如关系数据库表格）是典型结构化数据；图像、声音、普通文本没有固定行列结构，属于非结构化数据。"],
  ["下列不是数据分析方法的是（ ）。", "统计分析、数据挖掘、机器学习都是规范的数据分析方法；“目测估量”凭主观肉眼估计、缺乏科学方法支撑，不属于数据分析方法。"],
  ["（ ）是长期存储在计算机内、有组织的、可共享的数据集合。", "数据库（DB）的定义就是长期存储在计算机内、有组织、可共享的数据集合。注意区分：数据库管理系统（DBMS）是管理数据库的软件，数据库系统（DBS）是包含硬件、软件、数据库和人员的整体系统。"],
  ["下列哪种数据采集方式是通过大量参与的用户来获取数据？", "众包（Crowdsourcing）是把任务分发给大量普通用户/志愿者来完成并收集结果，如众包标注、路况上报。传感器靠硬件采集，爬虫从网页抓取，日志来自系统自动记录。"],
  ["信息科技为大数据时代提供技术支撑，主要体现在（ ）。", "大数据的技术底座主要是存储（容量不断增加）、计算（CPU 处理能力大幅提升）和网络传输（带宽不断增加）三大基础能力的进步。D“个人应用日益增多”属于应用层表现，不是底层技术支撑。"],
  ["大数据思维包括（ ）。", "大数据思维的三大核心是：总体思维（看全样本）、容错思维（允许适度误差）、相关思维（重相关关系）。因果思维是传统小数据时代强调精确因果的思维，不属于大数据思维的三大转变方向，故不选 B。"],
  ["大数据时代人们对待数据的思维发生了重大转变，其中包括（ ）。", "三大转变是：样本→总体、精确→容错、因果→相关（对应 A、B、C）。D“从预测思维转向总结思维”方向说反了——大数据更强调面向未来预测，而不是只做事后总结。"],
  ["实际工作中采集数据的方式多样，包括（ ）等。", "数据采集渠道非常多样：公开出版物查阅（A）、企业内部数据库提取（B）、传感器设备自动采集（C）、问卷与市场调查（D）都是实际工作中的常见采集方式，全选。"],
  ["关于物联网、云计算与大数据的关系，说法正确的有（ ）。", "三者相辅相成：云计算提供弹性算力与存储底座（A），大数据处理需求推动云计算技术演进（B），物联网感知设备为大数据持续提供海量来源数据（C），三者相互促进共同发展（D）。"],
  ["数据预处理的内容包括（ ）。", "数据预处理三大典型工作：数据清洗（A 去错纠错）、数据集成（B 多源合并统一）、数据转换（C 规范化/标准化格式转换）。D“建模分析并预测新数据”属于后续的数据分析/挖掘阶段，不属于预处理。"],
  ["在信息时代尤其是大数据时代，人们习惯于主动或被动地接收符合自己偏好和兴趣的特定信息，从而桎梏于一个同质化的信息环境中，这种现象被称为“信息茧房”。信息茧房可能带来的危害有（ ）。", "信息茧房让人只看到自己认同的信息，危害在于认知与社会层面：形成偏见（B）、价值观偏颇和社交误导（C）、群体分歧与社会隔离加深（D）。A“个人隐私泄露”不是信息茧房本身的直接危害。"],
  ["打破“信息茧房”的有效措施包括（ ）。", "打破信息茧房要主动跳出算法推荐的信息闭环：开放心态接触不同观点（A）、批判性思维多方验证（B）、跨领域多元阅读（C）、与不同背景的人交流（D），四项均有效。"],
  ["大数据分析不能用于预测用户行为。", "大数据分析的重要用途之一就是通过历史行为数据挖掘规律、预测用户偏好与下一步行为（如个性化推荐、精准营销），所以说“不能用于预测”错误。"],
  ["大数据与云计算密切相关，云计算提供了大数据存储和处理所需的基础设施和服务，而大数据则利用云计算提供的资源进行高效数据处理和分析。", "云计算提供弹性计算和存储资源池（基础设施与服务），大数据依托这些资源进行海量数据的存储、处理和分析，二者相互支撑、密切相关，说法正确。"],
  ["大数据分析不需要强大的算力和高效的算法。", "海量、多类型、高速产生的数据单靠人工和普通小算力无法处理，大数据分析正需要强大算力支撑与高效算法优化，故题干说法错误。"],
  ["大数据的价值在于数据本身，而非数据分析的结果。", "原始数据本身往往是零散、粗糙的，大数据的价值主要通过清洗、分析、挖掘出有价值的信息与洞察并辅助决策来体现，所以说“价值在于数据本身而非分析结果”错误。"],
  ["大数据主要指数据量的大小，而与数据的种类、结构和产生速度无关。", "大数据不只是“量大”，还包含种类多样（Variety）、产生和处理速度快（Velocity）等核心特征，与数据种类、结构和速度密切相关，故说法错误。"],
  ["日常生活中的社交媒体点赞数据属于大数据范畴。", "社交媒体点赞数据体量庞大、实时高速产生、用户覆盖面广，是典型的大数据来源之一，属于大数据范畴。"],
  ["大数据只对互联网企业有用，传统行业用不到。", "大数据在传统行业同样大有可为，例如零售选品补货、制造业预测性维护、金融风控、医疗辅助诊断、交通调度等都能用，并非互联网行业专属。"],
  ["数字经济时代，数据被视为新的石油。", "这是数字经济中的经典比喻：数据像工业时代的石油一样是关键生产资源，需要开采、提炼（分析处理）才能转化为推动发展的巨大价值，说法正确。"],
  // B2 专题6 补充解析
  ["监督学习主要用于（）。", "监督学习用带标签的数据训练模型，主要用于分类（预测离散类别，如垃圾邮件识别）和回归（预测连续数值，如房价预测）。聚类不需要标签，属于无监督学习。"],
  ["强化学习的核心思想是（）。", "强化学习让智能体在与环境的交互中不断试错，根据获得的奖励（正反馈）和惩罚（负反馈）调整行为策略、最大化长期收益。有标签数据训练属于监督学习。"],
  ["深度学习是指使用（）神经网络模型的机器学习方法。", "深度学习中的“深度”指神经网络包含多个隐藏层（多层非线性变换结构），通过深层网络逐层提取抽象特征，而不是单一层级。"],
  ["分类和聚类，说法正确的是（）。", "分类属于监督学习，训练样本需要预先提供类别标签；聚类属于无监督学习，不需要标签，直接根据样本特征相似性自动分组。"],
  ["分类和回归，说法正确的是（）。", "分类预测离散类别（如猫/狗、是否患病），回归预测连续数值（如房价、气温）。A 准确描述了二者输出类型的本质区别。"],
  ["以下哪个问题可以用回归算法来解决？", "预测房价是输出一个连续数值（多少钱），属于回归任务。B“是否有心血管病”、D“明天是否下雨”输出“是/否”类别，属于分类；C 拍照识图属于图像分类识别。"],
  ["无监督学习主要用于（）。", "无监督学习处理无标签数据，主要用于聚类（自动发现数据分组结构）；分类和回归需要标签，属于监督学习。"],
  // B3 补充解析
  ["人工神经网络的结构有哪几层组成？", "人工神经网络标准分层为：输入层（接收原始特征）、隐藏层（中间一层或多层特征变换）和输出层（输出预测结果）。教材里没有独立的“计算层”这一组成层，故不选 D。"],
  ["关于分类和聚类算法的区别，以下哪些描述是正确的？", "A、C 说的是分类（监督学习）：需要预定义类别标签训练，学习输入到标签的映射；B、D 说的是聚类（无监督学习）：无需标签，根据数据点相似性发现潜在分组并归入同组。四项描述均正确。"],
  ["2024诺贝尔物理奖获得者（ ）是人工智能领域的先驱，他们基于人工神经网络实现机器学习的基础性发现和发明是现代人工智能技术的重要基石。", "2024 年诺贝尔物理学奖授予约翰·霍普菲尔德（John J. Hopfield）和杰弗里·辛顿（Geoffrey E. Hinton），表彰他们在使用人工神经网络实现机器学习方面的基础性发现和发明。图灵、冯·诺依曼虽是计算机领域巨匠，但不是 2024 年该奖得主。"],
  ["以下哪种硬件在深度学习中扮演了重要角色，因为它能解决并行计算问题，显著提高计算速度。", "GPU 拥有大量并行计算核心，能同时处理海量矩阵与向量运算，而神经网络训练和推理的核心正是大规模并行张量计算，因此 GPU 大幅加速了深度学习。CPU 强在复杂逻辑串行处理，SSD 是固态硬盘，RAM 是内存。"],
  ["要想让机器具有智能，必须让机器具有知识。因此，在人工智能中有一个研究领域，主要研究计算机如何自动获取知识与技能，实现自我完善，这门研究分支学科叫（ ）。", "研究计算机如何自动获取知识与技能、实现自我完善，这门分支学科叫机器学习。专家系统侧重用已有专家规则推理，神经网络是模型结构，模式识别侧重识别分类任务。"],
  ["机器学习中的主要挑战，不正确的是（ ）。", "机器学习建模的常见挑战有：欠拟合（A 模型太简单拟合不足）、过拟合（B 模型太复杂死记硬背训练集）、数据质量差与特征缺乏信息量（C）。训练集和测试集的划分是标准建模流程步骤，用来评估模型泛化能力，本身不是缺陷或挑战，故选 D。"],
  ["以下哪一个是机器学习的合理定义？（ ）", "机器学习经典定义强调让计算机无须针对每个细节明确编程，就能从数据/经验中自动学习并改进性能（B）。A 只说了标记数据，漏掉了无监督/强化学习；C、D 把机器学习等同于编程科学或机器人学，范围过窄。"],
  ["人工智能的目的是让机器能够（）。", "人工智能的核心目标是模拟、延伸和扩展人的智能，让机器具备感知、学习、推理、决策等能力以辅助人类，而不是追求与人类思维一模一样或完全取代人类。"],
  ["奠定了人工智能理论基础的是（ ）。", "本题按平台给定的标准答案选 A（图灵测试）。1950 年图灵提出“图灵测试”（模仿游戏），为判断机器能否表现出智能提供了经典理论判据。注意：图灵机是通用计算模型，本考点在考试平台的标准答案为“图灵测试”，答题请选 A。"],
  ["大型模型通常需要大规模的数据集进行训练，以优化其参数，增强其学习表示的能力，从而提升模型的性能和泛化能力到新的数据样本上。这种数据集的大小和质量对于模型在未见数据上的表现至关重要，因为它们影响着模型捕捉数据分布特征的能力和避免过拟合的效力。", "大型模型参数多、表达能力强，需要大规模且高质量的数据集来训练优化参数、学到真实的数据分布规律，避免死记硬背训练样本（过拟合），从而提升在未见新数据上的泛化能力，故判断为正确。"],
  ["样本通常由一组特征和一个标签组成。", "在常见的监督学习数据集里，一个样本（一条数据记录）通常由描述其属性的输入特征（一组特征值）和对应的类别/目标标签组成。题干用“通常”限定，符合教材一般描述，判断为正确。"],
  ["最常见的两个监督式任务是回归和分类。", "监督学习最常见的两大任务就是分类（预测离散标签）和回归（预测连续数值），说法正确。"],
  ["如果模型在训练数据上表现很好，但是对新实例的泛化能力很差，那么该模型很可能过度拟合训练数据（或者在训练数据上运气太好）。", "训练集上表现好、未见的新数据上表现差，是过拟合（overfitting）的典型症状——模型过度记住了训练数据的细节和噪声，而没有学到通用规律，故判断正确。"],
  ["机器学习是一门能够让系统从数据中学习的计算机科学。", "机器学习是人工智能的核心分支，本质是一门研究如何让计算机系统从数据/经验中自动归纳规律、无需显式编程即可完成特定任务的计算机科学，说法正确。"],
  ["人们需要把分类器学习的样本的特点进行量化，这些量化后的数据，如鸢尾花的高度、花瓣的长度、花瓣的宽度等就是鸢尾花的特征。这些特征都是有效的，可以提供给分类器进行训练。", "计算机模型只能处理数值，因此要把样本特点量化为可计算的数值指标（如花的高度、花瓣长宽等特征值），再输入分类器进行训练。题干强调把特点量化成可训练的特征数据，按平台标准答案判断为正确。"],
  ["要想让机器具有智能，必须让机器具有知识。因此，在人工智能中有一个研究领域，主要研究计算机如何自动获取知识和技能，实现自我完善，这门研究分支学科叫机器学习。", "该描述正是“机器学习”学科的定义：让计算机自动从数据和经验中获取知识技能、自我完善，故判断为正确。"],
  ["人工智能三大学派是符号主义、连接主义、行为主义。", "人工智能三大学派（三大门派）正是符号主义、连接主义和行为主义，说法正确。"],
  // WPS 补充解析
  ["如果在文档中每一页都要出现相同的内容，可以通过（ ）设置。", "页眉和页脚位于每页顶部与底部区域，在页眉页脚里输入一次内容（如校名、标题、页码），整篇文档的每一页都会自动重复显示。"],
  ["如果文档中的内容在一页没满的情况下需要强制换页，则可采取强制换页的操作是（ ）。", "插入分页符能立刻另起一页，不受当前页是否写满的限制，且删改前文时不会错位。按 Enter 只是分段换行，连按很多个换行符来撑出新页既笨重又容易因前文增删而错位。"],
  ["在WPS文字中，以下对表格操作的叙述，错误的是（ ）。", "本题选错误项。A 单元格可输入文本、数字、插入图片，C 单元格可合并和拆分，D 规整的文字与表格可通过“文本转换成表格/表格转换成文本”互相转换，这三项均正确；B 按平台标准答案判为错误叙述，故选 B。"],
  ["将定位符定位于句子“飞流直下三千尺”中的“直”与“下”之间，单击【Delete】键，则该句子（ ）。", "Delete 键删除光标右侧的字符（Backspace 退格键才删光标左侧字符）。光标在“直”和“下”之间，按 Delete 删除的是“下”，原句变为“飞流直三千尺”，选 B。"],
  ["在WPS文字中，如何设置字体的斜体效果？", "字体样式（加粗 B、倾斜 I、下划线 U 等）统一在【开始】选项卡的“字体”功能组中设置，【插入】管插入对象，【引用】管目录脚注引用。"],
  ["在WPS文字的操作过程中，如果对刚编辑的文档内容不满意，可以（ ）。", "对刚做的操作不满意用【撤销】（快捷键 Ctrl+Z）退回上一步。剪切/复制/粘贴是用来移动或复制内容的，不能撤销误操作。"],
  ["WPS文字中，【查找替换】功能可以改变文字的（ ）。", "【查找替换】不仅能替换文字内容（A），在“替换”对话框的格式设置里还能指定查找/替换字体格式（B，如把某字体换成红色加粗）和段落格式（C，如缩进、行距），所以三项都对，选 D。"],
  ["关于WPS文档标签的说法中错误的是（ ）。", "WPS 多文档标签支持鼠标拖拽调整排列顺序（A 对），支持右键菜单把文档拆分为独立窗口（C 对），也支持直接把标签拖出来成为独立窗口（D 对）。因此说“顺序不可改变”的 B 是错误的。"],
  ["关于幻灯片页面版式的叙述，不正确的是（ ）。", "幻灯片的大小（页面设置）、方向（横向/纵向）和模板主题都可以随时修改，同一演示文稿也允许使用多种主题/模板（对个别幻灯片应用不同主题）。说“模板一旦选定以后不可改变”的 B 不正确。"],
  ["WPS演示中，想要在“空白”版式的幻灯片中添加文本框，应在（ ）选项卡操作。", "文本框属于插入对象，在【插入】选项卡点击【文本框】后在幻灯片任意位置拖出即可。空白版式只是默认没有占位符，照样可以插入文本框。"],
  ["在WPS演示中，不能设置超链接的对象是（ ）。", "按本题平台标准答案选 D（音频和视频）。图片和形状、文本和文本框、艺术字都是常见的超链接承载对象，可链接到网页、文件或其他幻灯片；音频、视频按媒体播放对象处理，不列入普通超链接对象。"],
  ["如何快速为WPS演示的所有幻灯片中添加LOGO？", "【视图 → 幻灯片母版】中插入 LOGO 一次，所有基于该母版的幻灯片会自动带上统一的 LOGO，一次修改全部生效。逐页复制粘贴既慢又容易漏页，而且后续换 LOGO 没法批量改。"],
  ["在WPS演示中，设置幻灯片放映的换页效果为“线条”，应在（ ）选项卡操作。", "换页/页面过渡效果（这一页翻到下一页的特效，如线条、淡出、擦除）在【切换】选项卡设置。注意区分：【动画】选项卡管的是单页里文字、图片等对象的动画，不管整页换页。"],
  ["WPS演示中，在空白幻灯片中不可以直接插入（ ）。", "在 WPS 演示的插入对象中，文本框、艺术字、表格都可以在【插入】中作为独立对象直接插入；而“文字”本身必须依托文本框或占位符才能输入，不能作为独立对象直接插入，故选 B（注意题干问“不可以”）。"],
  ["在幻灯片中插入声音元素，幻灯片播放时（ ）。", "插入音频后，其播放设置非常灵活：可设为自动播放或单击播放、是否循环、是否跨幻灯片连续播放、音量大小及何时停止，A、B、C 说的“只能”都过于绝对。"],
  ["在 WPS 智能表格中，若要对智能表格中的数据进行版本控制（如查看历史版本、恢复到某个版本），可使用以下哪个功能？（ ）", "历史版本属于文件记录管理，在【文件 - 历史记录 - 历史版本】中查看每次修改记录并恢复到指定版本。【数据】选项卡主要管排序筛选等数据处理。"],
  ["在 WPS 智能表单中，若要设置表单中某问题的答案选项可多选且有数量限制，可在以下哪个位置操作？（ ）", "某道题设为多选及最多/最少可选几项，是对具体题目的规则设置，在该题的【问题编辑 - 多选设置】中操作（原选项文字保留原题表述）。表单整体设置、数据收集和分析页不负责单题选项数量上限。"],
  ["WPS演示普通视图模式由（ ）组成。", "WPS 演示普通视图主要包含幻灯片栏（左侧缩略图窗格）、大纲栏和下方/侧边的备注栏（用于写演讲备注），A、B、C 正确。属性窗格是设置格式时的辅助面板，不属于普通视图固定定义组成。"],
  ["在WPS演示中，以下哪些操作可以调整幻灯片的显示顺序？", "调整幻灯片顺序的常用方法：左侧直接拖动幻灯片缩略图（A）、切换到大纲视图拖动对应幻灯片条目移动（B）、在编辑视图中剪切某张幻灯片再到目标位置粘贴（C）。WPS 演示里没有通用的“【排序】”按钮来排幻灯片顺序，故 D 不选。"],
  // 专题10 大模型补充解析
  ["关于大语言模型的基本概念，以下哪项描述是正确的？", "大语言模型（LLM）能理解和生成自然语言，可广泛用于翻译、问答、摘要、写作、编程辅助等任务，并不只能做翻译，也能处理复杂文本，更不是对人类智能的简单复制。"],
  ["大语言模型在处理自然语言时，以下哪项描述是正确的？", "大语言模型本质上基于从海量数据中学到的统计规律和模式进行文本预测与生成，并不具备人类真正意义上的深层语义意识理解（B）。D 说性能与数据量成反比明显错误，C 忽视了很多模型的多语言能力，A 的“完全理解”说法过绝对。"],
  ["大语言模型在自然语言处理中的应用，以下哪项描述是错误的？", "本题选错误项 C：大语言模型非常擅长生成连贯流畅的对话，是对话系统/智能助手的基础，所以“无法用于生成连贯的对话系统”错误。情感分析（A）、机器翻译（B）、文本分类（D）都是其常见 NLP 应用。"],
  ["大语言模型通常基于哪种类型的神经网络架构?", "当前主流大语言模型都基于 Transformer（变换器）架构，其核心自注意力机制能高效并行处理文本序列和长距离依赖。CNN 主要用于图像局部特征，传统 RNN 串行处理长序列效率低，GAN 是对抗生成框架。"],
  ["下列哪一项不是大语言模型的主要特点?", "大语言模型参数动辄数十亿到千亿级，训练和推理都需要大量 GPU 算力与显存，“对计算资源要求很低”（D）不是其特点。海量文本训练（A）、理解复杂语义关系（B）、生成高质量文本（C）都是其主要特点。"],
  ["大语言模型在下列哪个应用领域中表现出色?", "文本翻译是语言到语言的转换任务，属于大语言模型的核心强项（C）。图像识别、自动驾驶感知和三维建模主要依赖计算机视觉或三维几何模型（多模态模型扩展了视觉能力，但本题题干指纯大语言模型最突出的领域）。"],
  ["在处理敏感信息时，使用大语言模型需要注意什么?", "处理敏感信息（个人身份信息、商业机密、未公开资料等）时，最需要注意的是保护用户隐私与数据安全（B），避免敏感数据被上传泄露或用于非授权训练。速度和输出质量是效果指标，不是安全首要关注点。"],
  ["大语言模型的一个主要局限是什么?", "按本题平台考点选 C（缺乏常识推理能力）：大模型基于概率统计生成文本，在稳定常识推理、复杂因果推断上仍可能出错或产生“一本正经胡说八道”的幻觉。A“无法处理长文本”（现代模型有长上下文窗口）和 D“不能生成任何文本”明显不符事实。"],
  ["以下哪项技术有助于减少大语言模型中的偏见?", "偏见往往来自训练数据中的分布失衡与刻板印象，精心选择和平衡训练数据来源与代表性（C）能从源头减少偏见。单纯增加参数（A）会放大已有偏差；用更少数据（B）和减少训练时间（D）只会让模型学得更差，无法消除偏见。"],
  ["大语言模型通过哪种方式来改进其性能以适应特定任务?", "微调（Fine-tuning）是在已预训练的大模型基础上，用特定领域或特定任务的标注数据继续训练调整参数，使通用模型快速适应专业任务（C）。模型压缩是为了缩小体积降低部署成本，数据增强是用来扩充样本。"],
  ["下列哪项是评估大语言模型性能的标准之一?", "评估大语言模型核心看其语言理解能力（如阅读理解、常识问答、逻辑推理等基准评测，C）。计算机视觉精度、语音识别准确率、机械臂控制精确度分别是视觉、语音和硬件控制领域的指标。"],
  ["大语言模型在实际部署时面临的一个挑战是什么?", "大模型参数量大，部署需要高性能 GPU 服务器、大显存与高能耗，日常还要持续监控、推理加速优化和更新，因此部署和维护成本高（C）是主要工程挑战。A“模型体积小”、B“训练成本低”与事实相反。"],
  ["关于大语言模型的安全性，下列说法正确的是（ ）。", "大语言模型可能被滥用于生成误导性虚假信息、网络钓鱼话术、侵权或带有偏见的有害内容，存在真实的安全风险，所以 B 正确。A“只处理文本就没有安全问题”、C“不联网就绝对安全”（仍可能泄露训练数据或输出敏感内容）、D“不需要采取任何措施”都过于绝对，必须做好内容审核与安全防护。"],
  ["与多模态模型相比，纯大语言模型的局限主要体现在？", "纯大语言模型只处理文本这一种模态，与能处理图像、音频、视频的多模态模型相比，最直接的局限是缺乏原生的视觉理解能力（看不懂图片），故选 A。纯文本模型同样具备语言理解、一定推理能力和训练过程，B、C、D 说法错误。"]
];

const FILL_EXP = new Map();
FILL_LIST.forEach(function (pair) { FILL_EXP.set(normKey(pair[0]), pair[1]); });

/* ---------------- 模块归类 ---------------- */
function assignChapter(batchId, stem, chapterName) {
  // 严格按教材 1—9 章归类；B11 自带 chapter 字段
  if (chapterName) return chapterName;
  if (batchId === "B1") return "数据与大数据";
  if (batchId === "B5") return "WPS 办公";
  if (batchId === "B6" || batchId === "B7") return "大语言模型";
  if (batchId === "B8") return "具身智能";
  if (batchId === "B9") return "计算与思维变革";
  if (batchId === "B10") return "信息数字化";
  if (batchId === "B2" || batchId === "B3" || batchId === "B4") {
    if (/大模型|大型模型|大语言模型|生成式|预训练|微调|提示词|幻觉|Transformer|ChatGPT|chatGPT|token|词元/i.test(stem)) return "大语言模型";
    if (/监督学习|无监督|强化学习|聚类|分类|回归|深度学习|神经网络|支持向量机|过拟合|过度拟合|泛化|样本|机器学习|GPU|训练集|测试集|特征/i.test(stem)) return "机器学习";
    return "人工智能";
  }
  return "人工智能";
}

/* ---------------- 规范化单题 ---------------- */
function answerOptionTexts(type, options, ans) {
  if (type === "single" || type === "multi") {
    return String(ans).toUpperCase().split("").map(function (ch) { return options[ch.charCodeAt(0) - 65]; }).sort();
  }
  if (type === "judge") return [String(ans) === "T" ? "__TRUE__" : "__FALSE__"];
  return [normKey(ans)];
}

const pool = [];
const byStem = new Map();
const batchQids = {};
const conflicts = [];
const mergeNotes = [];
const SOURCES_META = [
  { batchId: "B1", title: "超星学习通：计算机复习作业（信息与大数据基础，30题）", url: "" },
  { batchId: "B2", title: "超星学习通：专题6 - 机器学习-1（20题，原卷）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=58338004&type=2" },
  { batchId: "B3", title: "超星学习通：专题7 - 机器学习（75题，原卷）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=58525893&type=2" },
  { batchId: "B4", title: "超星学习通：专题8 - 人工智能概述（已收录第1—19题，末尾判断大题待补）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=58827634&type=2" },
  { batchId: "B5", title: "超星学习通：专题9 - WPS（28题，原卷）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=58885838&type=2" },
  { batchId: "B6", title: "超星学习通：专题10 - 大模型（35题，原卷）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=59135247&type=2" },
  { batchId: "B7", title: "超星学习通：专题11 - 大语言模型（36题，原卷；原页未附标准答案已核定）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=59135323&type=2" },
  { batchId: "B8", title: "超星学习通：专题12 - 具身智能（20题，原卷）", url: "https://stat2-ans.chaoxing.com/study-knowledge/ans?courseid=265510569&cpi=574720298&clazzid=157430723&ut=s&relationId=59135357&type=2" },
  { batchId: "B9", title: "超星学习通章节测验：作业1-专题1 计算与思维方式变革（5题，满分100，截图成绩100分）", url: "" },
  { batchId: "B10", title: "超星学习通章节测验：专题2 信息在计算机中的表示（10题，满分100，截图成绩80分；2处失分已核定正确答案）", url: "" },
  { batchId: "B11", title: "教材1—9章期末易考易错补充题（按老师2026-12-24发布的题型与范围编写，76题，非原卷）", url: "" },
  { batchId: "B12", title: "重点考点加练（按最新考试范围继续编写，60题，覆盖计算、分类/回归、AI流派、大模型、具身智能等，非原卷）", url: "" }
];
const BATCHES = [
  { batchId: "B1", list: B1, shortSrc: "信息与大数据作业" },
  { batchId: "B2", list: B2, shortSrc: "专题6" },
  { batchId: "B3", list: B3, shortSrc: "专题7" },
  { batchId: "B4", list: B4, shortSrc: "专题8" },
  { batchId: "B5", list: B5, shortSrc: "专题9" },
  { batchId: "B6", list: B6, shortSrc: "专题10" },
  { batchId: "B7", list: B7, shortSrc: "专题11" },
  { batchId: "B8", list: B8, shortSrc: "专题12" },
  { batchId: "B9", list: B9, shortSrc: "专题1" },
  { batchId: "B10", list: B10, shortSrc: "专题2" },
  { batchId: "B11", list: B11, shortSrc: "教材补充" },
  { batchId: "B12", list: B12, shortSrc: "重点加练" }
];

BATCHES.forEach(function (batch) {
  const qids = [];
  batch.list.forEach(function (raw) {
    const cleaned = cleanStem(raw.stem, raw.type);
    let stem = cleaned.stem;
    let type = raw.type;
    if (cleaned.forceSingle && type === "multi") {
      // 原平台放在多选大题里但题干标注“此题为单选”，规范为单选以支持点选即判
      type = "single";
    }
    let options = (type === "single" || type === "multi") ? raw.options.map(cleanOption) : [];
    let ans = String(raw.ans).trim();
    if (type === "judge") {
      if (!/^[TF]$/.test(ans)) ans = ["T", "对", "正确", "true"].indexOf(ans) >= 0 ? "T" : "F";
    } else if (type === "single" || type === "multi") {
      ans = ans.toUpperCase().replace(/[^A-H]/g, "").split("").sort().join("");
    }
    const ansTexts = answerOptionTexts(type, options, ans);
    const key = normKey(stem);
    const officialExp = cleanExp(raw.exp);
    const chapter = assignChapter(batch.batchId, stem, raw.chapter);
    const sourceTag = batch.shortSrc;
    const myAns = raw.my ? String(raw.my).trim().toUpperCase() : null;
    if (myAns && myAns !== ans) {
      mergeNotes.push(batch.shortSrc + " 第" + raw.n + "题：原页“我的答案”=" + myAns + "，核定正确答案=" + ans + "（已按正确口径录入）");
    }

    if (byStem.has(key)) {
      const exist = byStem.get(key);
      const existAnsTexts = answerOptionTexts(exist.type, exist.options, exist.ans);
      const sameAnswer = existAnsTexts.length === ansTexts.length && existAnsTexts.every(function (v, i) { return v === ansTexts[i]; });
      if (!sameAnswer) {
        conflicts.push({ id: exist.id, qidNew: batch.batchId + "#" + raw.n, stem: stem.slice(0, 40), existAns: exist.ans, newAns: ans });
        // 答案口径冲突时绝不强行合并，单独建题保留差异
      } else {
        // 合并：保留已有 ID，更新来源；官方解析优先于补写解析，更长且非占位解析优先
        if (exist.sourceTags.indexOf(sourceTag) < 0) exist.sourceTags.push(sourceTag);
        exist.source = exist.sourceTags.map(function (s) { return "超星作业·" + s; }).join(" / ");
        const curIsOfficial = exist.hasOfficialExp;
        if (officialExp && (!curIsOfficial || officialExp.length > exist.explanation.length + 20)) {
          exist.explanation = officialExp;
          exist.hasOfficialExp = true;
        }
        if (chapter && exist.chapter !== chapter) {
          // 同一题归属同一模块，保持首次确定的模块
        }
        qids.push(exist.id);
        return;
      }
    }

    const id = "cs-" + String(pool.length + 1).padStart(3, "0");
    const fillExp = FILL_EXP.get(key) || "";
    const explanation = officialExp || fillExp || String(raw.exp ? "" : "");
    if (!officialExp && !fillExp) {
      console.warn("WARN 缺解析: " + id + " " + stem.slice(0, 50));
    }
    const item = {
      id: id,
      type: type,
      chapter: chapter,
      period: chapter,
      topic: chapter,
      stem: stem,
      options: options,
      ans: ans,
      explanation: explanation,
      source: raw.origin === "教材补充" ? "教材补充" : "超星作业·" + sourceTag,
      origin: raw.origin || "资料原题",
      keywords: [],
      keywordFallback: false,
      accepted: Array.isArray(raw.accepted) ? raw.accepted.slice() : (type === "fill" ? [ans] : []),
      points: [],
      material: "",
      materialSource: "",
      year: "",
      importance: raw.importance || "",
      sourceTags: [sourceTag],
      hasOfficialExp: !!officialExp,
      origNo: batch.batchId + "-" + raw.n
    };
    pool.push(item);
    byStem.set(key, item);
    qids.push(id);
  });
  batchQids[batch.batchId] = qids;
});

if (conflicts.length) {
  console.error("CONFLICTS FOUND (kept separate):", JSON.stringify(conflicts, null, 2));
}

/* ---------------- 排序：按模块教学顺序 + ID 顺序（不改 ID） ---------------- */
const MODULE_ORDER = ["计算与思维变革", "信息数字化", "计算系统", "数据与大数据", "人工智能", "机器学习", "大语言模型", "具身智能", "WPS 办公"];
const sortedItems = pool.slice().sort(function (a, b) {
  const ma = MODULE_ORDER.indexOf(a.chapter), mb = MODULE_ORDER.indexOf(b.chapter);
  if (ma !== mb) return ma - mb;
  return a.id.localeCompare(b.id);
}).map(function (it) {
  const clean = Object.assign({}, it);
  delete clean.sourceTags;
  delete clean.hasOfficialExp;
  delete clean.origNo;
  return clean;
});

/* ---------------- 多套 100 分原卷 ---------------- */
const idOf = (bid, n) => batchQids[bid][n - 1];
function pickRange(bid, a, b) {
  const out = [];
  for (let n = a; n <= b; n++) out.push(idOf(bid, n));
  return out;
}
function filterByType(bid, type) {
  const seen = new Set();
  const out = [];
  batchQids[bid].forEach(function (id) {
    const p = pool.find(function (q) { return q.id === id; });
    if (p && p.type === type && !seen.has(id)) { seen.add(id); out.push(id); }
  });
  return out;
}
function assertUnique(items, label) {
  if (new Set(items).size !== items.length) {
    const dup = items.filter(function (v, i) { return items.indexOf(v) !== i; });
    throw new Error(label + " 模拟卷内部有重复题 ID: " + Array.from(new Set(dup)).join(", "));
  }
}

const mocks = [
  {
    id: "cs-p1", title: "信息与大数据综合卷", total: 100, pass: 60, suggestMinutes: 30,
    sections: [
      { name: "单项选择题", type: "single", perItem: 3.3, items: filterByType("B1", "single") },
      { name: "多项选择题", type: "multi", scoreMax: 26.6, items: filterByType("B1", "multi") },
      { name: "判断题", type: "judge", perItem: 3.4, items: filterByType("B1", "judge") }
    ]
  },
  {
    id: "cs-p2", title: "专题6 · 机器学习-1（原卷）", total: 100, pass: 60, suggestMinutes: 20,
    sections: [
      { name: "多项选择题", type: "multi", perItem: 5, items: pickRange("B2", 1, 2) },
      { name: "单项选择题", type: "single", perItem: 5, items: pickRange("B2", 3, 8) },
      { name: "判断题", type: "judge", perItem: 5, items: pickRange("B2", 9, 20) }
    ]
  },
  {
    id: "cs-p3", title: "专题7 · 机器学习（原卷）", total: 100, pass: 60, suggestMinutes: 60,
    sections: [
      { name: "多项选择题", type: "multi", scoreMax: 14.3, items: pickRange("B3", 1, 11) },
      { name: "单项选择题", type: "single", scoreMax: 53.5, items: pickRange("B3", 12, 52) },
      { name: "判断题", type: "judge", scoreMax: 30.8, items: pickRange("B3", 53, 74) },
      { name: "填空题", type: "fill", perItem: 1.4, items: pickRange("B3", 75, 75) }
    ]
  },
  {
    id: "cs-p4", title: "专题9 · WPS（原卷）", total: 100, pass: 60, suggestMinutes: 30,
    sections: [
      { name: "单项选择题", type: "single", scoreMax: 92.8, items: pickRange("B5", 1, 26) },
      { name: "多项选择题", type: "multi", perItem: 3.6, items: pickRange("B5", 27, 28) }
    ]
  },
  {
    id: "cs-p5", title: "专题10 · 大模型（原卷）", total: 100, pass: 60, suggestMinutes: 35,
    sections: [
      { name: "判断题", type: "judge", perItem: 2.8, items: pickRange("B6", 1, 7) },
      { name: "单项选择题", type: "single", scoreMax: 65.9, items: pickRange("B6", 8, 30) },
      { name: "多项选择题", type: "multi", scoreMax: 14.5, items: pickRange("B6", 31, 35) }
    ]
  },
  {
    id: "cs-p6", title: "专题11 · 大语言模型（原卷）", total: 100, pass: 60, suggestMinutes: 35,
    sections: [
      { name: "单项选择题", type: "single", scoreMax: 63.6, items: pickRange("B7", 1, 23) },
      { name: "多项选择题", type: "multi", scoreMax: 14, items: pickRange("B7", 24, 28) },
      { name: "判断题", type: "judge", scoreMax: 22.4, items: pickRange("B7", 29, 36) }
    ]
  },
  {
    id: "cs-p7", title: "专题12 · 具身智能（原卷）", total: 100, pass: 60, suggestMinutes: 25,
    sections: [
      { name: "单项选择题", type: "single", perItem: 5, items: pickRange("B8", 1, 10) },
      { name: "多项选择题", type: "multi", perItem: 5, items: pickRange("B8", 11, 20) }
    ]
  },
  {
    id: "cs-p8", title: "专题1 · 计算与思维方式变革（原卷）", total: 100, pass: 60, suggestMinutes: 10,
    sections: [
      { name: "单项选择题", type: "single", perItem: 20, items: pickRange("B9", 1, 5) }
    ]
  },
  {
    id: "cs-p9", title: "专题2 · 信息在计算机中的表示（原卷）", total: 100, pass: 60, suggestMinutes: 15,
    sections: [
      { name: "单项选择题", type: "single", perItem: 10, items: pickRange("B10", 1, 7) },
      { name: "填空题", type: "fill", perItem: 10, items: pickRange("B10", 8, 10) }
    ]
  },
  {
    id: "cs-p10", title: "期末考试仿真卷（按最新题型与范围）", total: 100, pass: 60, suggestMinutes: 90,
    sections: [
      { name: "单项选择题（50题，每题1分）", type: "single", perItem: 1, items:
        pickRange("B11", 1, 31).concat(
          pickRange("B9", 1, 5),
          pickRange("B10", 1, 7),
          pickRange("B2", 3, 8),
          pickRange("B3", 17, 17)
        ) },
      { name: "多项选择题（24题，每题1分）", type: "multi", perItem: 1, items:
        pickRange("B11", 32, 48).concat(
          pickRange("B3", 1, 1), pickRange("B3", 3, 5), pickRange("B3", 9, 11)
        ) },
      { name: "判断题（10题，每题1分）", type: "judge", perItem: 1, items: pickRange("B11", 49, 58) },
      { name: "填空题（8题，每题2分）", type: "fill", perItem: 2, items: pickRange("B11", 66, 73) }
    ]
  }
];
const ITEM_MAP = new Map(sortedItems.map(function (q) { return [q.id, q]; }));
mocks.forEach(function (m) {
  m.autoFill = true;
  m.sections.forEach(function (s) {
    assertUnique(s.items, m.title);
    s.items.forEach(function (id) { if (!ITEM_MAP.has(id)) throw new Error("模拟卷引用了不存在的题目 " + id); });
  });
  const allIds = m.sections.reduce(function (a, s) { return a.concat(s.items); }, []);
  assertUnique(allIds, m.title);
  const fullScore = m.sections.reduce(function (sum, s) {
    const per = Number(s.perItem || (s.scoreMax ? s.scoreMax / s.items.length : 1));
    return sum + per * s.items.length;
  }, 0);
  const rounded = Math.round(fullScore * 10) / 10;
  if (rounded !== m.total) throw new Error(m.title + " 满分计算为 " + rounded + "，不等于 " + m.total);
  console.log("PASS 模拟卷满分核对:", m.title, m.sections.reduce(function (n, s) { return n + s.items.length; }, 0) + "题", "满分", rounded);
});

/* ---------------- 名词解释词条与速记 ---------------- */
const terms = [
  { name: "数据库", chapter: "数据与大数据", definition: "长期存储在计算机内、有组织、可共享的数据集合。" },
  { name: "数据库管理系统", aliases: ["DBMS"], chapter: "数据与大数据", definition: "用于建立、使用和维护数据库的系统软件（如 MySQL、Access 等），负责数据定义、操纵、安全与并发控制。注意区别于作为数据集合的“数据库”。" },
  { name: "结构化数据", chapter: "数据与大数据", definition: "具有固定字段和行列结构的数据，典型代表是关系数据库中的二维数据表，便于用 SQL 查询。" },
  { name: "非结构化数据", chapter: "数据与大数据", definition: "没有固定行列结构的数据，如普通文本、图片、音频、视频等，需要专门的解析与特征提取技术处理。" },
  { name: "数据清洗", chapter: "数据与大数据", definition: "数据预处理的一环，指发现并纠正数据中的错误、缺失、不一致、重复或不相关数据，提高数据质量。" },
  { name: "数据集成", chapter: "数据与大数据", definition: "数据预处理的一环，指将来自不同来源、不同格式的数据合并到一个统一、一致的数据集中。" },
  { name: "数据转换", chapter: "数据与大数据", definition: "数据预处理的一环，指把数据转换为适合分析和建模的格式，包括数据类型转换、标准化和规范化。" },
  { name: "数据脱敏", chapter: "数据与大数据", definition: "对手机号、身份证号等敏感数据进行隐藏、替换或变形处理（如中间几位用星号代替），保护个人隐私与数据安全。" },
  { name: "数据可视化", chapter: "数据与大数据", definition: "利用图表、图形、仪表盘等直观视觉形式呈现数据与分析结果，帮助人们快速发现规律和趋势。" },
  { name: "众包", chapter: "数据与大数据", definition: "一种把任务分发给大量普通网络用户或志愿者来完成、从而收集数据或解决问题的模式，如众包数据标注与路况上报。" },
  { name: "信息茧房", chapter: "数据与大数据", definition: "在算法推荐和个人偏好筛选下，人们只接触符合自身兴趣的同质化信息，像被蚕茧包裹一样困在封闭信息环境中的现象。" },
  { name: "监督学习", chapter: "机器学习", definition: "利用带有已知标签的训练样本学习输入到输出的映射关系，主要用于分类（预测离散类别）和回归（预测连续数值）。" },
  { name: "无监督学习", chapter: "机器学习", definition: "不依赖人工标注标签，直接从无标签数据中发现内在结构和规律的机器学习方法，典型应用是聚类。" },
  { name: "强化学习", chapter: "机器学习", definition: "与监督学习、无监督学习并列的第三类学习方式：智能体在环境中通过不断试错，根据奖励和惩罚反馈调整策略以最大化长期收益。" },
  { name: "机器学习", chapter: "机器学习", definition: "人工智能的重要分支，研究如何让计算机系统无需显式编程，就能从数据和经验中自动获取规律与知识技能、实现自我完善。" },
  { name: "深度学习", chapter: "机器学习", definition: "使用多层（含多个隐藏层）神经网络模型从大量数据中自动学习特征与规律的机器学习方法，典型模型包括 CNN、RNN 和 Transformer。" },
  { name: "过拟合", chapter: "机器学习", definition: "模型在训练数据上表现很好、但在未见的新数据（测试集）上泛化能力很差的现象，通常因模型过于复杂、死记硬背了训练噪声导致。" },
  { name: "欠拟合", chapter: "机器学习", definition: "模型过于简单或训练不充分，连训练数据的基本规律都没有拟合好的现象，在训练集和测试集上表现都差。" },
  { name: "特征", chapter: "机器学习", definition: "描述样本属性并被量化为数值供模型学习的输入变量，例如房屋面积、鸢尾花花瓣长宽等。" },
  { name: "GPU", chapter: "机器学习", definition: "图形处理器，拥有大量并行计算核心，擅长同时执行大规模矩阵和向量运算，因此成为深度学习训练和推理的核心硬件。" },
  { name: "卷积神经网络", aliases: ["CNN"], chapter: "机器学习", definition: "一种擅长提取图像局部空间特征的深层神经网络，通过卷积核滑动提取局部特征并逐层抽象，广泛应用于图像识别与计算机视觉。" },
  { name: "循环神经网络", aliases: ["RNN"], chapter: "机器学习", definition: "一类带有循环反馈连接、按时间步顺序处理序列数据的神经网络，适合语音与文本序列，但长距离依赖与并行训练效率不如 Transformer。" },
  { name: "支持向量机", aliases: ["SVM"], chapter: "机器学习", definition: "一种基于统计学习理论的监督学习算法，通过寻找最优分类超平面使类间间隔最大化来完成分类，属于传统机器学习而非深度学习。" },
  { name: "模式识别", chapter: "人工智能", definition: "人工智能的重要分支，研究如何让计算机识别和分类外界信号模式，典型应用包括指纹识别、人脸识别、语音识别和光学字符识别（OCR）。" },
  { name: "语音识别", chapter: "人工智能", definition: "把人的语音信号自动识别转换为文字、数字或指令的人工智能技术，广泛应用于智能客服、语音输入和语音助手。" },
  { name: "语音合成", aliases: ["文字转语音"], chapter: "人工智能", definition: "把文字文本转换成自然流畅的人声语音播放出来的技术，如天气预报语音播报、手机朗读功能（与“语音识别”方向相反）。" },
  { name: "光学字符识别", aliases: ["OCR"], chapter: "人工智能", definition: "把图片、扫描件或照片中的文字识别提取为可编辑文本字符的技术，属于模式识别的典型应用，如拍题搜答案。" },
  { name: "专家系统", chapter: "人工智能", definition: "模拟人类领域专家解决复杂问题的智能计算机程序系统，内部存有大量专家知识与推理规则，可根据输入问题给出诊断建议。" },
  { name: "弱人工智能", chapter: "人工智能", definition: "又称狭义人工智能，指只能在特定领域或特定任务中表现出智能行为的系统（如人脸识别、语音助手），不具备跨领域的通用人类智能。" },
  { name: "符号主义", chapter: "人工智能", definition: "人工智能三大流派之一，认为智能源于符号知识的表示与逻辑推理，主要实现方法是基于规则的知识表示和推理（如专家系统）。" },
  { name: "连接主义", chapter: "人工智能", definition: "人工智能三大流派之一，受生物神经元网络启发，主张通过神经元连接结构从数据中学习，典型代表是神经网络与深度学习。" },
  { name: "行为主义", chapter: "人工智能", definition: "人工智能三大流派之一（强调感知—行动），认为智能体通过与环境交互并根据反馈调整行为来展现智能。" },
  { name: "图灵测试", aliases: ["图灵测验"], chapter: "人工智能", definition: "图灵于 1950 年提出的判断机器是否表现出人类智能的经典测试（模仿游戏）：若提问者无法可靠区分对话对象是机器还是人，则认为机器通过了智能测试。" },
  { name: "大语言模型", aliases: ["LLM", "大模型"], chapter: "大语言模型", definition: "基于深度学习（主要是 Transformer 架构）、用海量未标注文本数据预训练、参数量通常达数亿至千亿级的大模型，能理解和生成自然语言并执行翻译、问答、摘要、编程辅助等任务。" },
  { name: "Transformer", aliases: ["变换器"], chapter: "大语言模型", definition: "当前主流大语言模型的核心神经网络架构，以自注意力机制为核心并配合位置编码处理词序，能高效并行处理长文本序列和长距离依赖。" },
  { name: "自注意力机制", chapter: "大语言模型", definition: "Transformer 的核心机制，允许模型在处理序列中每个词时同时计算并关注序列中所有其他位置的重要程度，从而捕捉上下文语义关联。" },
  { name: "位置编码", chapter: "大语言模型", definition: "Transformer 中向词嵌入向量注入位置信息的技术，弥补自注意力机制本身无法感知词语先后顺序的不足，是 Transformer 的关键技术之一。" },
  { name: "微调", chapter: "大语言模型", definition: "在已预训练的大模型基础上，用特定领域或特定任务的数据继续训练并调整部分参数，使模型快速适应专业任务的方法。" },
  { name: "具身智能", chapter: "具身智能", definition: "强调智能体具有物理载体（身体），通过与真实物理环境的感知、行动和交互闭环产生智能的理论与技术，典型代表包括服务机器人、工业机器人和自动驾驶汽车。" },
  { name: "图灵机", chapter: "计算与思维变革", definition: "图灵提出的抽象计算模型，按本课程测验口径由一条无限长的纸带、一个读写头、一套控制规则表和一个状态寄存器四部分组成（部分教材把控制规则表归为控制器），可模拟任何可计算过程。" },
  { name: "机内码", chapter: "信息数字化", definition: "汉字在计算机内部进行传输、处理和存储时统一使用的编码，由汉字国标码加上 8080H 得到，通过最高位为 1 与西文字符 ASCII 码区分。" },
  { name: "区位码", chapter: "信息数字化", definition: "以两位十进制区号加两位十进制位号表示汉字位置的编码（如 1706 表示第 17 区第 06 位）。换算方法：区号、位号分别转十六进制，再加 2020H 得国标码，再加 8080H 得机内码。" },
  { name: "计算思维", chapter: "计算与思维变革", definition: "运用计算机科学的基础概念和方法（如抽象、分解、模式识别、算法设计）求解问题、设计系统以及理解人类行为的思维方式，不等于编程。" },
  { name: "存储程序", chapter: "计算系统", definition: "冯·诺依曼结构的核心思想：把程序和数据以二进制形式存放在同一存储器中，计算机自动按地址逐条取出指令并执行。" },
  { name: "冯·诺依曼结构", chapter: "计算系统", definition: "计算机由运算器、控制器、存储器、输入设备和输出设备五部分组成，核心思想是“存储程序”和“程序控制”。" },
  { name: "编译程序", chapter: "计算系统", definition: "把高级语言源程序整体翻译成目标程序（通常为机器语言）后再执行的翻译程序；与逐句翻译并立即执行的解释程序相区别。" },
  { name: "操作系统", chapter: "计算系统", definition: "管理计算机硬件和软件资源、为用户提供操作界面和运行环境的基础系统软件，常见的有 Windows、Linux、Android 等。" },
  { name: "像素", chapter: "信息数字化", definition: "数字图像中最小的组成单位；图像由像素矩阵组成，每个像素的颜色常用 RGB 三个分量表示。" },
  { name: "补码", chapter: "信息数字化", definition: "有符号整数的一种机器编码：正数的补码与原码相同，负数由反码加 1 得到；可以把减法转化为加法，并统一零的表示。" },
  { name: "寻址空间", chapter: "计算系统", definition: "CPU 通过地址能够直接访问的存储单元范围；n 位地址总线最多可寻址 2ⁿ 个地址，按字节编址时可寻址 2ⁿ 字节。" },
  { name: "采样频率", chapter: "信息数字化", definition: "每秒对连续声音信号采样的次数，单位为 Hz；采样频率越高，声音的时间分辨率越高，数据量也越大。" }
].map(function (t, i) {
  return {
    id: "cs-term-" + String(i + 1).padStart(3, "0"),
    name: t.name,
    aliases: t.aliases || [],
    definition: t.definition,
    category: "formal",
    source: "依据课程原题考点整理",
    chapter: t.chapter,
    note: ""
  };
});

const notes = [
  { id: "cs-note-1", kind: "textbook", chapter: "数据与大数据", title: "数据、信息、大数据 4V 与三次信息化浪潮", body: "1. 数据是信息的载体和表现形式（符号、文字、数字、语音、图像、视频等）。数据库是长期存储在计算机内、有组织、可共享的数据集合。\n2. 大数据 4V 特征：数据量大（Volume）、数据多样性/种类多（Variety，含结构化、半结构化、非结构化数据）、处理速度快（Velocity）、价值密度低（Value）。“价值密度高”不是大数据特征。\n3. 三次信息化浪潮：第一次个人计算机普及，第二次互联网广泛应用，第三次物联网、云计算和大数据技术兴起。云计算提供存储与算力底座，大数据提供价值挖掘，物联网提供数据来源，三者相辅相成。" },
  { id: "cs-note-2", kind: "memory", chapter: "数据与大数据", title: "数据预处理四兄弟与大数据三大思维", body: "数据预处理四兄弟：清洗（去错纠错）｜集成（多源合并）｜转换（格式规范化/标准化）｜脱敏（隐私打码如手机号打星）。最先进行的环节是数据采集与预处理；技术核心环节是数据分析；结果直观呈现靠数据可视化。\n大数据三大思维：总体思维（样本→总体）、容错思维（精确→容错）、相关思维（因果→相关）——注意不选“因果思维”。\n信息茧房：困在同质化信息里导致偏见、价值观偏颇、社会隔离（不含直接隐私泄露）；破解靠开放心态、批判性验证、多元阅读、跨背景交流。" },
  { id: "cs-note-3", kind: "textbook", chapter: "机器学习", title: "监督 / 无监督 / 强化学习与分类 / 回归 / 聚类", body: "监督学习（要标签）：分类预测离散类别（垃圾邮件、情感分析、是否患病），回归预测连续数值（房价、销量、费用、康复天数）。\n无监督学习（不要标签）：主要用于聚类（按相似性自动分组，如顾客分群、药物效果分组）。\n强化学习：通过与环境交互试错、按奖励和惩罚学习，是与监督/无监督并列的独立第三类（不属于无监督！）。\n深度学习 = 多层神经网络；三大组成层为输入层、隐藏层、输出层。NN/CNN/RNN 属于深度学习，SVM 属于统计学习。GPU 因海量并行核心适合深度学习。" },
  { id: "cs-note-4", kind: "memory", chapter: "机器学习", title: "样本、特征、过拟合与 Transformer", body: "样本通常由特征（量化数值属性）+ 标签组成。训练集表现好但新数据泛化差 = 过拟合；模型太简单训练集都学不好 = 欠拟合。训练集/测试集划分是常规流程不是“挑战缺陷”。\n生成式 AI（ChatGPT、文心一言、智谱清言等）主流采用 Transformer（变换器）模型，靠自注意力机制处理长距离依赖，不再主要依赖传统 RNN/LSTM/GRU。大模型需海量未标注文本数据预训练（数据质量与规模影响泛化）。" },
  { id: "cs-note-5", kind: "textbook", chapter: "人工智能", title: "AI 三大学派、发展阶段与核心应用辨析", body: "AI 概念 20 世纪 50 年代提出（1956 达特茅斯会议）；三大学派：符号主义（规则表示与推理，如专家系统）｜连接主义（神经网络、深度学习）｜行为主义（智能体与环境交互反馈）——没有“结构主义”。1950 年图灵提出图灵测试。\nAI 目的是模拟、延伸、扩展人的智能（不是“超越”或“完全代替”）；弱人工智能只擅长特定任务。\n应用辨析：文字变语音=语音合成；语音变文字=语音识别；指纹/人脸/手写=模式识别；扫码解码本身不是 AI；感应门自动开=感测技术；电脑故障问答诊断=专家系统；2024 诺贝尔物理学奖得主为霍普菲尔德与辛顿。" },
  { id: "cs-note-6", kind: "memory", chapter: "大语言模型", title: "大语言模型：训练、架构、局限与伦理", body: "LLM 基于 Transformer 与深度学习，主要用海量未标注文本预训练（自监督），参数达数亿甚至更多。擅长翻译、问答、情感分析、文本分类、生成对话与辅助编程写作；纯文本 LLM 不擅长原生图像识别（图像识别是多模态/视觉模型强项），不能“完全理解并解释”一切，也会犯错产生幻觉。\n适应专业领域靠微调；减少偏见靠精选平衡训练数据；主要局限含常识推理不足、部署维护成本高；多语言挑战在文化背景与语言习惯差异。\n伦理题口径：虚假信息、隐私泄露、歧视性言论属于典型伦理问题；“能耗/能源消耗过大”在该课程口径里不算模型内容层伦理问题（故“不包括”选能耗）。治理措施选数据清理、伦理审查、提高透明度。" },
  { id: "cs-note-7", kind: "textbook", chapter: "具身智能", title: "具身智能闭环：感知 → 建模 → 决策规划 → 执行反馈", body: "核心定义：具有物理实体（身体），通过与物理环境交互产生智能（区别于纯服务器算法和聊天模型）。\n四环节分工：感知技术（摄像头/视觉、激光雷达、触觉/听觉传感器——不含路径规划、逻辑推理）→ 环境建模（形成世界内部表示，理解环境，支持长期决策，但不能完全消除不确定性）→ 决策与规划（路径选择、动作顺序、目标策略——判断下一步做什么）→ 动作执行与反馈控制（实时性高、修正误差、把决策变成稳定可控动作）。\n形态与场景：工业/服务机器人、自动驾驶车辆（线上虚拟客服不是！）。挑战：感知误差、环境复杂不可控、泛化不足、系统安全（不含文本语法、数据格式）。伦理核心：行为安全、事故与责任归属。" },
  { id: "cs-note-8", kind: "textbook", chapter: "WPS 办公", title: "WPS 文字 / 演示 / 表格与智能办公高频考点", body: "WPS 文字：每页重复内容用页眉页脚；未满一页强制换页用插入分页符（Enter 只是换行）；Delete 删光标右侧字（Backspace 删左侧）；斜体/加粗在【开始】；撤销（Ctrl+Z）回退误操作；查找替换可改内容、字体格式和段落格式；文档标签可拖拽调顺序、可拖成独立窗口。\nWPS 演示：加文本框在【插入】；LOGO 统一加在【幻灯片母版】；换页效果（如线条）在【切换】，页内对象效果在【动画】；模板/大小/方向都可改；普通视图由幻灯片栏、大纲栏、备注栏组成；调顺序可拖缩略图/大纲移动/剪切粘贴。\nWPS 表格与智能办公：快速填充用右下角填充柄；A1:C3 共 9 格；选不相邻区域按 Ctrl；饼图看比例；降序选【数据-降序】；多人协作与权限在【分享设置-权限设置】；历史版本在【文件-历史记录-历史版本】；表单必填/多选数量在该题的【问题编辑】里设置，问题排序直接拖动。" },
  { id: "cs-note-9", kind: "textbook", chapter: "计算与思维变革", title: "图灵机四部分与计算机发展史高频人物/机型", body: "图灵机四部分（按本课程平台口径）：无限长纸带 + 读写头 + 一套控制规则表 + 状态寄存器（选项有“控制规则表”就选它，别被教材别名“控制器”干扰）。\n四代计算机：电子管（一代）→晶体管（二代）→中小规模集成电路（三代）→大/超大规模集成电路（四代）；微型计算机诞生于第四代（1971 年 Intel 4004 微处理器）。\n机型辨析：第一台通用电子数字计算机 ENIAC（1946，宾夕法尼亚大学）；“存储程序”概念相关 EDVAC；“神威·太湖之光”属于高性能计算机（超级计算机）；“功勋计算机”是 109 丙（注意 109 乙是首台自研大型晶体管通用机，别混淆）。" },
  { id: "cs-note-10", kind: "memory", chapter: "信息数字化", title: "进制转换口诀与汉字三种码速算", body: "进制转换：二↔十六“4 位一组”（整数向高位左侧补 0、小数向末位右侧补 0，方向千万别反）；二↔八“3 位一组/一位拆三位”；十六→十“按权展开相加”（16²、16¹、16⁰）；十→二“凑 2 的幂（64+8+4+2+1）或除 2 取余倒排”。\n声音质量：采样频率越高 + 量化位数越高 → 保真度/质量越高。\n汉字编码链：区位码（区、位各自十转十六）→【+2020H】国标码 →【+8080H】机内码。分工：输入码管输入，机内码管内部传输处理存储，国标码管交换标准，字形码管显示打印。\n超星填空避坑：横线后若已印有 H 或 B，空里只填数值本身（如 36B.F4、3126、B1A6），绝不多加括号和单位字母；严格按说明不加多余前导 0 或尾随 0，字母用大写。" },
  { id: "cs-note-11", kind: "textbook", chapter: "计算系统", title: "冯·诺依曼结构、编译与解释、寻址空间", body: "冯·诺依曼结构五部分：运算器、控制器、存储器、输入设备、输出设备；核心思想是“存储程序、程序控制”。CPU 由运算器和控制器组成；内存（主存）与外存的区别：内存速度快、容量小、断电丢失，外存速度慢、容量大、断电不丢失。\n语言翻译：编译程序把高级语言整个源程序翻译成目标代码后再执行，执行时不再需要源程序或编译器；解释程序逐句翻译并立即执行，不生成独立的目标程序。\n寻址：按字节编址时，n 位地址总线的寻址空间为 2ⁿ 字节。32 位可寻址 2³² 字节 = 4 GB；16 位可寻址 2¹⁶ 字节 = 64 KB。注意区分地址总线位数与数据总线位数，数据总线决定一次读写的数据宽度。" }
].map(function (n) { return Object.assign({ source: "课程原题考点速记", custom: false }, n); });

const sources = SOURCES_META.map(function (s, i) {
  const o = { id: "cs-src-" + (i + 1), title: s.title };
  if (s.url) o.url = s.url;
  return o;
});

const configPath = path.join(ROOT, "subjects/cs/config.js");
let dataVersion = "1.0.0";
if (fs.existsSync(configPath)) {
  const prev = fs.readFileSync(configPath, "utf8").match(/dataVersion:\s*"([^"]+)"/);
  if (prev) {
    const parts = prev[1].split(".").map(Number);
    parts[2] = (parts[2] || 0) + 1;
    dataVersion = parts.join(".");
  }
}
const meta = {
  title: "计算机",
  brand: "计算机刷题",
  school: "",
  grade: "",
  major: "",
  profileText: "沛沛专属",
  course: "《计算与人工智能通识》1—9 章复习（计算与思维变革、信息数字化、计算系统、数据与大数据、人工智能、机器学习、大语言模型、具身智能、智慧办公）",
  scope: "教材 1—9 章：单选、多选、判断、填空（含计算）全覆盖",
  textbook: "《计算与人工智能通识》李晓昀、万亚平主编，高等教育出版社；并结合学习通作业原题",
  target: 60,
  examDate: CS_EXAM_DATE,
  dailyQuestions: 20,
  dailyMinutes: 30,
  version: dataVersion,
  dataStatus: "ready",
  dataStatusText: "已按教材 1—9 章补全，并按最新考试题型标注；重点考点加练已加入",
  note: "按老师 12 月 23 日发布的考试范围整理：教材 1—9 章全覆盖，新增 136 道教材补充题（76+60），含易考易错标注、重点考点加练和一张 100 分期末仿真卷。"
};

const data = {
  meta: meta,
  items: sortedItems,
  terms: terms,
  notes: notes,
  timeline: [],
  comparisons: [],
  cards: [],
  sources: sources,
  mocks: mocks,
  mock: mocks[0]
};

fs.mkdirSync(path.join(ROOT, "subjects/cs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "subjects/cs/data.js"), "window.__DATA__ = " + JSON.stringify(data) + ";\n", "utf8");

const stats = {
  items: sortedItems.length,
  source: sortedItems.length,
  terms: terms.length,
  notes: notes.length,
  chapters: MODULE_ORDER.filter(function (m) { return sortedItems.some(function (q) { return q.chapter === m; }); }).length,
  mocks: mocks.length
};
const configJs = `/* 计算机 · 科目配置（由 tools/build-cs-data.js 同步 stats/hubTotal/dataVersion） */
(function () {
  "use strict";
  const list = window.STUDY_SUBJECT_CONFIGS = window.STUDY_SUBJECT_CONFIGS || {};
  list.cs = {
    id: "cs",
    order: 3,
    name: "计算机",
    shortName: "计算机",
    icon: "计",
    brand: "计算机刷题",
    profileText: "沛沛专属",
    accent: "#1d5fd6",
    target: 60,
    examDate: "${CS_EXAM_DATE}",
    dataUrl: "subjects/cs/data.js",
    legacyKey: "",
    reportUrl: "",
    dataVersion: "${dataVersion}",
    hubTotal: ${stats.source},
    stats: ${JSON.stringify(stats)},
    labels: {
      chapterTitle: "按教材章节刷题",
      chapterShort: "章节",
      notes: "教材过关",
      memory: "速记"
    },
    features: {
      read: true,
      termGuess: true,
      mock: true,
      pomodoro: true,
      allBank: false,
      timeline: false,
      compare: false,
      cards: false,
      examFocus: true
    }
  };
})();
`;
fs.writeFileSync(configPath, configJs, "utf8");

const byCh = {};
sortedItems.forEach(function (q) { byCh[q.chapter] = (byCh[q.chapter] || 0) + 1; });
console.log("CS DATA BUILT:", sortedItems.length, "唯一原题", "terms=" + terms.length, "notes=" + notes.length, "mocks=" + mocks.length);
console.log("模块分布:", JSON.stringify(byCh));
console.log("dataVersion:", dataVersion);
if (mergeNotes.length) {
  console.log("原作答与核定正确答案差异记录:");
  mergeNotes.forEach(function (s) { console.log(" -", s); });
}
