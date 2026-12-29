'use strict';
// PoplarBLAST v1.4.0 DEG 热图数据模块
// 从本地 genes.sqlite 的 ptr_gene / ptr_alias / ptr_deg / ptr_dataset 读取差异表达记录，
// 组装 行=基因、列=数据集×比较（contrast）的 log2FC 矩阵；全程离线，不联网。
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const MAX_GENES = 100;
const DEFAULT_MAX_COLS = 60;

function openGenes(engine) {
  return new DatabaseSync(path.join(engine.refs, 'genes.sqlite'), { readOnly: true });
}

function tableExists(sql, name) {
  try {
    return !!sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  } catch {
    return false;
  }
}

function normalize(s) {
  return String(s || '').trim();
}

// 把输入的登录号 / 别名 / 简写解析为本地 base 基因；找不到的记入 missing。
// 解析顺序：ptr_gene 精确名 → ptr_alias 别名 → transcript 精确 id →
// engine.lookup（含简写 001g473200 / 001g473200.1 及歧义候选）→ normalizePotri 兜底。
function resolveBases(sql, engine, queries) {
  const hasAlias = tableExists(sql, 'ptr_alias');
  const hasTx = tableExists(sql, 'transcript');
  const geneStmt = sql.prepare('SELECT gene FROM ptr_gene WHERE gene=? COLLATE NOCASE LIMIT 1');
  const aliasStmt = hasAlias
    ? sql.prepare('SELECT target, kind FROM ptr_alias WHERE q=? COLLATE NOCASE LIMIT 1')
    : null;
  const txStmt = hasTx
    ? sql.prepare('SELECT gene FROM transcript WHERE id=? LIMIT 1')
    : null;

  const genes = [];
  const missing = [];
  const seen = new Set();
  const seenBase = new Set();

  for (const raw of queries) {
    const q = normalize(raw);
    if (!q || seen.has(q)) continue;
    seen.add(q);
    if (genes.length >= MAX_GENES) {
      missing.push({ query: q, reason: `超过最多 ${MAX_GENES} 个基因上限` });
      continue;
    }
    let base = null;
    const g = geneStmt.get(q);
    if (g) {
      base = g.gene;
    } else if (aliasStmt) {
      const a = aliasStmt.get(q);
      if (a) {
        if (a.kind === 'gene') {
          base = a.target;
        } else if (txStmt) {
          const tx = txStmt.get(a.target);
          base = tx ? tx.gene : a.target;
        } else {
          base = a.target;
        }
      }
    }

    // 简写 / 别名 / 歧义候选回退：交给引擎 lookup。
    if (!base && engine && typeof engine.lookup === 'function') {
      try {
        const r = engine.lookup(q);
        if (r && r.found) {
          base = r.gene;
        } else if (r && r.ambiguous && Array.isArray(r.suggestions)) {
          const geneSug = r.suggestions.find(s => s.kind === 'gene');
          const txSug = r.suggestions.find(s => s.kind === 'transcript');
          if (geneSug) base = geneSug.value;
          else if (txSug) base = txSug.value.replace(/\.\d+$/, '');
        }
      } catch {
        /* 继续走 normalize 兜底 */
      }
    }

    // 最后兜底：复用引擎自带的简写解析规则（001g473200 / 001g473200.1 / 001g4732001）。
    if (!base && engine && typeof engine.normalizePotri === 'function') {
      const p = engine.normalizePotri(q);
      if (p) base = p.gene;
    }

    // 解析出的候选必须在 ptr_gene 中确认存在，否则记为 missing。
    const confirm = base ? geneStmt.get(base) : null;
    if (confirm) {
      if (seenBase.has(confirm.gene)) continue;
      seenBase.add(confirm.gene);
      genes.push({ query: q, base: confirm.gene, label: confirm.gene, found: true });
    } else {
      missing.push({ query: q, reason: '未在本地基因注释 / 别名表中匹配到' });
    }
  }
  return { genes, missing };
}

