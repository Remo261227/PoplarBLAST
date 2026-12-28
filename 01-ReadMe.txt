PoplarBLAST 1.4.0　｜　杨树 BLAST（毛果杨 / 毛白杨）　｜　Windows 10 / 11 x64

本版主题：参考 xyh1.9.4 的功能思路（仅参考思路，未照搬代码；感谢 xyh 的贡献），在 1.3.1 基础上扩展毛果杨与拟南芥数据库，新增登录号批量查询、同源分析、引物设计/载体克隆/引物校验、DEG 热图、首次启动用途与限制说明，并调整 CDS 判定顺序。

如何开始
1. 用 Windows 的「全部解压缩」把整个压缩包解压到本机磁盘，例如 D:\PoplarBLAST。请保留所有子文件夹。压缩包和解压文件合计建议预留 5 GB 空间。
2. 打开含本说明的文件夹，双击绿色叶子图标的 PoplarBLAST.exe。运行时无需安装 Python、Node.js、CrossOver 或另行下载基因组。
3. 首次打开会自动弹出「欢迎使用 PoplarBLAST 杨树 BLAST v1.4 —— 软件用途与使用限制」说明，阅读后点击「我已了解，开始使用」，已读标记会写入 %LOCALAPPDATA%\PoplarBLAST\settings.json（introSeen=true），之后启动不再自动弹出；需要重看时随时点右上角「关于」→ 用途与限制说明。
4. 第一次建议点右上角「自检」。自检将验证数据库、毛果杨基因检索、结构域、CDS 自动翻译与双结果、Cas9 靶点设计、登录号简写/别名/注释/DEG、载体与引物设计、热图、同源分析及临时建库等，不改变输入和已有结果。
5. 默认目标数据库为「毛果杨 v4.1 · 基因组」。选择「核酸」或「蛋白质」，粘贴序列或按 Ctrl+O 导入文本；用 Ctrl+Enter 开始比对。F1 打开使用说明。
6. 在查询框只输入一个毛果杨登录号（如 Potri.001G473200、Potri.001G473200.1、Potri.T001500，也支持 001g473200、001g473200.1、001g4732002、POPTR_001G473200v4 等简写/别名），输入时会弹出候选下拉；点击「检索基因」或候选项打开本地基因详情页，不运行 BLAST。只支持毛果杨 Potri. 基因或转录本及其简写/别名；其他基因组登录号不做本地检索。
7. 右上角新增四个工具入口：「登录号查询」可一次批量查询最多 60 个登录号/简写/别名并查看注释、DEG 概览与加入热图；「同源分析」对 741 蛋白库与拟南芥 TAIR10 蛋白库做 BLASTP；「引物设计」包含引物设计、载体与克隆、引物校验三个页签；「热图」绘制本地 DEG 矩阵或自定义矩阵并导出 PNG/TSV。
8. 点击命中行查看逐位比对、基因 ID 和区间，按需要提取 FASTA。导出 TSV 可用 Excel 打开，导出范围包含当前页签的当前筛选全部页。程序退出前请保存需要的结果。
1.4.0 新增与改动（作者：rxy）
• 致谢：感谢 xyh 的贡献——本版界面按钮布局与若干功能（登录号查询、同源分析、引物设计、TBtools 式热图、载体模块）参考了 xyh1.9.4 的思路，仅参考思路与交互设计，未照搬其代码；lookup 通道按本项目自有代码扩展实现。
• 数据库扩展（沿用本项目 ptr 路径与旧库结构，旧 5 个内置库保留）：genes.sqlite 新增 ptr_gene（34,699）、ptr_tx（52,400）、ptr_alias（261,297）、ptr_func（34,232）、ptr_deg（221,173）、ptr_dataset（11）、ptr_contig（46）表；内置毛果杨 v4.1 CDS / 蛋白质 / mRNA 库（ptr_cds、ptr_pep、ptr_rna，各 52,400 条）、拟南芥 TAIR10 蛋白库（ath_pep，48,321 条）、arabidopsis.sqlite（TAIR10 注释）、promoters.sqlite（741 启动子 2000 bp）、vectors.json（50 个载体、40 种限制酶）；引物设计采用随包 primer3_core 2.6.1 / oligotm 离线计算。
• 登录号查询：右上角「登录号查询」一次查询最多 60 个毛果杨登录号、简写（001g473200 / 001g473200.1 / 001g4732002）、POPTR_ 旧登录号、转录本/蛋白别名；逐条显示位置、生物类型、产物、家族/Pfam/InterPro/GO、别名、DEG 数据集概览；支持打开详情与加入热图。首页查询框输入简写/别名自动弹出候选下拉，可点击或点击「检索基因」直接打开本地详情页。
• 同源分析：右上角「同源分析」输入登录号/简写/基因名，本地 BLASTP 同时检索 741 蛋白库与拟南芥 TAIR10 蛋白库，输出前 N（默认 10，可选 5/10/20）同源基因表（一致率、查询覆盖、E 值、得分、坐标），附拟南芥 AGI/符号/名称/摘要、GO/结构域与 DEG 概览；741 同源行可一键「载入 741 CDS」「载入启动子」到引物设计。
• 引物设计（按 rxy-primer-design 与 primer-design 汇总目录全部技能规则）：支持常规 PCR、qPCR、自定义预设（常规 PCR 产物 100–1000 bp，qPCR 70–150 bp；引物长度 18–25 nt 最优 20；Tm 58–62 ℃ 且两条差 ≤2 ℃；GC 40–60%；默认盐 50 mM / 1.5 mM / 0.6 mM / 50 nM），输出引物序列、长度、Tm、GC、产物大小、坐标（1-based）、惩罚值、Tm 差、退火温度建议（较低 Tm 下 3–5 ℃，可梯度 PCR）、发夹/自互补/末端稳定性/交叉二聚体等热力学 TH；按项目规则生成命名建议（同用途重复标 2、3，备选 2a、2b；首次不标；仅建议、不写用户 Excel；做第 3 套前先确认前面扩增情况）；模板来源支持 741 CDS、741 启动子、毛果杨 CDS/mRNA（带“毛果杨模板禁用”警告）与自定义粘贴。
• 引物特异性：pair-aware 本地 in-silico PCR（blastn-short 单引物发现 + 配对产物筛查，默认 ≤3 错配、3′ 端 3 nt 窗口 ≤1 错配，可选 741 / GM15 / 毛果杨基因组 / ptr_cds / ptr_rna / cds 参考），输出产物坐标、长度、F/R 错配与方向；明确标注结果为本地预测，不能替代湿实验验证。
• 载体与克隆（内置载体部分）：「引物设计」→「载体与克隆」页签内置 50 个载体、40 种限制酶；选择载体并粘贴插入片段或设计模板后，自动扫描载体/插入片段酶切位点（环状载体跨原点 wrap 标记），给出候选酶（载体唯一切点且不切插入片段）与配对建议（间距 ≤3000 bp），并可对已设计引物对生成带保护碱基的接头尾巴与全长引物建议（带尾引物须用全长重查二聚体/发夹）。
• 引物校验：独立「引物校验」页签输入 F/R（支持带 5′ 尾巴的全长引物），返回长度、Tm、GC、发夹、自互补（任意/末端）、3′ 端稳定性及交叉二聚体等热力学指标，并给出阈值提示。
• DEG 热图：「热图」按钮仿 TBtools 式矩阵可视化：本地 DEG 模式支持登录号/简写/别名，读取 11 个数据集（全部或单选，最多 60 列）绘制 log2FC 热图，并可选该数据集 Top 50；自定义矩阵模式支持粘贴表头+行名矩阵；支持原始值 / 按行 z-score / 按列 z-score、蓝白红/绿黑红/白橙红色板、行/列聚类、显示数值；可导出 PNG、矩阵 TSV 或复制矩阵；缺失值保留为空并注明。
• 首次启动说明（任务 6）：首次打开自动弹出软件用途与使用限制对话框，点击「我已了解，开始使用」写入 %LOCALAPPDATA%\PoplarBLAST\settings.json 的 introSeen（合并写入，不覆盖其他设置）；后续启动不再自动弹；「关于」保留查看入口。自检/测试使用独立临时 settings 路径（POPLARBLAST_SETTINGS_PATH），不污染用户真实标记。
• CDS 判定顺序调整：不新增“该序列没有终止密码子”弹窗；保留现有提示。先判断是否没有 ATG 或没有终止密码子（含长度非 3 的倍数）→ 弹出“没有ATG或终止密码子”；该判断优先于内部终止密码子；只有通过前项检查后，若序列内部含终止密码子才弹“该基因内部含有终止密码子，燕子博士曾被坑过”。自检与界面均已按“同时缺终止密码子且内部含终止密码子”用例验证。
• 界面与工程：右上角新增「登录号查询」「同源分析」「引物设计」「热图」与「关于」入口（关于内保留用途与限制说明重看）；版本号 1.4.0；自检新增登录号简写/别名/功能注释/DEG、模板来源、载体方案、primer3 设计与热力学、引物特异性、同源分析等回归用例；全部设置/数据库/引擎本地离线，不联网。
1.3.1 修复与改动
• Cas9 模板锁：毛果杨详情页提供“复制 CDS（FASTA）”和“复制纯 CDS”。带 >Potri. 标题的输入会直接锁定；复制纯 CDS 或手动粘贴裸 CDS 时，程序按本地 transcript.cds 精确比对识别毛果杨来源，并在打开 Cas9 窗口与后端开始设计前双重校验拒绝，不能绕过锁定设计毛白杨 Cas9 靶点。
• Cas9 脱靶统计：脱靶汇总仅统计 NGG PAM（A/C/G/T + GG）位点，非 NGG PAM（如 AAG、AGA）不再计入 on-target、≤3 错配、CFD 与位点脱靶率；结果页、使用说明和导出说明补充统计口径及“脱靶指标不参与选靶淘汰”。
• 结构域 isoform：结果行点击“结构域”时优先用查询蛋白 SHA-256 精确匹配毛果杨蛋白 isoform，显示对应结构域；未找到完全一致蛋白时才回退到基因默认转录本，并明确提示可能不对应本次命中的具体 isoform。非毛果杨库未匹配到完全一致蛋白时，明确说明当前库没有内置结构域注释。
• CDS 提示与不完整 CDS：DNA 输入含 X、数字等无效字符时也弹出“你看看这是cds吗？”并保留行内详细错误；从毛果杨详情页自动填入不完整转录本时，FASTA 标题标注“不完整CDS”，点击比对仅运行 BLASTN，不自动翻译 TBLASTN。
• 版本与数据库：版本号更新为 1.3.1；同步最终版 genes.sqlite（含全量毛果杨结构域注释）。

