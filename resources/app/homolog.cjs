'use strict';
// PoplarBLAST v1.4.0 同源分析后端模块
// 输入：毛果杨登录号 / 转录本号（走 engine.lookup），或直接给 proteinSeq 蛋白序列。
// 流程：本地 BLASTP 741 蛋白库（pep）+ 拟南芥 TAIR10 蛋白库（ath_pep），
// 回填本地 genes.sqlite / arabidopsis.sqlite 注释；全程离线，不联网。
// 说明：BLAST outfmt 返回逐 HSP 行；本模块按蛋白条目 subjectId 合并同一蛋白的全部 HSP，
// 覆盖度取坐标区间并集，排名在合并后的列表上重新赋连续整数。
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DEFAULT_EVALUE = 1e-5;
const DEFAULT_MAX_TARGETS = 10;
const DEFAULT_HSPS = 3;
const TARGET_DBS = [
  { key: 'pep', label: '毛白杨 741 蛋白库', genomeLabel: '毛白杨 741' },
  { key: 'ptr_pep', label: '毛果杨 v4.1 蛋白库', genomeLabel: '毛果杨 v4.1' },
  { key: 'ath_pep', label: '拟南芥 TAIR10 蛋白库', genomeLabel: '拟南芥 TAIR10' }
];
const VALID_TARGET_KEYS = TARGET_DBS.map((t) => t.key);

function openDb(engine, file) {
  return new DatabaseSync(path.join(engine.refs, file), { readOnly: true });
}

function tableExists(sql, name) {
  try {
    return !!sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  } catch {
    return false;
  }
}

// 功能基因名回退：登录号/简写/别名未命中时，只读 genes.sqlite 的 ptr_func.symbol（忽略大小写）。
// 恰好 1 个不同基因 → 用该基因走 engine.lookup；多个不同基因 → 返回候选列表由调用方报歧义错误；查不到 → 不处理。
function resolveBySymbol(engine, raw) {
  const s = String(raw || '').trim();
  if (!s || typeof engine.lookup !== 'function') return { resolved: null };
  let sql = null;
  try {
    sql = openDb(engine, 'genes.sqlite');
    if (!tableExists(sql, 'ptr_func')) return { resolved: null };
    const rows = sql.prepare('SELECT DISTINCT gene FROM ptr_func WHERE symbol=? COLLATE NOCASE').all(s);
    const genes = [...new Set(rows.map((r) => r.gene).filter(Boolean))];
    if (genes.length === 1) {
      let r = null;
      try { r = engine.lookup(genes[0]); } catch { r = null; }
      return r && r.found ? { resolved: r, gene: genes[0] } : { resolved: null };
    }
    if (genes.length > 1) return { resolved: null, multi: genes };
    return { resolved: null };
  } catch {
    return { resolved: null };
  } finally {
    try { sql?.close(); } catch { /* ignore */ }
  }
}

// 统计 FASTA 头（可选空白后以 > 开头的行）数量；用于拦截多条 FASTA 被静默拼成一条。
function fastaHeaderCount(seq) {
  return (String(seq || '').match(/^\s*>/gm) || []).length;
}

// 清洗蛋白序列：先丢弃所有 FASTA 头行（单条带 > 头仍正常去头），再去空白、转大写、剔除蛋白字符以外的字符；stop 标记 * 保留。
function cleanProtein(seq) {
  return String(seq || '').split(/\r?\n/).filter((l) => !l.trim().startsWith('>'))
    .join('').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z*]/g, '');
}

// 覆盖率：part/total，保留 2 位小数并封顶 100%；total 非法时返回 null。
function pct(part, total) {
  if (!Number.isFinite(total) || total <= 0) return null;
  const v = Math.round((part / total) * 10000) / 100;
  return Math.min(100, v);
}

function matchField(title, key) {
  const re = new RegExp('(?:^|\\s)' + key + '=(\\S+)');
  const m = re.exec(String(title || ''));
  return m ? m[1] : null;
}

async function runBlast(engine, aa, evalue, targets, signal, key) {
  return engine.search({
    key, tool: 'blastp', task: 'blastp', evalue, targets, hsps: DEFAULT_HSPS,
    filter: true, sequences: [aa]
  }, signal);
}