// 生成热图 log2FC 矩阵。data: {genes:[...], dataset?, maxCols?, maxMissing?}
function buildMatrix(engine, data = {}) {
  const empty = { genes: [], cols: [], rows: [], rowLabels: [], colLabels: [], missing: [], truncated: false, notes: [] };
  if (!engine || !engine.refs) return { ok: false, error: '引擎引用路径缺失。', ...empty };

  const maxCols = Number.isFinite(data.maxCols) && data.maxCols > 0 ? data.maxCols : DEFAULT_MAX_COLS;
  const sql = openGenes(engine);
  try {
    if (!tableExists(sql, 'ptr_gene') || !tableExists(sql, 'ptr_deg')) {
      return {
        ok: false,
        error: '本地基因注释 / DEG 表尚未就绪（缺少 ptr_gene 或 ptr_deg），暂不能生成热图矩阵。',
        ...empty
      };
    }

    const { genes, missing } = resolveBases(sql, engine, Array.isArray(data.genes) ? data.genes : []);
    if (!genes.length) {
      return { ok: false, error: '未在本地基因注释中匹配到任何输入基因。', genes, missing, ...{ cols: [], rows: [], rowLabels: [], colLabels: [], truncated: false, notes: [] } };
    }

    const bases = genes.map(g => g.base);
    const placeholders = bases.map(() => '?').join(',');
    let rows;
    if (data.dataset) {
      rows = sql.prepare(
        `SELECT base, dataset, contrast_id, treatment, duration, tissue, comparison, log2fc, direction
         FROM ptr_deg WHERE base IN (${placeholders}) AND dataset=?`
      ).all(...bases, data.dataset);
    } else {
      rows = sql.prepare(
        `SELECT base, dataset, contrast_id, treatment, duration, tissue, comparison, log2fc, direction
         FROM ptr_deg WHERE base IN (${placeholders})`
      ).all(...bases);
    }

    if (!rows.length) {
      return {
        ok: false,
        error: '所选基因 / 数据集在 ptr_deg 表中没有差异表达记录。',
        genes, missing, cols: [], rows: [], rowLabels: [], colLabels: [], truncated: false,
        notes: ['本地 ptr_deg 表无匹配记录。']
      };
    }

    // 按 dataset + contrast_id 分组为列。
    const colMap = new Map();
    for (const r of rows) {
      const key = `${r.dataset}|${r.contrast_id}`;
      if (!colMap.has(key)) {
        colMap.set(key, {
          key,
          dataset: r.dataset,
          contrastId: r.contrast_id,
          comparison: r.comparison || '',
          treatment: r.treatment || '',
          duration: r.duration || '',
          tissue: r.tissue || ''
        });
      }
    }
    let cols = [...colMap.values()].sort((a, b) =>
      a.dataset.localeCompare(b.dataset) || String(a.contrastId).localeCompare(String(b.contrastId))
    );
    for (const c of cols) {
      c.label = c.comparison ? `${c.dataset} · ${c.comparison}` : `${c.dataset} · ${c.contrastId}`;
    }

    // base|colKey -> log2fc；同一基因同一比较多条记录时取第一条。
    const valueMap = new Map();
    for (const r of rows) {
      const key = `${r.dataset}|${r.contrast_id}`;
      const k = `${r.base}|${key}`;
      if (!valueMap.has(k)) {
        const v = Number(r.log2fc);
        valueMap.set(k, Number.isFinite(v) ? v : null);
      }
    }

    // 列数超限时，按每列数据点数量保留前 maxCols 列，保持原有排序。
    let truncated = false;
    if (cols.length > maxCols) {
      const score = new Map();
      for (const c of cols) {
        let n = 0;
        for (const g of genes) {
          if (valueMap.has(`${g.base}|${c.key}`)) n += 1;
        }
        score.set(c.key, n);
      }
      const keep = new Set(
        [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxCols).map(x => x[0])
      );
      cols = cols.filter(c => keep.has(c.key));
      truncated = true;
    }

    const rowsOut = genes.map(g => ({
      base: g.base,
      label: g.label,
      values: cols.map(c => {
        const v = valueMap.get(`${g.base}|${c.key}`);
        return v === undefined ? null : v;
      })
    }));

    // 汇总本次涉及数据集的物种信息（表不存在或无记录时容错跳过）
    let speciesNote = '';
    if (tableExists(sql, 'ptr_dataset')) {
      try {
        const dsList = [...new Set(cols.map(c => c.dataset))];
        const dsStmt = sql.prepare('SELECT species FROM ptr_dataset WHERE dataset=? LIMIT 1');
        const sp = dsList.map(k => { const r = dsStmt.get(k); return r && r.species ? `${k}（${r.species}）` : null; }).filter(Boolean);
        if (sp.length) speciesNote = '涉及数据集：' + sp.join('；') + '。';
      } catch { /* 容错：物种信息不可用时跳过 */ }
    }

    const notes = [
      '矩阵值来自 ptr_deg 差异表达统计的 log2FC，不是统一来源的原始表达量矩阵；不同数据集 / 列可能涉及不同物种、材料、处理与实验设计。' + (speciesNote || ''),
      '无 DEG 记录的单元格（null / 灰色）只代表本地 ptr_deg 未收录该基因在该比较下的差异表达记录，可能是未达显著阈值、未检测到或未映射，不能直接解释为“不表达”。',
      '数据缺口：ptr_deg 中有 4,770 个未映射到 ptr_gene 的基因标识（对应 8,933 行差异表达记录），属源数据既有缺口，未纳入本检索表，也未做补造。',
      'DEG 记录来自本地 ptr_deg 表，显著阈值以各数据集 note 为准。'
    ];
    if (truncated) {
      notes.push(`列数超过上限 ${maxCols}，已按数据点数量保留前 ${maxCols} 列（truncated=true）。`);
    }

    return {
      ok: true,
      genes,
      cols,
      rows: rowsOut,
      rowLabels: rowsOut.map(r => r.label),
      colLabels: cols.map(c => c.label),
      missing,
      truncated,
      notes
    };
  } finally {
    sql.close();
  }
}