1.3.0 新增与改动
• 毛果杨置顶与分组：数据库下拉框把毛果杨单独成组并置顶、默认选中；毛白杨 741 与 GM15 基因组一组，毛白杨 741 的 CDS/蛋白库一组，自建库一组。标题与说明同步改为杨树 BLAST（毛果杨 / 毛白杨）。
• Potri. 本地基因详情：在查询框输入合法 Potri. 登录号并点「检索基因」打开详情页；默认优先选择完整且最长的 CDS（无完整 CDS 的 partial 基因显示最长 CDS 并标注不完整）；可切换转录本、查看/复制 CDS 与蛋白、查看结构域；点「BLAST（自动输入 CDS）」回到毛果杨核酸模式并自动填入所选转录本 CDS，弹出气泡“已自动输入cds”。
• 完整 CDS 自动翻译与双结果：核酸模式查询核酸库时，完整 CDS（仅 A/T/C/G、ATG 起始、TAA/TAG/TGA 结尾、长度为 3 的倍数、无内部终止密码子）自动翻译为氨基酸，并同时运行 BLASTN 与 TBLASTN；结果页可切换「BLASTN 核酸比对 / TBLASTN 氨基酸比对」，TBLASTN 页可展开查看翻译的氨基酸序列。非完整 CDS 不自动翻译，BLASTN 仍可运行；点比对时提示：含 ATCG 以外字符→“你看看这是cds吗？”；含内部终止密码子→“该基因内部含有终止密码子，请检查序列”；没有 ATG 或终止密码子→“没有ATG或终止密码子”；TBLASTN 页显示“输入序列不是cds，无氨基酸结果”。
• 结构域：搜索结果每行有「结构域」按钮，毛果杨基因详情页有「查看结构域」。结构域来自 NCBI 毛果杨 v4.1 蛋白 GenBank 记录的 CDD/Pfam Region 注释，随程序离线内置；毛果杨直接按基因/默认转录本查询，其他库命中只有在蛋白与已知毛果杨蛋白完全一致时才回退显示，自建库或未收录蛋白明确提示未找到。
• Cas9 靶点设计：比对结果页顶部「Cas9 靶点设计」打开设计窗。按内置 Cas9 选靶规则从完整 CDS 选择 2–4 个靶点（默认 3，19/20-bp 池、19-bp 优先），每个靶点给出综合评分（0–1，本地启发式）、CFD max/sum（越高脱靶风险越大）、位点脱靶率（≤3 错配）、所选毛白杨基因组（741 或 GM15）中预测可敲掉的同源基因数及基因列表，以及接头引物/通用引物/二轮引物表，可复制和导出 TSV。脱靶初筛不用毛果杨 v4.1；若模板来自毛果杨 Potri. 序列，按课题规则锁定并提示改用毛白杨 CDS。综合评分不等同于 CRISPR-P 在线综合分，仅供排序参考。

