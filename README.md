# PoplarBLAST · 杨树 BLAST（毛果杨 / 毛白杨）

面向杨树分子生物学日常分析的 Windows 本地序列比对桌面工具：基于 Electron + NCBI BLAST+，内置毛果杨与毛白杨参考基因组、基因注释、结构域、毛果杨 CDS/蛋白/mRNA、拟南芥 TAIR10 蛋白、741 启动子、载体库与转录组 DEG 矩阵，支持 Potri. 登录号（含简写/别名）查询、同源分析、引物设计/载体克隆/引物校验、DEG 热图、CDS 自动翻译双结果比对和 Cas9 靶点设计。全部计算在本机完成，不联网。

- 运行平台：Windows 10 / 11 x64
- 技术栈：Electron 45.8.2、NCBI BLAST+ 2.17.0、primer3_core 2.6.1 / oligotm、Node.js（Electron 内置）
- 当前版本：v1.4.2（本地源码与运行目录已更新至 1.4.2，**本次未推送远端 Release**；GitHub Releases 当前最新公开二进制发布见下载节，历史更新见 [CHANGELOG.md](CHANGELOG.md)）

> 本仓库只放源码、工具脚本和文档。数据库（约数百 MB 至 GB 级）、BLAST+ 引擎与打包好的 exe 不进 Git，请到 Releases 页面下载完整的 Windows 发布包。

## 功能

- **v1.4 扩展本地库**：毛果杨 v4.1 CDS / 蛋白质 / mRNA（`ptr_cds`、`ptr_pep`、`ptr_rna`，各 52,400 条）、拟南芥 TAIR10 蛋白质（`ath_pep`，48,321 条）、741 启动子（`promoters.sqlite`）、50 个载体 / 40 种限制酶（`vectors.json`）、11 个转录组 DEG 数据集（221,173 行）；保留原五个内置库。
- **登录号查询**：右上角「登录号查询」支持一次最多 60 个毛果杨登录号/简写/`POPTR_` 别名/蛋白 ID，显示位置、注释、GO/Pfam/InterPro、DEG 概览并可加入热图；首页查询框输入简写自动弹出候选下拉。
- **同源分析**：本地 BLASTP 同时检索 741 蛋白库与拟南芥 TAIR10 蛋白库，输出同源表、拟南芥 AGI/摘要、GO/结构域/DEG 概览；741 同源行可载入 741 CDS/启动子到引物设计。
- **引物设计 / 载体克隆 / 引物校验**：按 rxy-primer-design 与 primer-design 技能实现 primer3 引物设计（PCR/qPCR/自定义）、热力学 TH、pair-aware 特异性筛查、50 载体/40 酶酶切方案与带尾引物建议、独立引物校验；毛果杨模板带禁用警告。
- **DEG 热图**：仿 TBtools 式矩阵可视化，支持本地 DEG 矩阵（简写/别名、11 数据集）与自定义矩阵、原始值/行/列 z-score、三种色板、行列聚类、数值显示，导出 PNG/TSV。
- **首次启动说明**：首次打开弹出软件用途与使用限制，确认后写入 `%LOCALAPPDATA%\PoplarBLAST\settings.json`（`introSeen` 合并写入），之后不再自动弹出；「关于」可随时重看。
- **五个内置本地库**：毛果杨 v4.1 基因组（默认）、毛白杨 741 基因组、毛白杨 GM15 基因组、毛白杨 741 CDS、毛白杨 741 蛋白质；同一基因组核酸用 BLASTN（完整 CDS 自动加跑 TBLASTN），蛋白库核酸用 BLASTX、蛋白用 BLASTP。
- **Potri. 登录号本地基因检索**：在查询框输入 Potri. 基因或转录本号（含简写/别名）并点「检索基因」，直接打开基因详情页（默认选完整且最长的 CDS，可切换转录本，查看/复制 CDS 与蛋白、查看结构域）。
- **完整 CDS 自动翻译与双结果**：识别完整 CDS（ATG 起始、TAA/TAG/TGA 结尾、长度为 3 的倍数、无内部终止密码子）后自动翻译，同屏给出「BLASTN 核酸比对 / TBLASTN 氨基酸比对」两个页签。
- **结构域注释**：结构域来自 NCBI 毛果杨 v4.1 蛋白 GenBank 记录的 CDD/Pfam Region 注释，离线内置；仅毛果杨蛋白有覆盖。结果行查询优先按查询蛋白精确匹配对应 isoform，无法精确匹配时回退默认转录本并明确提示。
- **Cas9 靶点设计**：从完整 CDS 选择 2–4 个靶点（默认 3），给出综合评分（本地启发式）、CFD max/sum、位点脱靶率（≤3 错配，仅统计 NGG PAM）、在所选毛白杨基因组中预测可敲掉的同源基因，以及接头引物/通用引物/二轮引物表，可复制或导出 TSV。脱靶初筛只使用毛白杨 741 或 GM15，不使用毛果杨 v4.1；毛果杨模板（含裸 CDS 精确匹配）会被锁定并拒绝设计。
- **添加库**：可导入自己的核酸/蛋白质 FASTA（支持 `.gz`）建立本地 BLAST 库。
- **自检**：一键核对引擎、数据库及主要功能是否正常。
- 导出 TSV、复制/保存 FASTA、提取命中区间并自动反向互补负链序列。