// 解析 741 蛋白库命中：行号列 0 qseqid,1 saccver,2 pident,3 length,4 qstart,5 qend,
// 6 sstart,7 send,8 evalue,9 bitscore,10 qlen,11 slen,14 mismatch,15 gaps,16 qseq,17 sseq,18 title。

// 单条 HSP 行归一化：统一坐标方向（负链 sstart>send 取 min/max），提取聚合所需数值。
function hspFromRow(row) {
  const subjectId = String(row[1] == null ? '' : row[1]);
  const qlen = +row[10];
  const slen = +row[11];
  const qstart = +row[4];
  const qend = +row[5];
  const sstart = +row[6];
  const send = +row[7];
  const parsedEvalue = Number.parseFloat(String(row[8]));
  const evalueNum = Number.isFinite(parsedEvalue) && parsedEvalue >= 0 ? parsedEvalue : Number.POSITIVE_INFINITY;
  return {
    subjectId,
    title: String(row[18] || ''),
    pident: +row[2],
    alignLength: +row[3],
    qlo: Math.min(qstart, qend),
    qhi: Math.max(qstart, qend),
    slo: Math.min(sstart, send),
    shi: Math.max(sstart, send),
    evalueRaw: row[8],
    evalueNum,
    bitscore: +row[9],
    qlen,
    slen,
    qstart, qend, sstart, send,
    mismatch: row[14],
    gaps: row[15],
    qseq: row[16],
    sseq: row[17]
  };
}

// 合并 1-based 闭区间数组，返回并集残基数；相邻区间（差 1）合并后长度不变，一并处理。
function intervalUnion(intervals) {
  const iv = intervals
    .filter(([lo, hi]) => Number.isFinite(lo) && Number.isFinite(hi) && hi >= lo)
    .map(([lo, hi]) => [Math.min(lo, hi), Math.max(lo, hi)])
    .sort((a, b) => a[0] - b[0]);
  if (!iv.length) return 0;
  let total = 0;
  let [cLo, cHi] = iv[0];
  for (let i = 1; i < iv.length; i++) {
    const [lo, hi] = iv[i];
    if (lo <= cHi + 1) {
      if (hi > cHi) cHi = hi;
    } else {
      total += cHi - cLo + 1;
      cLo = lo;
      cHi = hi;
    }
  }
  total += cHi - cLo + 1;
  return total;
}

// 合并同一 subjectId 的全部 HSP，产出聚合字段。
// 口径：
// - 代表 HSP：bitscore 最高；并列取 evalue 最小；再并列取先出现者。坐标/title 取代表 HSP。
// - evalue：所有合并 HSP 中的最小值（输出为对应原始 E 值字符串）。
// - bitscore：代表 HSP（即最高 bitscore）；totalBitscore：各 HSP bitscore 之和。
// - pident：按比对长度加权的平均一致率 sum(pident*alignLength)/sum(alignLength)，保留 2 位小数。
// - alignLength：各 HSP 比对长度之和。
// - 覆盖度：查询/目标坐标上区间并集残基数 / 对应长度，封顶 100%。
function aggregateHsps(hsps) {
  const rep = hsps.slice().sort((a, b) => {
    if (b.bitscore !== a.bitscore) return b.bitscore - a.bitscore;
    if (a.evalueNum !== b.evalueNum) return a.evalueNum - b.evalueNum;
    return 0;
  })[0];

  const totalAlign = hsps.reduce((t, h) => t + h.alignLength, 0);
  const sumPidLen = hsps.reduce((t, h) => t + h.pident * h.alignLength, 0);
  const pident = totalAlign > 0
    ? Math.round((sumPidLen / totalAlign) * 100) / 100
    : null;

  const evalueMin = Math.min(...hsps.map((h) => h.evalueNum));
  const minHsp = hsps.find((h) => h.evalueNum === evalueMin) || rep;
  const totalBitscore = Math.round(hsps.reduce((t, h) => t + h.bitscore, 0) * 100) / 100;

  const qUnion = intervalUnion(hsps.map((h) => [h.qlo, h.qhi]));
  const sUnion = intervalUnion(hsps.map((h) => [h.slo, h.shi]));

  return {
    representative: rep,
    evalue: minHsp.evalueRaw,
    evalueMin,
    bitscore: rep.bitscore,
    totalBitscore,
    pident,
    alignLength: totalAlign,
    queryCoveragePct: pct(qUnion, rep.qlen),
    subjectCoveragePct: pct(sUnion, rep.slen),
    hspCount: hsps.length,
    queryCoverageResidues: qUnion,
    subjectCoverageResidues: sUnion,
    qstart: rep.qstart, qend: rep.qend, sstart: rep.sstart, send: rep.send,
    title: rep.title
  };
}