版本更新记录
v1.4.0（作者：rxy，2026-12-28）：扩展毛果杨数据库（ptr_cds / ptr_pep / ptr_rna）、拟南芥 TAIR10 蛋白库、741 启动子与载体库及 11 个 DEG 数据集；新增登录号查询、同源分析、引物设计（含热力学、特异性、载体克隆、校验）、TBtools 式热图、首次启动用途与限制说明；调整 CDS 判定顺序；自检与帮助同步更新。感谢 xyh 的贡献。
v1.3.1（作者：rxy，2026-12-28）：修复 Cas9 毛果杨模板锁绕过、非 NGG PAM 混入脱靶统计、结果行结构域 isoform 错配、非毛果杨库结构域空态提示、CDS 无效字符提示与不完整 CDS 标注；同步最终版 genes.sqlite。
v1.3.0（作者：rxy，2026-12-26）：毛果杨置顶为默认库；新增 Potri. 本地基因详情、结构域注释、完整 CDS 自动翻译（BLASTN + TBLASTN 双结果）、Cas9 靶点设计（评分、脱靶率、同源基因预测、引物表）。
v1.2.0（作者：rxy，2026-12-26）：新增毛果杨 v4.1 基因组内置库（GCA_000002775.4，19 条染色体 + 27 scaffold，34,699 个基因）；下拉、染色体图、自检同步更新。
v1.1.0（作者：豪豪子，2026-12-26）：由“豪豪子”开发的原创 Windows x64 首个公开版：毛白杨 741 / GM15 基因组、741 CDS / 蛋白质四个内置库，BLASTN/TBLASTN/BLASTX/BLASTP、命中详情、FASTA 提取、TSV 导出、自建库、自检。
内置库（毛果杨优先；含 v1.4 扩展库）
• 毛果杨 v4.1 基因组，Nisqually-1，GCA_000002775.4（默认）。19 条染色体及 27 条未锚定 scaffold，共 392,162,179 bp。基因注释来自 NCBI GCA_000002775.4 GFF：34,699 个基因、52,400 个转录本；新增 transcript 表保存剪接 CDS、蛋白、是否完整及默认转录本；毛果杨蛋白结构域注释离线内置。
• 毛白杨 741 基因组，GWHBJCQ00000000。57 条染色体及 16,287 条未锚定序列，共 1,506,792,052 bp。基因注释来自同包 GFF。
• 毛白杨 GM15 基因组，PTv2，GCA_018804465.1。38 条染色体及 2,367 条未锚定序列，共 739,803,048 bp。基因区间按同一组装 GTF 的转录本跨度合并。
• 毛白杨 741 CDS，101,227 条。
• 毛白杨 741 蛋白质，101,227 条。
• 毛果杨 v4.1 CDS / 蛋白质 / mRNA 库（v1.4 新增）：各 52,400 条，分别用于引物模板、同源/蛋白检索与 mRNA 检索参考。
• 拟南芥 TAIR10 蛋白质库（v1.4 新增）：48,321 条，用于本地同源分析；注释来自 arabidopsis.sqlite。
• 其他本地数据（v1.4 新增）：promoters.sqlite（741 启动子 2000 bp）、vectors.json（50 个载体 / 40 种限制酶）、ptr_deg 11 个转录组 DEG 数据集（221,173 行）、ptr_func 功能注释等。
同一基因组上的核酸查询使用 BLASTN（完整 CDS 同时自动加跑 TBLASTN），蛋白质查询使用 TBLASTN。选择蛋白库后，核酸查询使用 BLASTX，蛋白质查询使用 BLASTP。741、GM15 与毛果杨 v4.1 的基因 ID 和坐标请分开使用。毛果杨 v4.1 仅作同源比对参考，不能直接用于毛白杨引物设计或 Cas9 脱靶参考；毛白杨 Cas9 模板请用毛白杨 741/GM15 CDS。
默认目标是毛果杨 v4.1。默认「载入示例」核酸为 741 完整 CDS GWHTBJCQ000002（1308 bp，ATG…TAG）；也可手动输入 Potri.001G473200 体验本地基因详情页。坐标从 1 起算，包含两端。负链按命中方向提取为反向互补序列。每行是一个局部比对片段，重叠注释只说明位置关系。具体参数见应用内「使用说明」。