## 界面截图

> 以下为 v1.2 界面截图，v1.3 界面与文案略有调整。

![主页](docs/screenshots/home.png)

![比对结果](docs/screenshots/results.png)

![命中详情](docs/screenshots/detail.png)

## 下载与运行

1. 在本仓库的 **Releases** 页面下载完整的 Windows 包（当前已发布 v1.1.0 的 `PoplarBLAST-v1.1.0-Windows-x64.zip` 与 v1.3.1 的 `PoplarBLAST-v1.3.1-Windows-x64.zip`；v1.2.0 与 v1.3.0 的运行包尚未上传 Releases）。
2. 用 Windows 自带的「全部解压缩」解压到本机磁盘（例如 `D:\PoplarBLAST`），保留全部子文件夹；压缩包和解压文件合计建议预留 3 GB 空间。
3. 双击绿色叶子图标的 `PoplarBLAST.exe`。运行时无需安装 Python、Node.js，也无需另外下载基因组。
4. 首次使用建议点右上角「自检」。详细使用说明见随包的 `01-ReadMe.txt` 或应用内 F1「使用说明」。

若系统提示缺少 MSVC 运行库（`MSVCP140.dll`、`VCRUNTIME140.dll` 等），请安装 Microsoft Visual C++ v14 x64 运行库后重新启动程序。

## 目录结构

```
resources/app/    Electron 应用源码
  main.cjs          主进程（窗口、IPC、文件对话框）
  preload.cjs       预加载脚本
  engine.cjs        BLAST 引擎封装（建库、比对、提取、结构域、基因检索、模板）
  diagnostic.cjs    本机自检
  cas9.cjs          Cas9 靶点设计与脱靶初筛
  primer.cjs        引物设计、热力学校验、特异性筛查、载体克隆方案
  homolog.cjs       同源分析（自选毛白杨 741 / 毛果杨 v4.1 / TAIR10 蛋白库 BLASTP，按蛋白合并多 HSP）
  heatmap.cjs       DEG 热图矩阵构建
  ui/               前端界面（index.html、app.js、style.css、lengths.js）
  entry.cjs、package.json、samples.json、leaf.ico、leaf.png
tools/            数据库构建脚本（从 NCBI GFF/FASTA 生成 genes.sqlite 注释表）
  build_ptr_annotation.py    基因/染色体区间导入
  build_ptr_transcripts.py   转录本、CDS、蛋白与完整 CDS 判定
  build_domains_ncbi.py      蛋白结构域（CDD/Pfam Region）导入
docs/screenshots/ README 界面截图
01-ReadMe.txt     软件使用说明与开发说明
```

