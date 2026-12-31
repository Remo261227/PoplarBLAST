'use strict';
// Cas9 target / adapter primer design, ported from rxy-cas9-primer v2.0.
// Rules: pYLCRISPR/Cas9-DH/B (dicot), 19-bp / 20-bp pools ranked separately,
// canonical NGG PAM only in off-target summaries.
// Off-target summarization: only NGG PAM sites are counted.
// PAM NGG, exclude NGGG / TTTT / GC outside 30-80%, prefer 19-bp pool and
// sites close to ATG. Off-target screening uses BLAST-short + Doench 2016 CFD.

const PROMOTER_PLANS = {
  1: ['AtU3b'],
  2: ['AtU3b', 'AtU6-1'],
  3: ['AtU3b', 'AtU6-1', 'AtU6-29'],
  4: ['AtU3b', 'AtU3d', 'AtU6-1', 'AtU6-29'],
  5: ['AtU3b', 'AtU3b', 'AtU3d', 'AtU6-1', 'AtU6-29'],
  6: ['AtU3b', 'AtU3b', 'AtU3d', 'AtU3d', 'AtU6-1', 'AtU6-29'],
  7: ['AtU3b', 'AtU3b', 'AtU3d', 'AtU3d', 'AtU6-1', 'AtU6-1', 'AtU6-29'],
  8: ['AtU3b', 'AtU3b', 'AtU3d', 'AtU3d', 'AtU6-1', 'AtU6-1', 'AtU6-29', 'AtU6-29']
};
const PROMOTER_TSS = { 'AtU3b': 'A', 'AtU3d': 'A', 'AtU6-1': 'G', 'AtU6-29': 'G' };
const PROMOTER_OVERHANG = { 'AtU3b': 'GTC', 'AtU3d': 'GTC', 'AtU6-1': 'ATT', 'AtU6-29': 'ATT' };
const SECOND_ROUND = {
  1: { u: ['Uctcg-B1\'', 'TTCAGAggtctcTctcgCACTGGAATCGGCAGCAAAGG'], r: ['gRctga-B2', 'AGCGTGggtctcGtcagGGTCCATCCACTCCAAGCTC'] },
  2: { u: ['Uctga-B2\'', 'TTCAGAggtctcTctgaCACTGGAATCGGCAGCAAAGG'], r: ['gRaaga-B3', 'AGCGTGggtctcGtcttGGTCCATCCACTCCAAGCTC'] },
  3: { u: ['Uaaga-B3\'', 'TTCAGAggtctcTaagaCACTGGAATCGGCAGCAAAGG'], r: ['gRgact-B4', 'AGCGTGggtctcGagtcGGTCCATCCACTCCAAGCTC'] },
  4: { u: ['Ugact-B4\'', 'TTCAGAggtctcTgactCACTGGAATCGGCAGCAAAGG'], r: ['gRggac-B5', 'AGCGTGggtctcGgtccGGTCCATCCACTCCAAGCTC'] },
  5: { u: ['Uggac-B5\'', 'TTCAGAggtctcTggacCACTGGAATCGGCAGCAAAGG'], r: ['gRtctg-B6', 'AGCGTGggtctcGcagaGGTCCATCCACTCCAAGCTC'] },
  6: { u: ['Utctg-B6\'', 'TTCAGAggtctcTtctgCACTGGAATCGGCAGCAAAGG'], r: ['gRaggt-B7', 'AGCGTGggtctcGacctGGTCCATCCACTCCAAGCTC'] },
  7: { u: ['Uaggt-B7\'', 'TTCAGAggtctcTaggtCACTGGAATCGGCAGCAAAGG'], r: ['gRcgct-B8', 'AGCGTGggtctcGagcgGGTCCATCCACTCCAAGCTC'] },
  8: { u: ['Ucgct-B8\'', 'TTCAGAggtctcTcgctCACTGGAATCGGCAGCAAAGG'], r: [null, null] }
};
const BL_PRIMER = ['gRcggt-BL', 'AGCGTGggtctcGaccgGGTCCATCCACTCCAAGCTC'];
const UNIVERSAL_F = ['U-F', 'CTCCGTTTTACCTGTGGAATCG'];
const UNIVERSAL_R = ['gRNA-R', 'CGGAGGAAAATTCCATCCAC'];
const SP1 = ['SP1', 'CCCGACATAGATGCAATAACTTC'];
const SP3 = ['SP3', 'GTCGTGCTCCACATGTTGACCG'];
const COMP = { A: 'T', C: 'G', G: 'C', T: 'A', U: 'A', N: 'N', R: 'Y', Y: 'R', S: 'S', W: 'W', K: 'M', M: 'K', B: 'V', D: 'H', H: 'D', V: 'B' };