源码与 GitHub 仓库
源码仓库地址：https://github.com/Remo261227/PoplarBLAST
仓库默认分支为 main，只包含源码、工具脚本和说明（resources\app\**、tools\**、01-ReadMe.txt、README.md、docs\screenshots\**、.gitattributes、.gitignore）。
内置数据库 resources\db、BLAST+ 程序 resources\engine、安装包与压缩包体积较大，不纳入 Git 仓库，请从 Releases 页面下载完整发布包（如 PoplarBLAST-Windows-x64.zip）。

克隆与查看（Git 已加入 PATH 时）：
  git clone https://github.com/Remo261227/PoplarBLAST.git
  cd PoplarBLAST
  git status
  git log --oneline --decorate -8

修改源码：
  1) 先看状态和差异：git status；git diff
  2) 用编辑器修改 resources\app 下的源文件（ui\index.html、ui\app.js、ui\style.css、main.cjs、engine.cjs、cas9.cjs、diagnostic.cjs 等），或在 tools\ 下修改数据构建脚本。
  3) 本地自检通过后提交：
       git add -A
       git commit -m "v1.4: 说明本次改动"
       git log --oneline -3
  4) 推送并打版本标签（建议每个发布版）：
       git push
       git tag -a v1.4.0 -m "PoplarBLAST 1.4.0"
       git push origin v1.4.0
  回到旧版本或撤销未提交修改：
       git restore -- resources/app/ui/app.js   # 只撤销某个文件的未提交修改
       git switch --detach v1.3.0               # 临时查看旧版本（只读查看）
       git switch main                          # 回到主分支
     不要使用 git clean -fdx（会删除未跟踪的构建脚本/数据文件）；不要用 git reset --hard 覆盖未备份的改动。
  开新功能分支：git switch -c feature/xxx