// 列出全部 DEG 数据集。
function listDatasets(engine) {
  if (!engine || !engine.refs) return { ok: false, error: '引擎引用路径缺失。', datasets: [] };
  const sql = openGenes(engine);
  try {
    if (!tableExists(sql, 'ptr_dataset')) {
      return { ok: false, error: 'ptr_dataset 表不存在。', datasets: [] };
    }
    const datasets = sql.prepare(
      'SELECT dataset, title, species, method, platform, n_contrast, n_deg, n_gene, note FROM ptr_dataset ORDER BY dataset'
    ).all();
    const contrastCounts = {};
    if (tableExists(sql, 'ptr_deg')) {
      const cc = sql.prepare('SELECT dataset, COUNT(DISTINCT contrast_id) c FROM ptr_deg GROUP BY dataset').all();
      for (const x of cc) contrastCounts[x.dataset] = x.c;
    }
    return { ok: true, datasets, contrastCounts };
  } finally {
    sql.close();
  }
}

// Each gene is represented by its largest |log2FC| across all contrasts.
// Resolve ties consistently; only then rank genes and apply the limit.
function selectTopGeneRows(sql,dataset,limit){
  return sql.prepare(`
    WITH ranked AS (
      SELECT base, contrast_id, comparison, log2fc, padj, direction,
             ABS(CAST(log2fc AS REAL)) AS magnitude,
             ROW_NUMBER() OVER (
               PARTITION BY base
               ORDER BY ABS(CAST(log2fc AS REAL)) DESC, contrast_id, log2fc, padj, comparison, direction
             ) AS within_gene
      FROM ptr_deg
      WHERE dataset=? AND base IS NOT NULL AND TRIM(base)<>'' AND log2fc IS NOT NULL
    )
    SELECT base, contrast_id, comparison, log2fc, padj, direction
    FROM ranked WHERE within_gene=1 ORDER BY magnitude DESC, base LIMIT ?
  `).all(dataset,limit);
}

function topGenesForDataset(engine, data = {}) {
  const dataset = normalize(data.dataset);
  if (!engine || !engine.refs) return { ok: false, error: '引擎引用路径缺失。', genes: [] };
  if (!dataset) return { ok: false, error: '请提供 dataset。', genes: [] };
  const limit = Number.isInteger(data.limit) && data.limit > 0 ? Math.min(data.limit, 200) : 50;

  const sql = openGenes(engine);
  try {
    if (!tableExists(sql, 'ptr_deg')) return { ok: false, error: 'ptr_deg 表不存在。', genes: [] };
    const rows = selectTopGeneRows(sql,dataset,limit);
    const genes = rows.map(r => ({
      base: r.base,
      contrastId: r.contrast_id,
      comparison: r.comparison || '',
      log2fc: Number(r.log2fc),
      padj: r.padj,
      direction: r.direction || '',
      label: r.base
    }));
    return { ok: true, dataset, genes, ranking: '按不同基因取该数据集所有比较组中的最大 |log2FC| 排名' };
  } finally {
    sql.close();
  }
}

module.exports = { buildMatrix, listDatasets, topGenesForDataset, _internal: { selectTopGeneRows } };