function rc(seq) {
  let out = '';
  const s = String(seq || '').toUpperCase();
  for (let i = s.length - 1; i >= 0; i--) out += COMP[s[i]] || 'N';
  return out;
}
function gcPct(seq) {
  const s = String(seq || '').toUpperCase();
  let n = 0;
  for (const c of s) if (c === 'G' || c === 'C') n++;
  return Math.round(1000 * n / Math.max(1, s.length)) / 10;
}
function gcHeuristic(seq) {
  return Math.round(Math.max(0, 1 - Math.abs(gcPct(seq) - 50) / 50) * 1000) / 1000;
}
function ontargetHeuristic(seq) {
  const tail = seq && /[GC]$/.test(seq) ? 1.0 : 0.5;
  return Math.round((0.7 * gcHeuristic(seq) + 0.3 * tail) * 1000) / 1000;
}
function maxTRun(seq) {
  let max = 0, cur = 0;
  for (const c of seq) { if (c === 'T') { cur++; if (cur > max) max = cur; } else cur = 0; }
  return max;
}
function promotersTssMatch(base) {
  return ['AtU3b', 'AtU3d', 'AtU6-1', 'AtU6-29'].filter(p => PROMOTER_TSS[p] === base);
}
function promotersCompatible(c) {
  if (c.targetLen === 19) return promotersTssMatch(c.first);
  return ['AtU3b', 'AtU3d', 'AtU6-1', 'AtU6-29'].filter(p => PROMOTER_TSS[p] !== c.first);
}
function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  arr.forEach((v, i) => {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) out.push([v, ...p]);
  });
  return out;
}
function combinations(n, k) {
  const out = [];
  const cur = [];
  const walk = (start) => {
    if (cur.length === k) { out.push(cur.slice()); return; }
    for (let i = start; i < n; i++) { cur.push(i); walk(i + 1); cur.pop(); }
  };
  walk(0);
  return out;
}
function collectCandidates(seqRaw, opts = {}) {
  const seq = String(seqRaw || '').toUpperCase();
  const n = seq.length;
  const minGC = opts.minGC ?? 30, maxGC = opts.maxGC ?? 80;
  const atgPos = opts.atgPos ?? 1;
  const pools = { '19bp': [], '20bp': [] };
  const skipped = { nggg: 0, t4: 0, gc: 0, intron: 0, n: 0 };

  function baseSite(strand, start0, site20, pam, cutBoundary0, skipNggg) {
    if (site20.includes('N') || pam.includes('N')) { skipped.n++; return null; }
    if (skipNggg) { skipped.nggg++; return null; }
    if (site20.includes('TTTT')) { skipped.t4++; return null; }
    return {
      strand, start0, end0: start0 + 20, start1: start0 + 1, end1: start0 + 20,
      cutBoundary0, cutAfter1: cutBoundary0, site20, pam, first: site20[0],
      exon: 'yes', atgPos, distToAtgBp: Math.abs(cutBoundary0 - (atgPos - 1))
    };
  }
  function addPoolCandidate(site, pool) {
    const targetLen = pool === '19bp' ? 19 : 20;
    const target = targetLen === 19 ? site.site20.slice(1) : site.site20;
    const gc = gcPct(target);
    if (gc < minGC || gc > maxGC) { skipped.gc++; return; }
    const c = {
      ...site, pool, targetLen, target, gc, tRun: maxTRun(target),
      tssMatchedPromoters: promotersTssMatch(site.first).join(';'),
      tssCompatiblePromoters: '',
      ontargetHeuristic: ontargetHeuristic(target),
      gcHeuristic: gcHeuristic(target),
      cfdMax: null, cfdSum: null, offtargetLe3mm: null, offtargetSiteRatePct: null,
      ontargetHits: null, offtarget1mm: null, offtarget2mm: null, offtarget3mm: null,
      homologCount: null, homologGenes: [], ontargetLoci: null
    };
    c.tssCompatiblePromoters = promotersCompatible(c).join(';');
    c.candId = `${pool}|${c.strand}|${c.start0}|${targetLen}`;
    pools[pool].push(c);
  }

  // plus strand: NGG at i+20..i+22
  for (let i = 0; i + 23 <= n; i++) {
    const pam = seq.slice(i + 20, i + 23);
    if (!/^[ACGT]GG$/.test(pam)) continue;
    const nextBase = i + 23 < n ? seq[i + 23] : '';
    const site = baseSite('+', i, seq.slice(i, i + 20), pam, i + 17, nextBase === 'G');
    if (!site) continue;
    if (site.first === 'A' || site.first === 'G') addPoolCandidate(site, '19bp');
    addPoolCandidate(site, '20bp');
  }
  // minus strand: CCN on plus strand; guide = rc(20 nt), PAM = rc(CCN)
  for (let j = 0; j + 23 <= n; j++) {
    const pamPlus = seq.slice(j, j + 3);
    if (pamPlus.slice(0, 2) !== 'CC') continue;
    const pam = rc(pamPlus);
    if (!/^[ACGT]GG$/.test(pam)) continue;
    const prevBase = j - 1 >= 0 ? seq[j - 1] : '';
    const start0 = j + 3;
    if (start0 + 20 > n) continue;
    const site = baseSite('-', start0, rc(seq.slice(start0, start0 + 20)), pam, j + 6, prevBase === 'C');
    if (!site) continue;
    if (site.first === 'A' || site.first === 'G') addPoolCandidate(site, '19bp');
    addPoolCandidate(site, '20bp');
  }
  for (const pool of Object.keys(pools)) {
    const seen = new Set(), uniq = [];
    for (const c of pools[pool]) {
      const key = `${c.strand}|${c.start0}|${c.target}`;
      if (seen.has(key)) continue;
      seen.add(key); uniq.push(c);
    }
    uniq.sort((a, b) => a.distToAtgBp - b.distToAtgBp || b.ontargetHeuristic - a.ontargetHeuristic || a.start0 - b.start0 || a.strand.localeCompare(b.strand));
    uniq.forEach((c, i) => { c.rankInPool = i + 1; c.selected = false; });
    pools[pool] = uniq;
  }
  return { pools, skipped, atgPos };
}
function canEmbed(targets, promoters) {
  const nSlots = promoters.length, m = targets.length;
  if (m > nSlots) return false;
  const idx = targets.map((_, i) => i);
  for (const slots of combinations(nSlots, m)) {
    for (const perm of permutations(idx)) {
      let ok = true;
      perm.forEach((ti, k) => {
        const prom = promoters[slots[k]], c = targets[ti];
        const good = c.targetLen === 19 ? PROMOTER_TSS[prom] === c.first : PROMOTER_TSS[prom] !== c.first;
        if (!good) ok = false;
      });
      if (ok) return true;
    }
  }
  return false;
}
function bestAssignment(targets, promoters) {
  const n = targets.length;
  const idx = targets.map((_, i) => i);
  let bestPerm = null, bestCompat = -1, bestDisp = Infinity;
  for (const perm of permutations(idx)) {
    let compat = 0, disp = 0;
    perm.forEach((ti, slot) => {
      const prom = promoters[slot], c = targets[ti];
      const good = c.targetLen === 19 ? PROMOTER_TSS[prom] === c.first : PROMOTER_TSS[prom] !== c.first;
      if (good) compat++;
      disp += Math.abs(ti - slot);
    });
    if (compat > bestCompat || (compat === bestCompat && disp < bestDisp)) {
      bestCompat = compat; bestDisp = disp; bestPerm = perm.slice();
    }
  }
  return { perm: bestPerm || idx, compat: bestCompat, disp: bestDisp };
}
// 少选靶点时，不能直接截取完整启动子方案的前 n 个槽位；应枚举 n 槽子集，
// 优先选 TSS 兼容数最高的子集（同分取槽位下标和最小，再取分配位移最小）。
function bestPlanAssignment(targets, plan) {
  const m = targets.length;
  let best = null;
  for (const slots of combinations(plan.length, m)) {
    const promoters = slots.map(i => plan[i]);
    const r = bestAssignment(targets, promoters);
    const slotCost = slots.reduce((a, b) => a + b, 0);
    if (!best || r.compat > best.compat
      || (r.compat === best.compat && slotCost < best.slotCost)
      || (r.compat === best.compat && slotCost === best.slotCost && r.disp < best.disp)) {
      best = { slots, promoters, perm: r.perm, compat: r.compat, disp: r.disp, slotCost };
    }
  }
  return best || { slots: [], promoters: [], perm: targets.map((_, i) => i), compat: 0, disp: Infinity, slotCost: 0 };
}
function pickTargets(pools, k, minSpacing, promoters) {
  const picked = [];
  for (const poolName of ['19bp', '20bp']) {
    for (const c of pools[poolName]) {
      if (picked.length >= k) break;
      if (picked.some(p => Math.abs(p.cutBoundary0 - c.cutBoundary0) < minSpacing)) continue;
      const trial = picked.concat([c]);
      if (canEmbed(trial, promoters)) picked.push(c);
    }
  }
  return picked;
}
function adapterPrimers(target, targetLen, promoter) {
  const tss = PROMOTER_TSS[promoter], over = PROMOTER_OVERHANG[promoter];
  return {
    f: over + tss + target,
    r: 'AAAC' + rc(target),
    guide: tss + target,
    guideLen: (tss + target).length,
    targetLen
  };
}
function cassettePairs(n) {
  if (!PROMOTER_PLANS[n]) throw new Error('本手册只给出 1–8 个靶点的启动子排列。');
  const pairs = [];
  for (let i = 1; i <= n; i++) {
    let uName = SECOND_ROUND[i].u[0], uSeq = SECOND_ROUND[i].u[1];
    let rName = SECOND_ROUND[i].r[0], rSeq = SECOND_ROUND[i].r[1];
    if (i === n) { rName = BL_PRIMER[0]; rSeq = BL_PRIMER[1]; }
    pairs.push({ index: i, uName, uSeq, rName, rSeq });
  }
  return pairs;
}
function sanitizeGene(s) {
  return String(s || 'Gene').trim().replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 60) || 'Gene';
}
function design(seqRaw, opts = {}) {
  const seq = String(seqRaw || '').toUpperCase();
  if (!/^[ACGT]+$/.test(seq)) throw new Error('Cas9 设计需要仅含 A/T/C/G 的 CDS 序列。');
  const gene = sanitizeGene(opts.gene || 'Gene');
  const k = Number(opts.targets ?? 3);
  if (!Number.isInteger(k) || k < 1 || k > 4) throw new Error('靶点数需为 1–4（技能建议 2–4，默认 3）。');
  const minGC = opts.minGC ?? 30, maxGC = opts.maxGC ?? 80, minSpacing = opts.minSpacing ?? 30;
  const atgPos = opts.atgPos ?? 1;
  const { pools, skipped } = collectCandidates(seq, { minGC, maxGC, atgPos });
  if (!pools['19bp'].length && !pools['20bp'].length) {
    throw new Error('没有候选靶点通过筛选：请检查 CDS 方向/长度、GC 限制。跳过统计：' + JSON.stringify(skipped));
  }
  const picked = pickTargets(pools, k, minSpacing, PROMOTER_PLANS[k]);
  if (!picked.length) throw new Error('没有满足间距与启动子兼容规则的候选靶点。');
  const warnings = [];
  if (picked.length < k) warnings.push(`只选到 ${picked.length} 个满足间距/启动子兼容的候选（要求 ${k} 个）；可减小最小切点间距或增加序列范围。`);
  const n = picked.length;
  const planAssignment = bestPlanAssignment(picked, PROMOTER_PLANS[k]);
  const promoters = planAssignment.promoters;
  const { perm, compat } = planAssignment;
  if (compat < n) warnings.push(`有 ${n - compat} 个靶点无法与启动子 TSS 规则完全兼容，请人工检查。`);
  const targets = [];
  perm.forEach((ti, slot) => {
    const c = { ...picked[ti] };
    const targetId = 'T' + (slot + 1);
    const promoter = promoters[slot];
    const ap = adapterPrimers(c.target, c.targetLen, promoter);
    const dup = promoters.filter(p => p === promoter).length > 1;
    c.targetId = targetId;
    c.promoter = promoter;
    c.adapterF = ap.f;
    c.adapterR = ap.r;
    c.transcribedGuide = ap.guide;
    c.guideLen = ap.guideLen;
    c.tssMatch = c.targetLen === 19;
    c.adapterFName = `Cas-${gene}-${dup ? `T${slot + 1}-` : ''}${promoter}-F`;
    c.adapterRName = `Cas-${gene}-${dup ? `T${slot + 1}-` : ''}${promoter}-R`;
    c.label = `T${slot + 1} · ${promoter} · ${c.pool}`;
    targets.push(c);
  });
  const pickedIds = new Set(targets.map(t => t.candId));
  for (const pool of ['19bp', '20bp']) pools[pool].forEach(c => { c.selected = pickedIds.has(c.candId); });

  const primerRows = [];
  for (const t of targets) {
    primerRows.push({ category: '接头oligo(F)', targetId: t.targetId, name: t.adapterFName, seq: t.adapterF, length: t.adapterF.length, gc: gcPct(t.adapterF), note: `${t.promoter} ${t.pool} 靶点接头正向；TSS匹配=${t.tssMatch ? '是' : '否(20nt核心+TSS)'}` });
    primerRows.push({ category: '接头oligo(R)', targetId: t.targetId, name: t.adapterRName, seq: t.adapterR, length: t.adapterR.length, gc: gcPct(t.adapterR), note: `${t.promoter} ${t.pool} 靶点接头反向；与F退火成双链` });
  }
  primerRows.push({ category: '一轮PCR(通用)', targetId: '-', name: UNIVERSAL_F[0], seq: UNIVERSAL_F[1], length: UNIVERSAL_F[1].length, gc: gcPct(UNIVERSAL_F[1]), note: '所有 gRNA 表达盒第一轮扩增正向' });
  primerRows.push({ category: '一轮PCR(通用)', targetId: '-', name: UNIVERSAL_R[0], seq: UNIVERSAL_R[1], length: UNIVERSAL_R[1].length, gc: gcPct(UNIVERSAL_R[1]), note: '所有 gRNA 表达盒第一轮扩增反向' });
  for (const p of cassettePairs(n)) {
    primerRows.push({ category: '二轮PCR', targetId: `T${p.index}`, name: p.uName, seq: p.uSeq, length: p.uSeq.length, gc: gcPct(p.uSeq), note: `第 ${p.index} 个表达盒上游引物（位置特异）` });
    primerRows.push({ category: '二轮PCR', targetId: `T${p.index}`, name: p.rName, seq: p.rSeq, length: p.rSeq.length, gc: gcPct(p.rSeq), note: `第 ${p.index} 个表达盒下游引物${p.index === n ? '（末端 BL）' : ''}` });
  }
  primerRows.push({ category: '菌检/测序', targetId: '-', name: SP1[0], seq: SP1[1], length: SP1[1].length, gc: gcPct(SP1[1]), note: '阳性克隆菌液PCR/测序（与 SP3 配对约 1500 bp）' });
  primerRows.push({ category: '菌检/测序', targetId: '-', name: SP3[0], seq: SP3[1], length: SP3[1].length, gc: gcPct(SP3[1]), note: '阳性克隆菌液PCR/测序（与 SP1 配对）' });

  return {
    gene, seqLength: seq.length, atgPos, targetRequested: k, targetCount: n,
    promoterPlan: promoters, warnings, skipped,
    pools: { '19bp': pools['19bp'], '20bp': pools['20bp'] },
    targets, primerRows,
    params: { minGC, maxGC, minSpacing }
  };
}
function buildOfftargetQueries(targets) {
  const lines = [], map = {};
  for (const t of targets) {
    for (const pam of ['AGG', 'CGG', 'GGG', 'TGG']) {
      const qid = `${t.targetId}__${pam}`;
      map[qid] = t.targetId;
      lines.push(`>${qid}\n${t.site20}${pam}`);
    }
  }
  return { fasta: lines.join('\n') + '\n', map };
}
function cfdScore(wt20, off20, offPam3, tables) {
  const wt = wt20.toUpperCase().replaceAll('T', 'U');
  const sg = off20.toUpperCase().replaceAll('T', 'U');
  let score = 1.0;
  for (let i = 0; i < Math.min(wt.length, sg.length); i++) {
    if (wt[i] !== sg[i]) {
      const key = 'r' + wt[i] + ':d' + (COMP[sg[i]] || 'N') + ',' + (i + 1);
      score *= tables.mismatch[key] ?? 0;
    }
  }
  const pamKey = offPam3.toUpperCase().slice(1, 3);
  score *= tables.pam[pamKey] ?? 0;
  return Math.round(score * 1e6) / 1e6;
}
function summarizeOfftargets(out, targets, tables, geneLookup) {
  const map = {};
  for (const t of targets) for (const pam of ['AGG', 'CGG', 'GGG', 'TGG']) map[`${t.targetId}__${pam}`] = t.targetId;
  const byId = new Map(targets.map(t => [t.targetId, t]));
  const hits = [], seen = new Set();
  for (const line of String(out || '').split('\n')) {
    if (!line.trim()) continue;
    const c = line.split('\t');
    if (c.length < 15) continue;
    const pident = Number(c[2]), alen = Number(c[3]), evalue = Number(c[10]);
    const qstart = Number(c[6]), qend = Number(c[7]);
    if (!(alen >= 15 && pident >= 70 && evalue <= 10 && qstart === 1 && qend === 23)) continue;
    const tid = map[c[0]];
    const t = byId.get(tid);
    if (!t) continue;
    const qseq = c[13].toUpperCase(), sseq = c[14].toUpperCase();
    if (qseq.includes('-') || sseq.includes('-') || sseq.length !== 23) continue;
    const off20 = sseq.slice(0, 20), offPam = sseq.slice(20, 23);
    // Only canonical NGG PAM sites (A/C/G/T + GG) are counted. BLAST can return
    // non-NGG PAM alignments because of mismatches; those must not enter on/off counts.
    if (!/^[ACGT]GG$/.test(offPam)) continue;
    let mm = 0;
    for (let i = 0; i < 20; i++) if (t.site20[i] !== off20[i]) mm++;
    const isOn = mm === 0;
    let cfd = null;
    if (isOn) cfd = 1.0;
    else {
      if (mm > 3) continue;
      cfd = cfdScore(t.site20, off20, offPam, tables);
    }
    const sstart = Number(c[8]), send = Number(c[9]);
    const dkey = [tid, c[1], sstart, send, off20, offPam].join('|');
    if (seen.has(dkey)) continue;
    seen.add(dkey);
    const hit = { tid, sseqid: c[1], sstrand: c[12], sstart, send, off20, offPam, mm, cfd, isOn };
    hits.push(hit);
  }
  for (const t of targets) {
    const rows = hits.filter(h => h.tid === t.targetId);
    const onHits = rows.filter(h => h.isOn);
    const offs = rows.filter(h => !h.isOn);
    const vals = offs.map(h => h.cfd).filter(Number.isFinite);
    t.ontargetHits = onHits.length;
    t.ontargetLoci = onHits.length;
    t.offtarget1mm = offs.filter(r => r.mm === 1).length;
    t.offtarget2mm = offs.filter(r => r.mm === 2).length;
    t.offtarget3mm = offs.filter(r => r.mm === 3).length;
    t.offtargetLe3mm = offs.length;
    t.cfdMax = vals.length ? Math.round(Math.max(...vals) * 1e6) / 1e6 : 0;
    t.cfdSum = offs.length ? Math.round(vals.reduce((a, b) => a + b, 0) * 1e6) / 1e6 : 0;
    const denom = onHits.length + offs.length;
    t.offtargetSiteRatePct = denom ? Math.round(1000 * offs.length / denom) / 10 : null;
    const genes = new Map();
    if (geneLookup) {
      for (const h of onHits) {
        const lo = Math.min(h.sstart, h.send), hi = Math.max(h.sstart, h.send);
        for (const g of geneLookup(h.sseqid, lo, hi) || []) {
          if (!genes.has(g.name)) genes.set(g.name, { name: g.name, acc: g.acc, chr: g.chr, lo: g.lo, hi: g.hi, strand: g.strand });
        }
      }
    }
    t.homologCount = genes.size;
    t.homologGenes = Array.from(genes.values());
  }
  return hits;
}
module.exports = {
  PROMOTER_PLANS, PROMOTER_TSS, PROMOTER_OVERHANG, design, collectCandidates,
  cfdScore, buildOfftargetQueries, summarizeOfftargets, rc, gcPct, ontargetHeuristic
};