仓库设置了 core.autocrlf=false，并有 .gitattributes（* -text），用于保持 Windows 文件字节与 CRLF/BOM 不变。
发布步骤：把 PoplarBLAST-src\resources\app 同步到临时解压目录的 PoplarBLAST\resources\app → 运行自检与界面验证 → 用系统 tar.exe 以 bsdtar -a -c -f 重新打包为 PoplarBLAST-Windows-x64.zip → 上传为 GitHub Release 附件，并在 README 中更新下载链接。每次发布前自行备份上一版 ZIP。

文件和迁移
内置数据在 resources\db（含 genes.sqlite、ptr/pt741/gm15/cds/pep、v1.4 新增 ptr_cds/ptr_pep/ptr_rna/ath_pep 库、arabidopsis.sqlite、promoters.sqlite、vectors.json），Windows 版 NCBI BLAST+ 2.17.0 及 primer3_core/oligotm 在 resources\engine，程序源码在 resources\app。不要单独移动 .exe。所有内置库均可离线查询，不依赖 Mac 或下载目录。
用「添加库」导入的数据库保存在 %LOCALAPPDATA%\PoplarBLAST\Databases，可在资源管理器地址栏中输入此路径查看。迁移自建库时需要另外备份这个文件夹并保留所用的原始 FASTA。
若比对程序提示数据库路径错误，请检查压缩包是否完整解压，并尝试简短的英文路径。若提示无法建库，请检查磁盘可用空间、FASTA 的序列 ID 是否唯一，以及参考序列类型是否正确。
本程序的自检、建库、基因检索、结构域、CDS 翻译与比对都在本机进行，已关闭 BLAST 使用情况报告。仅在主动点击微软运行库下载页按钮时打开外部浏览器。

