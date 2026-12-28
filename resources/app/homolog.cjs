'use strict';
// PoplarBLAST v1.4.0 同源分析后端模块
// 输入：毛果杨登录号 / 转录本号（走 engine.lookup），或直接给 proteinSeq 蛋白序列。
// 流程：本地 BLASTP 741 蛋白库（pep）+ 拟南芥 TAIR10 蛋白库（ath_pep），
// 回填本地 genes.sqlite / arabidopsis.sqlite 注释；全程离线，不联网。
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DEFAULT_EVALUE = 1e-5;
const DEFAULT_MAX_TARGETS = 10;
const DEFAULT_HSPS = 3;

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

// 清洗蛋白序列：去空白、转大写、剔除蛋白字符以外的字符；stop 标记 * 保留。
function cleanProtein(seq) {
  return String(seq || '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z*]/g, '');
}

function pct(part, total) {
  if (!Number.isFinite(total) || total <= 0) return null;
  return Math.round((part / total) * 10000) / 100;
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
function parsePepRows(rows, sql) {
  const hasGene = tableExists(sql, 'gene') && tableExists(sql, 'contig');
  const stmt = hasGene
    ? sql.prepare("SELECT g.name, g.acc, g.strand, g.lo, g.hi, g.id, c.alias FROM gene g LEFT JOIN contig c ON c.id=g.id WHERE g.name=? OR g.acc=? LIMIT 1")
    : null;
  const out = [];
  rows.forEach((row, i) => {
    const subjectId = row[1];
    const title = row[18] || '';
    const oriGene = matchField(title, 'OriGeneID');
    const geneAcc = matchField(title, 'Gene');
    const mrnaId = matchField(title, 'mRNA');
    const oriSeq = matchField(title, 'OriSeqID');
    const proteinId = matchField(title, 'Protein') || subjectId;
    const qlen = +row[10], slen = +row[11];
    const qstart = +row[4], qend = +row[5], sstart = +row[6], send = +row[7];
    let chr = null, lo = null, hi = null, strand = null;
    if (stmt) {
      const m = stmt.get(oriGene, geneAcc);
      if (m) {
        chr = m.alias || m.id || null;
        lo = m.lo; hi = m.hi; strand = m.strand;
      }
    }
    out.push({
      rank: i + 1,
      subjectId,
      geneName: oriGene,
      geneAcc,
      mrnaId,
      proteinId,
      oriSeq,
      chr, lo, hi, strand,
      pident: +row[2],
      alignLength: +row[3],
      queryCoveragePct: pct(qend - qstart + 1, qlen),
      subjectCoveragePct: pct(Math.abs(send - sstart) + 1, slen),
      qstart, qend, sstart, send,
      evalue: row[8],
      bitscore: +row[9],
      title
    });
  });
  return out;
}

// 解析拟南芥命中：subjectId 形如 AT1G01010.1，去掉版本号得到 AGI。
function parseAthRows(rows, ath) {
  const gStmt = ath.prepare("SELECT agi, symbol, description, best_tid, n_tx, chr FROM ath_gene WHERE agi=?");
  const dStmt = ath.prepare("SELECT short_description, full_name, curator_summary, computational_description FROM ath_detail WHERE agi=?");
  const out = [];
  rows.forEach((row, i) => {
    const subjectId = String(row[1] || '');
    const agi = subjectId.replace(/\.\d+$/, '');
    const g = gStmt.get(agi) || {};
    const d = dStmt.get(agi) || {};
    const qlen = +row[10], slen = +row[11];
    const qstart = +row[4], qend = +row[5], sstart = +row[6], send = +row[7];
    out.push({
      rank: i + 1,
      subjectId,
      agi,
      symbol: g.symbol || '',
      description: g.description || '',
      shortDescription: d.short_description || '',
      fullName: d.full_name || '',
      summary: d.curator_summary || '',
      computationalDescription: d.computational_description || '',
      pident: +row[2],
      alignLength: +row[3],
      queryCoveragePct: pct(qend - qstart + 1, qlen),
      subjectCoveragePct: pct(Math.abs(send - sstart) + 1, slen),
      qstart, qend, sstart, send,
      evalue: row[8],
      bitscore: +row[9]
    });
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

  const warnings = [];
  const notes = [
    '本地同源分析只基于内置 741 蛋白库（pep）与 TAIR10 拟南芥蛋白库（ath_pep）的 BLASTP；结果仅为序列相似性，不构成系统发育结论。',
    '同源基因只说明序列相似，不等于功能等同。',
    '毛白杨引物设计 / 靶点选择须按课题规则使用实测序列核对，不能直接以本结果替代。',
    '拟南芥注释来自本地 TAIR10 表（ath_gene / ath_detail）。'
  ];

  let aa;
  let query;

  const customSeq = cleanProtein(data.proteinSeq || '');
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
    if (!lookup || !lookup.found) {
      throw new Error(lookup?.error || `未找到登录号 ${data.query}，请核对后再做同源分析。`);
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

  // 741 蛋白库 BLASTP
  let poplar741 = [];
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

  // 拟南芥 TAIR10 蛋白库 BLASTP；失败不阻断 741 结果。
  let arabidopsis = [];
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

  if (!poplar741.length && !arabidopsis.length) {
    warnings.push('两个蛋白库在当前 E 值 / 目标数下均未命中，请放宽 E 值或检查输入序列。');
  }

  return {
    ok: true,
    query,
    poplar741,
    arabidopsis,
    summary: { poplar741Count: poplar741.length, arabidopsisCount: arabidopsis.length },
    notes,
    warnings
  };
}

module.exports = { analyze };
