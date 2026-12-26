毛白杨 BLAST 1.2　｜　Windows 10 / 11 x64

如何开始
1. 用 Windows 的「全部解压缩」把整个压缩包解压到本机磁盘，例如 D:\PoplarBLAST。请保留所有子文件夹。压缩包和解压文件合计建议预留 3 GB 空间。
2. 打开含本说明的文件夹，双击绿色叶子图标的 PoplarBLAST.exe。运行时无需安装 Python、Node.js、CrossOver 或另行下载基因组。
3. 第一次建议点右上角「自检」。自检将用示例验证数据库、基因注释、负链提取、临时建库等，不改变输入和已有结果。
4. 选择「核酸」或「蛋白质」，确认目标数据库，粘贴序列或按 Ctrl+O 导入文本。用 Ctrl+Enter 开始比对。F1 打开使用说明。
5. 点击命中行查看逐位比对、基因 ID 和区间，按需要提取 FASTA。导出 TSV 可用 Excel 打开，导出范围包含当前筛选的所有页。程序退出前请保存需要的结果。

系统运行库
多数 PC 已有 Microsoft Visual C++ v14 x64 运行库。程序不会自动安装系统组件。只有在提示缺少该运行库、MSVCP140.dll、VCRUNTIME140.dll 或找不到相关入口点时，才需要处理这一项。
若发布包内附带 Support 文件夹，其中保存了从微软官网下载的原版 VC_redist.x64.exe，可供离线安装。可在文件属性中核对 Microsoft Corporation 的数字签名。按微软安装程序的提示完成后，重新启动毛白杨 BLAST。若电脑由单位管理，请联系管理员。
微软官方说明与下载 https://learn.microsoft.com/zh-cn/cpp/windows/latest-supported-vc-redist?view=msvc-170
本地制作的 PoplarBLAST.exe 没有商业代码签名。若遇到安全策略限制，请先核对文件来源，按单位的安全管理流程处理。

五个内置库
• 毛白杨 741 基因组，GWHBJCQ00000000。57 条染色体及 16,287 条未锚定序列，共 1,506,792,052 bp。基因注释来自同包 GFF。
• 毛白杨 GM15 基因组，PTv2，GCA_018804465.1。38 条染色体及 2,367 条未锚定序列，共 739,803,048 bp。基因区间按同一组装 GTF 的转录本跨度合并。
• 毛果杨 v4.1 基因组，Nisqually-1，GCA_000002775.4。19 条染色体及 27 条未锚定 scaffold，共 392,162,179 bp。基因注释来自 NCBI GCA_000002775.4 的 GFF（gene 行）。
• 毛白杨 741 CDS，101,227 条。
• 毛白杨 741 蛋白质，101,227 条。
同一基因组上的核酸比对使用 BLASTN，蛋白质比对使用 TBLASTN。选择蛋白库后，核酸查询使用 BLASTX，蛋白质查询使用 BLASTP。741、GM15 与毛果杨 v4.1 的基因 ID 和坐标请分开使用。毛果杨 v4.1 仅作同源比对参考，不能直接用于毛白杨引物设计。
默认目标是 741 基因组。「载入示例」的 240 nt 核酸及对应 80 aa 蛋白都可在 chr1.1（GWHBJCQ00000008）的 47,770–48,009 正链找到 100% 匹配，重叠 P.x_tomentosa12501。
坐标从 1 起算，包含两端。负链按命中方向提取为反向互补序列。每行是一个局部比对片段，重叠注释只说明位置关系。具体参数见应用内「使用说明」。

文件和迁移
内置数据在 resources\db，Windows 版 NCBI BLAST+ 2.17.0 在 resources\engine，程序源码在 resources\app。不要单独移动 .exe。五个内置库均可离线查询，不依赖 Mac 或下载目录。
在这台 PC 上用「添加库」导入的数据库保存在 %LOCALAPPDATA%\PoplarBLAST\Databases，可在资源管理器地址栏中输入此路径查看。迁移自建库时需要另外备份这个文件夹并保留所用的原始 FASTA。
若比对程序提示数据库路径错误，请检查压缩包是否完整解压，并尝试简短的英文路径。若提示无法建库，请检查磁盘可用空间、FASTA 的序列 ID 是否唯一，以及参考序列类型是否正确。
本程序的自检、建库和比对都在本机进行，已关闭 BLAST 使用情况报告。仅在主动点击微软运行库下载页按钮时打开外部浏览器。

组件说明
NCBI BLAST+ 2.17.0　https://ftp.ncbi.nlm.nih.gov/blast/executables/blast+/2.17.0/
Electron 45.8.2　https://github.com/electron/electron/releases/tag/v45.8.2
Electron 许可见 LICENSE、LICENSES.chromium.html，BLAST 许可见 resources\engine\LICENSE。
本软件面向 Windows 10 / 11 x64 使用。软件和数据的再分发请遵照各自的授权条件。