// 合并后排序：bitscore 降序 → evalue 升序 → subjectId 字典序。
function sortHits(list) {
  return list.sort((a, b) => {
    if (b.bitscore !== a.bitscore) return b.bitscore - a.bitscore;
    if (a._evalueMin !== b._evalueMin) return a._evalueMin - b._evalueMin;
    return String(a.subjectId).localeCompare(String(b.subjectId));
  });
}

// 解析 741 蛋白库命中：按 subjectId 合并 HSP，回填 gene/contig 注释。
function parsePepRows(rows, sql) {
  const hasGene = tableExists(sql, 'gene') && tableExists(sql, 'contig');
  const stmt = hasGene
    ? sql.prepare("SELECT g.name, g.acc, g.strand, g.lo, g.hi, g.id, c.alias FROM gene g LEFT JOIN contig c ON c.id=g.id WHERE g.name=? OR g.acc=? LIMIT 1")
    : null;

  const groups = new Map();
  for (const row of rows || []) {
    const h = hspFromRow(row);
    if (!groups.has(h.subjectId)) groups.set(h.subjectId, []);
    groups.get(h.subjectId).push(h);
  }

  const out = [];
  for (const [subjectId, hsps] of groups) {
    const agg = aggregateHsps(hsps);
    const title = agg.title;
    const oriGene = matchField(title, 'OriGeneID');
    const geneAcc = matchField(title, 'Gene');
    const mrnaId = matchField(title, 'mRNA');
    const oriSeq = matchField(title, 'OriSeqID');
    const proteinId = matchField(title, 'Protein') || subjectId;
    let chr = null, lo = null, hi = null, strand = null;
    if (stmt) {
      const m = stmt.get(oriGene, geneAcc);
      if (m) {
        chr = m.alias || m.id || null;
        lo = m.lo;
        hi = m.hi;
        strand = m.strand;
      }
    }
    // 基因级标识口径：同一基因不同转录本（蛋白条目 subjectId 不同）时，
    // 优先 OriGeneID，其次 Gene 登录号，再次蛋白号 / 条目号，仅用于 summary 去重计数。
    const geneKey = oriGene || geneAcc || proteinId || subjectId;
    out.push({
      subjectId,
      geneName: oriGene,
      geneAcc,
      mrnaId,
      proteinId,
      oriSeq,
      chr, lo, hi, strand,
      pident: agg.pident,
      alignLength: agg.alignLength,
      queryCoveragePct: agg.queryCoveragePct,
      subjectCoveragePct: agg.subjectCoveragePct,
      qstart: agg.qstart, qend: agg.qend, sstart: agg.sstart, send: agg.send,
      evalue: agg.evalue,
      bitscore: agg.bitscore,
      title,
      totalBitscore: agg.totalBitscore,
      hspCount: agg.hspCount,
      geneKey,
      _evalueMin: agg.evalueMin,
      hsps: hsps.map((h) => ({
        pident: h.pident,
        alignLength: h.alignLength,
        qstart: h.qstart, qend: h.qend, sstart: h.sstart, send: h.send,
        evalue: h.evalueRaw, bitscore: h.bitscore
      }))
    });
  }

  sortHits(out);
  out.forEach((x, i) => {
    x.rank = i + 1;
    delete x._evalueMin;
  });
  return out;
}