系统运行库
多数 PC 已有 Microsoft Visual C++ v14 x64 运行库。程序不会自动安装系统组件。只有在提示缺少该运行库、MSVCP140.dll、VCRUNTIME140.dll 或找不到相关入口点时，才需要处理这一项。
若发布包内附带 Support 文件夹，其中保存了从微软官网下载的原版 VC_redist.x64.exe，可供离线安装。可在文件属性中核对 Microsoft Corporation 的数字签名。按微软安装程序的提示完成后，重新启动 PoplarBLAST。若电脑由单位管理，请联系管理员。
微软官方说明与下载 https://learn.microsoft.com/zh-cn/cpp/windows/latest-supported-vc-redist?view=msvc-170
本地制作的 PoplarBLAST.exe 没有商业代码签名。若遇到安全策略限制，请先核对文件来源，按单位的安全管理流程处理。

组件说明
NCBI BLAST+ 2.17.0　https://ftp.ncbi.nlm.nih.gov/blast/executables/blast+/2.17.0/
Electron 45.8.2　https://github.com/electron/electron/releases/tag/v45.8.2
毛果杨 v4.1 注释：NCBI GCA_000002775.4 GFF + GenBank 蛋白记录（CDD/Pfam Region 注释，用于离线结构域）。
Cas9 规则：内置 Cas9 选靶规则 v2.0（Doench 2016 CFD 表，本地启发式评分）。
引物设计：primer3_core 2.6.1（libprimer3）/ oligotm 离线组件（PRIMER3_LICENSE）；规则按 rxy-primer-design 与 primer-design 汇总技能。
其他数据：毛果杨 v4.1 CDS/蛋白/mRNA（NCBI GCA_000002775.4）；拟南芥 TAIR10 蛋白与注释；741 启动子与转录组 DEG 数据；内置载体/限制酶注释（vectors.json）。
致谢：感谢 xyh 的贡献（v1.9.4 功能思路参考）。
Electron 许可见 LICENSE、LICENSES.chromium.html，BLAST 许可见 resources\engine\LICENSE。
本软件面向 Windows 10 / 11 x64 使用。所集成的 Electron、NCBI BLAST+ 及基因组/注释数据分别遵循各自的许可协议，再分发前请核对各自的授权条件。

关于我们
西南科技大学生命科学与农林学院位于四川省绵阳市，开展生命科学、农林科学相关的人才培养与科学研究。本软件由学院师生在科研工作中开发与维护，面向杨树分子生物学研究提供本地离线的序列比对、登录号查询、同源分析、引物设计与热图可视化工具。
课题组正在招收博士研究生，曾发表多篇 PNAS、Plant Cell、New Phytologist 等期刊论文。详情见谭文荣教授个人主页：https://gmis.swust.edu.cn/TutorIntroduction/TutorInfo.aspx?zjbh=1020190025
联系人：谭文荣 教授
邮箱：wenrongtan@swust.edu.cn
