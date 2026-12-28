PoplarBLAST 1.3.1　｜　杨树 BLAST（毛果杨 / 毛白杨）　｜　Windows 10 / 11 x64

本版主题：在 1.3.0 基础上修复已登记的功能问题（Cas9 毛果杨模板锁绕过、非 NGG PAM 混入脱靶统计、结果行结构域 isoform 错配、CDS 无效字符提示与不完整 CDS 标注、非毛果杨库结构域空态说明），并同步最终版 genes.sqlite。

如何开始
1. 用 Windows 的「全部解压缩」把整个压缩包解压到本机磁盘，例如 D:\PoplarBLAST。请保留所有子文件夹。压缩包和解压文件合计建议预留 3 GB 空间。
2. 打开含本说明的文件夹，双击绿色叶子图标的 PoplarBLAST.exe。运行时无需安装 Python、Node.js、CrossOver 或另行下载基因组。
3. 第一次建议点右上角「自检」。自检将用内置示例验证数据库、毛果杨基因检索、结构域、CDS 自动翻译与双结果、Cas9 靶点设计、基因注释、负链提取、临时建库等，不改变输入和已有结果。
4. 默认目标数据库为「毛果杨 v4.1 · 基因组」。选择「核酸」或「蛋白质」，粘贴序列或按 Ctrl+O 导入文本；用 Ctrl+Enter 开始比对。F1 打开使用说明。
5. 在查询框只输入一个毛果杨登录号（如 Potri.001G473200、Potri.001G473200.1、Potri.T001500），点击「检索基因」直接打开本地基因详情页，不运行 BLAST。只支持 Potri. 开头的毛果杨基因名或转录本号；其他基因组登录号不做本地检索。
6. 点击命中行查看逐位比对、基因 ID 和区间，按需要提取 FASTA。导出 TSV 可用 Excel 打开，导出范围包含当前页签的当前筛选全部页。程序退出前请保存需要的结果。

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

五个内置库（毛果杨优先）
• 毛果杨 v4.1 基因组，Nisqually-1，GCA_000002775.4（默认）。19 条染色体及 27 条未锚定 scaffold，共 392,162,179 bp。基因注释来自 NCBI GCA_000002775.4 GFF：34,699 个基因、52,400 个转录本；新增 transcript 表保存剪接 CDS、蛋白、是否完整及默认转录本；毛果杨蛋白结构域注释离线内置。
• 毛白杨 741 基因组，GWHBJCQ00000000。57 条染色体及 16,287 条未锚定序列，共 1,506,792,052 bp。基因注释来自同包 GFF。
• 毛白杨 GM15 基因组，PTv2，GCA_018804465.1。38 条染色体及 2,367 条未锚定序列，共 739,803,048 bp。基因区间按同一组装 GTF 的转录本跨度合并。
• 毛白杨 741 CDS，101,227 条。
• 毛白杨 741 蛋白质，101,227 条。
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
内置数据在 resources\db（含 genes.sqlite、ptr/pt741/gm15/cds/pep 库），Windows 版 NCBI BLAST+ 2.17.0 在 resources\engine，程序源码在 resources\app。不要单独移动 .exe。五个内置库均可离线查询，不依赖 Mac 或下载目录。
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
Electron 许可见 LICENSE、LICENSES.chromium.html，BLAST 许可见 resources\engine\LICENSE。
本软件面向 Windows 10 / 11 x64 使用。所集成的 Electron、NCBI BLAST+ 及基因组/注释数据分别遵循各自的许可协议，再分发前请核对各自的授权条件。