// 解析拟南芥命中：subjectId 形如 AT1G01010.1，去掉版本号得到 AGI；按 subjectId 合并 HSP。
function parseAthRows(rows, ath) {
  const gStmt = ath.prepare("SELECT agi, symbol, description, best_tid, n_tx, chr FROM ath_gene WHERE agi=?");
  const dStmt = ath.prepare("SELECT short_description, full_name, curator_summary, computational_description FROM ath_detail WHERE agi=?");

  const groups = new Map();
  for (const row of rows || []) {
    const h = hspFromRow(row);
    if (!groups.has(h.subjectId)) groups.set(h.subjectId, []);
    groups.get(h.subjectId).push(h);
  }

  const out = [];
  for (const [subjectId, hsps] of groups) {
    const agg = aggregateHsps(hsps);
    const agi = subjectId.replace(/\.\d+$/, '');
    const g = gStmt.get(agi) || {};
    const d = dStmt.get(agi) || {};
    out.push({
      subjectId,
      agi,
      symbol: g.symbol || '',
      description: g.description || '',
      shortDescription: d.short_description || '',
      fullName: d.full_name || '',
      summary: d.curator_summary || '',
      computationalDescription: d.computational_description || '',
      pident: agg.pident,
      alignLength: agg.alignLength,
      queryCoveragePct: agg.queryCoveragePct,
      subjectCoveragePct: agg.subjectCoveragePct,
      qstart: agg.qstart, qend: agg.qend, sstart: agg.sstart, send: agg.send,
      evalue: agg.evalue,
      bitscore: agg.bitscore,
      totalBitscore: agg.totalBitscore,
      hspCount: agg.hspCount,
      _evalueMin: agg.evalueMin,
      hsps: hsps.map((h) => ({
        pident: h.pident,
        alignLength: h.alignLength,
        qstart: h.qstart, qend: h.qend, sstart: h.sstart, send: h.send,
        evalue: h.evalueRaw, bitscore: h.bitscore
      }))
    });
  }

  sortHits(out);
  out.forEach((x, i) => {
    x.rank = i + 1;
    delete x._evalueMin;
  });
  return out;
}