完整发布包（Releases 提供）在源码之外还包含：

```
PoplarBLAST/
  PoplarBLAST.exe
  resources/
    app/      与本仓库 resources/app 一致
    db/       genes.sqlite 与五个 BLAST 库
    engine/   NCBI BLAST+ 2.17.0（Windows x64）
```

## 数据来源

| 内置库 | 版本 / 组装号 | 来源 |
|---|---|---|
| 毛果杨基因组 + 注释 | Populus trichocarpa v4.1，GCA_000002775.4 | NCBI |
| 毛白杨 741 基因组 + 注释 | GWHBJCQ00000000 | 国家基因库 GWH |
| 毛白杨 GM15 基因组 + 注释 | PTv2，GCA_018804465.1 | NCBI |
| 毛白杨 741 CDS / 蛋白质 | GWHBJCQ00000000 | 同上注释 |
| 毛果杨结构域 | CDD/Pfam Region | NCBI 蛋白 GenBank 记录 |
| 毛果杨 CDS / 蛋白 / mRNA（v1.4） | v4.1，GCA_000002775.4 | NCBI |
| 拟南芥 TAIR10 蛋白与注释（v1.4） | TAIR10 | 本地内置库 |
| 741 启动子 / 转录组 DEG（v1.4） | 毛白杨 741 | 本地内置库（11 个数据集） |
| 载体与限制酶（v1.4） | vectors.json（50 载体 / 40 酶） | 本地内置库 |

基因组与注释数据的版权归原发布方所有，本仓库不包含、也不再分发原始数据文件；使用时请遵守各数据发布方的授权与引用要求。

## 使用限制与注意事项

- 毛果杨 v4.1 仅作同源比对参考，**不能**直接用于毛白杨引物设计或 Cas9 脱靶参考；毛白杨 Cas9 选靶请使用毛白杨 741 / GM15 的 CDS。
- 结构域注释仅覆盖毛果杨 v4.1 蛋白；结果行查询优先按蛋白序列精确匹配对应 isoform，无法匹配时回退默认转录本并提示；自建库与其他库命中通常不显示结构域，仅在蛋白与毛果杨已知蛋白完全一致时回退显示。
- Cas9 综合评分为本地启发式评分，不等同于 CRISPR-P 在线综合分；脱靶初筛基于所选毛白杨基因组序列，仅供实验前排序与参考，不能替代实验验证。
- 741、GM15 与毛果杨 v4.1 的基因 ID 和坐标请分开使用；坐标从 1 起算，包含两端。
- 程序退出前请保存需要的结果；添加的自建库保存在 `%LOCALAPPDATA%\PoplarBLAST\Databases`，迁移时需单独备份。

## 版本更新记录

完整变更说明见 [CHANGELOG.md](CHANGELOG.md)。