// 解析毛果杨 v4.1 蛋白库（ptr_pep）命中：
// subjectId 形如 Potri.001G000400.5（转录本/蛋白条目号），title 形如
// "OriGeneID=Potri.001G000400.v4.1 OriID=Potri.001G000400.5 Gene=PNT51873.1 Chr=Chr01 Loc=13697-17702"（Gene= 此处为蛋白登录号）。
// 按 subjectId 合并多 HSP；sqlite 注释查不到时保留 BLAST 行本身并用 title / 正则回退坐标与基因号，不丢行。
function parsePtrRows(rows, sql) {
  const hasGene = !!(sql && tableExists(sql, 'ptr_gene'));
  const hasTx = !!(sql && tableExists(sql, 'ptr_tx'));
  let pgStmt = null, ptStmt = null;
  try {
    if (hasGene) pgStmt = sql.prepare('SELECT gene, gid, chr, alias, lo, hi, strand FROM ptr_gene WHERE gene=? OR gid=? LIMIT 1');
    if (hasTx) ptStmt = sql.prepare('SELECT tid, gene, protein_id, chr, lo, hi FROM ptr_tx WHERE tid=? OR protein_id=? LIMIT 1');
  } catch (_) { pgStmt = null; ptStmt = null; }

  const groups = new Map();
  for (const row of rows || []) {
    const h = hspFromRow(row);
    if (!h.subjectId) continue;
    if (!groups.has(h.subjectId)) groups.set(h.subjectId, []);
    groups.get(h.subjectId).push(h);
  }

  const out = [];
  for (const [subjectId, hsps] of groups) {
    const agg = aggregateHsps(hsps);
    const title = agg.title || '';
    const oriGene = matchField(title, 'OriGeneID');
    const oriId = matchField(title, 'OriID') || subjectId;
    const proteinAcc = matchField(title, 'Gene') || '';
    const titleChr = matchField(title, 'Chr');
    const locStr = matchField(title, 'Loc') || '';
    const locM = locStr.match(/(\d+)\s*-\s*(\d+)/);
    const titleLo = locM ? Number(locM[1]) : null;
    const titleHi = locM ? Number(locM[2]) : null;

    let pg = null, pt = null;
    const mBase = String(oriGene || subjectId).match(/^(Potri\.\d{3}G\d{6})/i);
    const baseGuess = mBase ? mBase[0] : '';
    try {
      if (pgStmt) pg = pgStmt.get(baseGuess || oriGene, oriGene || baseGuess) || null;
      if (ptStmt) pt = ptStmt.get(subjectId, proteinAcc || '') || null;
      if (!pg && pt && pt.gene && pgStmt) pg = pgStmt.get(pt.gene, pt.gene) || null;
    } catch (_) { pg = null; pt = null; }

    const gene = (pg && pg.gene) || (pt && pt.gene) || baseGuess || (oriGene ? String(oriGene).replace(/\.v4\.1$/i, '') : subjectId);
    const mrnaId = subjectId || oriId || (pt && pt.tid) || '';
    const proteinId = proteinAcc || (pt && pt.protein_id) || subjectId;
    const chr = (pg && (pg.alias || pg.chr)) || (pt && pt.chr) || titleChr || null;
    const lo = (pg && pg.lo != null ? pg.lo : null) ?? (pt && pt.lo != null ? pt.lo : null) ?? titleLo;
    const hi = (pg && pg.hi != null ? pg.hi : null) ?? (pt && pt.hi != null ? pt.hi : null) ?? titleHi;
    const strand = (pg && pg.strand) || null;
    const geneKey = gene || subjectId;

    out.push({
      subjectId,
      gene,
      geneName: gene,
      geneAcc: proteinId,
      mrnaId,
      proteinId,
      chr, lo, hi, strand,
      pident: agg.pident,
      alignLength: agg.alignLength,
      queryCoveragePct: agg.queryCoveragePct,
      subjectCoveragePct: agg.subjectCoveragePct,
      qstart: agg.qstart, qend: agg.qend, sstart: agg.sstart, send: agg.send,
      evalue: agg.evalue,
      bitscore: agg.bitscore,
      title,
      totalBitscore: agg.totalBitscore,
      hspCount: agg.hspCount,
      geneKey,
      _evalueMin: agg.evalueMin,
      hsps: hsps.map((h) => ({
        pident: h.pident,
        alignLength: h.alignLength,
        qstart: h.qstart, qend: h.qend, sstart: h.sstart, send: h.send,
        evalue: h.evalueRaw, bitscore: h.bitscore
      }))
    });
  }

  sortHits(out);
  out.forEach((x, i) => {
    x.rank = i + 1;
    delete x._evalueMin;
  });
  return out;
}