| 版本 | 日期 | 作者 | 主要更新 | 发布包 |
|---|---|---|---|---|
| v1.4.2 | 2026-12-28 | rxy | 修复引物特异性跨参考序列拼接假产物；修复热图聚类索引、自定义矩阵空字段左移、色板零点居中/数值色标/标签截断与缺失值距离；同源结果按蛋白合并 HSP 并支持自选目标基因组（741/毛果杨 v4.1/TAIR10）继续分析；载体自动加尾仅采用筛选通过的有效酶对；引物设计项目规则移至右上角徽标点击查看；DEG 热图基因输入框补充边框；补充 DEG 热图来源、null≠不表达及 4,770/8,933 未映射数据缺口说明 | 本地源码更新，未上传 Releases |
| v1.4.1 | 2026-12-28 | rxy | 顶部仅保留「使用说明」按钮（去掉独立「关于」按钮）；首启自动弹出「使用说明」弹窗并保留 `introSeen` 已读标记；使用说明弹窗宽度定为原宽度 105%（882px，自适应不超出可视范围）；弹窗内新增「关于我们」按钮打开独立「关于我们」弹窗。软件名仍为 PoplarBLAST | 源码在 `main` |
| v1.4.0 | 2026-12-28 | rxy | 扩展毛果杨/拟南芥/741 启动子/载体/DEG 数据库；新增登录号查询、同源分析、引物设计（热力学、特异性、载体克隆、校验）、DEG 热图、首次启动说明；调整 CDS 判定顺序；使用说明新增“关于我们”。**感谢 xyh 的贡献** | 源码在 `main` |
| v1.3.1 | 2026-12-28 | rxy | 修复 Cas9 毛果杨模板锁绕过、非 NGG PAM 混入脱靶统计、结果行结构域 isoform 错配、非毛果杨库结构域空态提示、CDS 无效字符提示与不完整 CDS 标注；同步最终数据库 | [v1.3.1-win-x64](https://github.com/Remo261227/PoplarBLAST/releases/tag/v1.3.1-win-x64) |
| v1.3.0 | 2026-12-26 | rxy | 毛果杨置顶为默认库；Potri. 本地基因详情、结构域注释、完整 CDS 自动翻译（BLASTN + TBLASTN 双结果）；Cas9 靶点设计（评分、脱靶率、同源基因预测、引物表） | 源码在 `main`，Windows 包尚未上传 Releases |
| v1.2.0 | 2026-12-26 | rxy | 新增第五个内置库：毛果杨 v4.1 基因组（GCA_000002775.4，19 条染色体 + 27 scaffold，34,699 个基因），下拉、染色体图、自检同步更新 | Windows 包尚未上传 Releases |
| v1.1.0 | 2026-12-26 | 豪豪子 | 由“豪豪子”开发的首个 Windows x64 公开版：毛白杨 741 / GM15 基因组、741 CDS / 蛋白质四个内置库，BLASTN/TBLASTN/BLASTX/BLASTP、命中详情、FASTA 提取、TSV 导出、自建库、自检 | [v1.1.0-win-x64](https://github.com/Remo261227/PoplarBLAST/releases/tag/v1.1.0-win-x64) |

## 关于我们

### 一、团队与依托单位

本软件依托西南科技大学生命科学与农林学院“树木生物学团队”开发维护。学院位于四川省绵阳市，生物学学科于 2018 年获批一级学科博士点，形成了本—硕—博衔接的人才培养体系。团队负责人为谭文荣教授（硕士生导师），2019 年毕业于四川大学并获生物化学与分子生物学博士学位，2019 年 7 月起在西南科技大学工作，兼任四川省植物学会理事。

**我们正在招收硕士研究生和博士研究生**

- 邮箱：wenrongtan@swust.edu.cn
- 通讯地址：四川省绵阳市涪城区青龙大道 59 号
- 谭文荣教授个人主页：<https://gmis.swust.edu.cn/TutorIntroduction/TutorInfo.aspx?zjbh=1020190025>

### 二、主要研究方向

- **植物激素信号转导通路**：围绕油菜素内酯（BR）、生长素（Auxin）、水杨酸（SA）/ 茉莉酸（JA）、脱落酸（ABA）、赤霉素（GA）等激素信号，研究 BIN2、BES1、KAN1、HAT1 等激酶与转录因子模块的信号整合机制。
- **杨树重要性状形成与次生生长调控**：以毛白杨等杨树为材料，解析形成层活性维持、韧皮部—木质部模式形成、树木次生生长与木材形成等重要性状的分子机理。
- **林木功能基因挖掘与利用、植物与环境相互作用的分子机制**：挖掘调控林木抗逆与性状形成的关键功能基因，研究植物对干旱、高温、高光及病原病害等胁迫的适应性机制，以及类黄酮/花青素合成代谢调控。

### 三、科研项目与代表性成果

**主持科研项目**：国家自然科学基金青年科学基金项目（32000217，油菜素内酯信号通过 BIN2-BES1 调控模型协调植物生长和热胁迫抗性平衡的分子机制）、四川省自然科学基金青年项目（2023NSFSC1273，转录因子 FHA1 整合 SA 和 JA 信号调控杨树类黄酮合成及抗病性的分子机制）、西南科技大学博士基金项目（BIN2 调控植物热胁迫响应及杨树抗逆性功能研究）等；主研或参研国家重点研发计划、国家自然科学基金面上项目等 4 项。

团队与合作研究曾发表多篇 PNAS、Plant Cell、New Phytologist 等期刊论文；谭文荣教授在 Developmental Cell、EMBO Journal、New Phytologist、PLOS Genetics、The Plant Cell 等期刊以第一作者（含并列）或通讯作者发表多篇论文，部分代表性成果如下：

1. **The Plant Cell（2025）**：揭示毛白杨 PtoBIN2.1 通过磷酸化转录因子 KAN1 整合油菜素内酯与生长素信号，调控形成层活性与韧皮部—木质部模式形成及树木次生生长（谭文荣为共同第一作者兼共同通讯作者，DOI: 10.1093/plcell/koaf222）。
2. **Developmental Cell（2021）**：阐明 BIN2-GLK1 信号模块整合油菜素内酯与光信号、抑制黑暗条件下叶绿体发育的分子机制（共同第一作者）。
3. **EMBO Journal（2022）**：揭示水杨酸激活的 BIN2 激酶通过磷酸化 TGA3 促进拟南芥病程相关（PR）基因表达与抗病性（共同第一作者）。
4. **Science Advances（2023）**：合作揭示热响应调控因子 HSFA1s 通过稳定 PIF4 促进拟南芥白昼热形态建成的机制（共同第一作者）。
5. **New Phytologist（2021）**：揭示 HAT1-DELLA 信号模块通过维持赤霉素（GA）稳态调控毛状体起始与叶片生长（第一作者）。
6. **PLOS Genetics（2018、2019）**：阐明 SnRK2.3 磷酸化 HAT1 负调控 ABA 合成与干旱响应信号的机制（2018，第一作者），并参与揭示 MYB75/HAT1/TPL 介导的花青素积累转录抑制机制（2019）。

此外，团队近期围绕杨树抗逆与花青素代谢在 New Phytologist 发表研究（揭示 MYC2-MYB113 模块通过茉莉酸信号调控高光下毛白杨花青素积累与次生壁加厚），并发表毛白杨 PtoCOP1.1 调控花青素积累研究（《四川大学学报（自然科学版）》，2026）。

### 四、人才培养与软件介绍

- **课程与培养**：主讲本科生课程《蛋白质与酶工程》《发育生物学》，讲授研究生课程《生物信息学与基因组学》《基因功能研究》。2020 年起指导硕士研究生 7 名，合作指导博士研究生 1 名、硕士研究生 5 名（据导师个人主页统计口径）。
- **软件与课题的关系**：PoplarBLAST 是本团队师生面向杨树分子生物学与功能基因研究开发的本地离线分析工具，集成毛果杨 v4.1、毛白杨 741 / GM15 基因组、741 CDS / 蛋白 / 启动子、拟南芥 TAIR10 蛋白库及转录组 DEG 数据，提供序列比对、登录号批量查询、同源分析、引物设计/载体克隆/引物校验、Cas9 靶点辅助与热图可视化，服务于课题组的基因挖掘与实验设计。全部序列分析均在本机离线完成，不上传数据。

## 开发

开发方式、提交规范与发布步骤见 `01-ReadMe.txt` 的「源码与 GitHub 仓库」一节。仓库配置了 `.gitattributes`（`* -text`）与 `core.autocrlf=false`，用于保持 Windows 文件的原始字节与换行不变。

## 许可证与第三方组件

- 本仓库暂未附带 LICENSE 文件；在补充开源许可证之前，默认保留所有权利。
- Electron（MIT）、Chromium 及 NCBI BLAST+ 等第三方组件遵循各自许可，详见发布包内的 `LICENSE`、`LICENSES.chromium.html` 与 `resources/engine/LICENSE`。