async function analyze(engine, data = {}, signal) {
  if (!engine || typeof engine.search !== 'function') {
    throw new Error('同源分析需要可用的本地 BLAST 引擎。');
  }
  const evalue = Number.isFinite(data.evalue) && data.evalue > 0 ? data.evalue : DEFAULT_EVALUE;
  const maxTargets = Number.isFinite(data.maxTargets) && data.maxTargets > 0 ? data.maxTargets : DEFAULT_MAX_TARGETS;
  const includeDomains = data.includeDomains !== false;

  // 目标库选择：未传 data.targets（如旧自检）默认 ['pep','ath_pep']；显式传空数组或全非法值则报错。
  let selected;
  if (data.targets === undefined || data.targets === null) {
    selected = ['pep', 'ath_pep'];
  } else if (Array.isArray(data.targets)) {
    const want = new Set(data.targets.map((x) => String(x)));
    selected = VALID_TARGET_KEYS.filter((k) => want.has(k));
  } else {
    selected = [];
  }
  if (!selected.length) {
    return {
      ok: false,
      error: '请至少选择一个目标基因组（蛋白库）：毛白杨 741、毛果杨 v4.1 或拟南芥 TAIR10。',
      query: null,
      selectedTargets: [],
      poplar741: [],
      ptr: [],
      arabidopsis: [],
      sections: [],
      summary: {
        poplar741Count: 0, poplar741GeneCount: 0,
        ptrCount: 0, ptrGeneCount: 0,
        arabidopsisCount: 0, arabidopsisGeneCount: 0
      },
      notes: [],
      warnings: []
    };
  }

  const chosenMeta = TARGET_DBS.filter((t) => selected.includes(t.key));
  const annoSources = [];
  if (selected.includes('pep')) annoSources.push('741 注释来自本地 gene / contig 表');
  if (selected.includes('ptr_pep')) annoSources.push('毛果杨注释来自本地 ptr_gene / ptr_tx 表');
  if (selected.includes('ath_pep')) annoSources.push('拟南芥注释来自本地 TAIR10 表（ath_gene / ath_detail）');
  const notes = [
    '本次查询目标库：' + chosenMeta.map((t) => t.genomeLabel + '（' + t.key + ' 蛋白库）').join('、') + '（未勾选库不参与本次比对）。蛋白库分别对应毛白杨 741、毛果杨 v4.1、拟南芥 TAIR10 参考基因组的蛋白序列；本地无 GM15 独立蛋白库，故不提供 GM15 选项。结果仅为序列相似性，不构成系统发育结论。',
    '同源基因只说明序列相似，不等于功能等同。',
    '毛白杨引物设计 / 靶点选择须按课题规则使用实测序列核对，不能直接以本结果替代。'
  ];
  if (annoSources.length) notes.push(annoSources.join('；') + '。');
  notes.push(
    '已按蛋白条目（subjectId）合并同一蛋白的多个 HSP（BLAST 每蛋白最多返回 3 个 HSP）；命中数为合并后的蛋白条目数，summary 另给出涉及的不同基因 / AGI 数；命中蛋白数不能直接等同于不同同源基因数。',
    '覆盖度为 BLAST 实际返回 HSP 在查询 / 目标坐标上的区间并集覆盖度，非全蛋白穷举覆盖；多 HSP 区间并集在复杂非共线比对下为近似值。',
    '一致率为多 HSP 按比对长度加权的平均一致率，比对长度为各 HSP 比对长度之和。',
    '排名基于序列比对得分 / E 值，不能单凭排名判定正交同源（ortholog）、共线性或功能等价。'
  );

  const warnings = [];
  let aa;
  let query;

  const customRaw = data.proteinSeq || '';
  if (fastaHeaderCount(customRaw) > 1) {
    throw new Error('一次只支持一条蛋白序列：检测到多条 FASTA，请只保留一条后再查询。');
  }
  const customSeq = cleanProtein(customRaw);
  if (customSeq) {
    // 纯蛋白输入分支：不经过 lookup，来源标记 custom。
    aa = customSeq;
    query = {
      source: 'custom',
      gene: data.name || '',
      transcript: null,
      protein: data.name || '',
      aaLen: aa.length,
      aa,
      product: '',
      chr: null, lo: null, hi: null, strand: null,
      biotype: null, locus: null, alias: null,
      annotation: null,
      degSummary: null,
      domains: [],
      nExons: null, mrnaLen: null
    };
  } else if (data.query) {
    let lookup;
    try {
      lookup = typeof engine.lookup === 'function'
        ? engine.lookup(data.query)
        : { found: false, error: '当前引擎不支持 lookup 查询。' };
    } catch (e) {
      lookup = { found: false, error: e.message || String(e) };
    }

    // 歧义简写：不再把用户堵在“请在下拉候选里选择”的死路。确定性默认解析——优先基因候选，否则取第一个候选；
    // 解析成功后在 warnings 里说明本次按哪个候选查询，需要其他候选时请直接输入对应登录号。
    if (lookup && lookup.ambiguous && Array.isArray(lookup.suggestions) && lookup.suggestions.length) {
      const picked = lookup.suggestions.find((s) => s.kind === 'gene') || lookup.suggestions[0];
      let resolved = null;
      try { resolved = typeof engine.lookup === 'function' ? engine.lookup(picked.value) : null; } catch { resolved = null; }
      if (resolved && resolved.found) {
        warnings.push('输入“' + data.query + '”存在多个匹配候选，本次已按 ' + (picked.kind === 'gene' ? '基因' : '转录本') + ' 查询（' + picked.value + '）；如需其他候选请直接输入对应登录号。');
        lookup = resolved;
      }
    }

    // 登录号/简写/别名仍未命中时，再按功能基因名（ptr_func.symbol）回查本地库。
    if (!lookup || !lookup.found) {
      const sym = resolveBySymbol(engine, data.query);
      if (sym.resolved) {
        warnings.push('已按功能基因名 “' + data.query + '” 匹配到基因 ' + sym.gene + '。');
        lookup = sym.resolved;
      } else if (sym.multi) {
        throw new Error('功能基因名 “' + data.query + '” 对应多个候选：' + sym.multi.slice(0, 8).join('、') + '；请直接输入其中对应的 Potri. 登录号后再查询。');
      } else {
        throw new Error((lookup?.error || `未找到 ${data.query}。`) + ' 支持登录号、简写、别名、功能基因名或直接粘贴蛋白序列。');
      }
    }
    const tx = lookup.transcript || {};
    aa = cleanProtein(tx.aa);
    if (!aa) {
      throw new Error(`转录本 ${tx.id || ''} 没有可用蛋白序列，无法做 BLASTP 同源分析。`);
    }

    let ptrGene = null;
    let annotation = null;
    let degSummary = null;
    let txInfo = {};
    const sql = openDb(engine, 'genes.sqlite');
    try {
      if (tableExists(sql, 'ptr_gene')) {
        ptrGene = sql.prepare('SELECT gene, locus, chr, alias, biotype FROM ptr_gene WHERE gene=?').get(lookup.gene) || null;
      }
      if (tableExists(sql, 'ptr_func')) {
        const fn = sql.prepare('SELECT symbol, protein, go_bp, go_mf, go_cc, family, pfam, interpro, n_uniprot FROM ptr_func WHERE gene=?').get(lookup.gene);
        if (fn) {
          annotation = {
            symbol: fn.symbol || '',
            protein: fn.protein || '',
            go_bp: fn.go_bp || '',
            go_mf: fn.go_mf || '',
            go_cc: fn.go_cc || '',
            family: fn.family || '',
            pfam: fn.pfam || '',
            interpro: fn.interpro || '',
            n_uniprot: fn.n_uniprot == null ? 0 : fn.n_uniprot
          };
        }
      }
      if (tableExists(sql, 'ptr_tx') && tx.id) {
        txInfo = sql.prepare('SELECT n_exons, mrna_len FROM ptr_tx WHERE tid=?').get(tx.id) || {};
      }
      if (tableExists(sql, 'ptr_deg')) {
        const dr = sql.prepare('SELECT dataset, contrast_id, direction FROM ptr_deg WHERE base=?').all(lookup.gene);
        const by = {};
        for (const x of dr) {
          const d = by[x.dataset] || (by[x.dataset] = { dataset: x.dataset, count: 0, up: 0, down: 0 });
          d.count += 1;
          if (x.direction === 'up') d.up += 1;
          else if (x.direction === 'down') d.down += 1;
        }
        degSummary = { total: dr.length, datasets: Object.values(by).sort((a, b) => b.count - a.count) };
      }
    } finally {
      sql.close();
    }

    let domains = [];
    if (includeDomains && typeof engine.domains === 'function') {
      try {
        const dom = engine.domains({ gene: lookup.gene, transcript: tx.id, aa });
        domains = dom?.domains || [];
      } catch (e) {
        warnings.push('结构域读取失败：' + (e.message || String(e)));
      }
    }

    query = {
      source: 'lookup',
      gene: lookup.gene,
      transcript: tx.id || null,
      protein: tx.protein || null,
      aaLen: tx.aaLen || aa.length,
      aa,
      product: tx.product || '',
      chr: lookup.chr || null,
      lo: lookup.lo == null ? null : lookup.lo,
      hi: lookup.hi == null ? null : lookup.hi,
      strand: lookup.strand || null,
      biotype: ptrGene?.biotype || null,
      locus: ptrGene?.locus || null,
      alias: ptrGene?.alias || null,
      annotation,
      degSummary,
      domains,
      nExons: txInfo.n_exons == null ? null : txInfo.n_exons,
      mrnaLen: txInfo.mrna_len == null ? null : txInfo.mrna_len
    };
  } else {
    throw new Error('请提供 query 登录号，或 proteinSeq 蛋白序列。');
  }

  // 仅对选中的库运行 BLASTP 与注释解析
  let poplar741 = [];
  if (selected.includes('pep')) {
    let pepRes = null;
    try {
      pepRes = await runBlast(engine, aa, evalue, maxTargets, signal, 'pep');
    } catch (e) {
      warnings.push('741 蛋白库 BLASTP 失败：' + (e.message || String(e)));
    }
    if (pepRes) {
      const sql = openDb(engine, 'genes.sqlite');
      try {
        poplar741 = parsePepRows(pepRes.rows || [], sql);
      } finally {
        sql.close();
      }
    }
  }

  let ptrHits = [];
  if (selected.includes('ptr_pep')) {
    let ptrRes = null;
    try {
      ptrRes = await runBlast(engine, aa, evalue, maxTargets, signal, 'ptr_pep');
    } catch (e) {
      warnings.push('毛果杨 v4.1 蛋白库 BLASTP 失败：' + (e.message || String(e)));
    }
    if (ptrRes) {
      let sql = null;
      try {
        sql = openDb(engine, 'genes.sqlite');
        ptrHits = parsePtrRows(ptrRes.rows || [], sql);
      } catch (e) {
        warnings.push('毛果杨注释读取失败（已保留 BLAST 命中本身）：' + (e.message || String(e)));
        try { ptrHits = parsePtrRows(ptrRes.rows || [], null); } catch (_) { ptrHits = []; }
      } finally {
        try { sql?.close(); } catch (_) {}
      }
    }
  }

  let arabidopsis = [];
  if (selected.includes('ath_pep')) {
    let athRes = null;
    try {
      athRes = await runBlast(engine, aa, evalue, maxTargets, signal, 'ath_pep');
    } catch (e) {
      warnings.push('拟南芥蛋白库 BLASTP 失败：' + (e.message || String(e)));
    }
    if (athRes) {
      let ath = null;
      try {
        ath = openDb(engine, 'arabidopsis.sqlite');
        arabidopsis = parseAthRows(athRes.rows || [], ath);
      } catch (e) {
        warnings.push('拟南芥注释读取失败：' + (e.message || String(e)));
        arabidopsis = [];
      } finally {
        ath?.close();
      }
    }
  }

  const allSelectedRows = [...poplar741, ...ptrHits, ...arabidopsis];
  if (!allSelectedRows.length) {
    warnings.push('所选蛋白库在当前 E 值 / 目标数下均未命中，请放宽 E 值或检查输入序列。');
  }

  const poplar741GeneCount = new Set(poplar741.map((x) => x.geneKey)).size;
  const ptrGeneCount = new Set(ptrHits.map((x) => x.geneKey)).size;
  const arabidopsisGeneCount = new Set(arabidopsis.map((x) => x.agi)).size;

  const sections = [];
  for (const meta of chosenMeta) {
    if (meta.key === 'pep') sections.push({ key: 'pep', label: meta.label, genomeLabel: meta.genomeLabel, rows: poplar741, geneCount: poplar741GeneCount });
    else if (meta.key === 'ptr_pep') sections.push({ key: 'ptr_pep', label: meta.label, genomeLabel: meta.genomeLabel, rows: ptrHits, geneCount: ptrGeneCount });
    else if (meta.key === 'ath_pep') sections.push({ key: 'ath_pep', label: meta.label, genomeLabel: meta.genomeLabel, rows: arabidopsis, geneCount: arabidopsisGeneCount });
  }

  return {
    ok: true,
    query,
    selectedTargets: selected.slice(),
    targets: selected.slice(),
    poplar741,
    ptr: ptrHits,
    arabidopsis,
    sections,
    summary: {
      poplar741Count: poplar741.length,
      poplar741GeneCount,
      ptrCount: ptrHits.length,
      ptrGeneCount,
      arabidopsisCount: arabidopsis.length,
      arabidopsisGeneCount
    },
    notes,
    warnings
  };
}

module.exports = {
  analyze,
  _internal: {
    cleanProtein,
    fastaHeaderCount,
    pct,
    matchField,
    intervalUnion,
    hspFromRow,
    aggregateHsps,
    sortHits,
    parsePepRows,
    parsePtrRows,
    parseAthRows,
    TARGET_DBS
  }
};
