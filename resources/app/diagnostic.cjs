'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const os=require('node:os');
const {gzipSync}=require('node:zlib');
const {Blast,tools,expect,cleanup}=require('./engine.cjs');
const cas9lib=require('./cas9.cjs');
const cfdTables=require('./cfd.json');
const {dna,aa}=require('./samples.json');
async function diagnose(engine,signal,update,full=false){
 const log=[];
 const progress=message=>update(log.concat(message).join('\n'));
 const pass=message=>log.push('✓  '+message);
 try{
  progress('正在核对引擎文件和数据库…');
  engine.check();
  const cwd=engine.target('pt741').dir;
  for(const exe of (full?tools:['blastn'])){
   const {out}=await engine.execute(exe,['-version'],cwd,{signal});
   expect(out.includes('2.17.0+'),exe+' 的版本异常，请重新完整解压。');
  }
  pass('BLAST+ 2.17.0 及数据库文件');
  const cases=[
   ['pt741','blastn','GWHBJCQ00000008',47770,48009,'P.x_tomentosa12501','741 基因组核酸查询'],
   ['gm15','tblastn','CM031968.1',46572714,46572475,'Potom01G0350800','GM15 蛋白查询及负链提取'],
   ['ptr','blastn','CM009290.2',49651256,49651017,'Potri.001G473200','毛果杨基因组核酸查询'],
   ['pep','blastp','GWHPBJCQ000002',136,215,null,'741 蛋白库查询'],
   ['cds','blastn','GWHTBJCQ000002',406,645,null,'741 CDS 库查询'],
   ['pep','blastx','GWHPBJCQ000002',136,215,null,'核酸翻译查询']
  ];
  if(full)cases.push(['pt741','tblastn','GWHBJCQ00000008',47770,48009,'P.x_tomentosa12501','741 蛋白查询'],
   ['gm15','blastn','CM031968.1',46572714,46572475,'Potom01G0350800','GM15 核酸查询'],
   ['ptr','tblastn','CM009290.2',49651256,49651017,'Potri.001G473200','毛果杨蛋白查询'],
   ['cds','tblastn','GWHTBJCQ000002',406,645,null,'CDS 蛋白查询']);
  const params={evalue:1e-5,targets:25,hsps:10,filter:true};
  for(const [key,tool,id,from,to,gene,label] of cases){
   progress('正在验证'+label+'…');
   const seq=['blastp','tblastn'].includes(tool)?aa:dna;
   const {rows}=await engine.search({...params,key,tool,task:tool,sequences:[seq]},signal);
   const hit=rows.find(r=>r[1]===id&&+r[2]===100&&+r[6]===from&&+r[7]===to);
   expect(hit,label+'命中坐标未通过核对。');
   if(gene)expect(hit[20]?.some(s=>s[0]===gene),'基因注释未通过核对。');
   const {sequence}=await engine.extract({key,id,lo:Math.min(from,to),hi:Math.max(from,to),reverse:from>to},signal);
   expect(sequence===(key==='pep'?aa:dna),label+'提取序列与示例不符。');
   pass(label);
  }
  progress('正在验证毛果杨本地基因检索与默认转录本…');
  const gene=engine.lookup('Potri.001G473200');
  expect(gene.found&&gene.gene==='Potri.001G473200'&&gene.selectedId==='Potri.001G473200.1','毛果杨基因检索未通过核对。');
  expect(gene.transcript?.complete===true&&gene.transcript.cdsLen===1317&&gene.transcript.aaLen===438,'毛果杨默认转录本 CDS 不完整或长度异常。');
  expect(gene.transcript.cds.startsWith('ATG')&&gene.transcript.aa.startsWith('M'),'毛果杨默认转录本序列异常。');
  const shortTx=engine.lookup('Potri.T121000');
  expect(shortTx.found&&shortTx.transcripts.length>=1,'Potri.T 登录号检索未通过核对。');
  pass('毛果杨 Potri. 登录号检索与默认最长完整 CDS');
  progress('正在验证毛果杨结构域注释…');
  const dom=engine.domains({gene:'Potri.T121000'});
  expect(dom.found&&dom.domains.length>=2&&dom.domains.some(d=>d.name==='FRQ1')&&dom.domains.some(d=>d.name==='ZZ'),'毛果杨本地结构域注释未通过核对。');
  pass('毛果杨结构域注释（'+dom.domains.length+' 个结构域）');
  progress('正在验证结构域 isoform 区分…');
  const tx5=engine.lookup('Potri.001G004300.5');
  const dom5=engine.domains({gene:'Potri.001G004300',aa:tx5.transcript.aa});
  const dom3=engine.domains({gene:'Potri.001G004300'});
  expect(dom5.found&&dom5.protein==='KAI9400581.1'&&dom5.domains.some(d=>d.name==='Efp'),'结构域 isoform 精确匹配失败（.5/Efp）。');
  expect(dom3.found&&dom3.protein==='PNT51952.1'&&dom3.domains.some(d=>d.name==='PRK00529'),'结构域默认 isoform 未通过核对（.3/PRK00529）。');
  pass('结构域 isoform 区分（.5/Efp 与默认 .3/PRK00529）');
  progress('正在验证完整 CDS 自动翻译与 BLASTN+TBLASTN 双结果…');
  const {sequence:cdsSeq}=await engine.extract({key:'cds',id:'GWHTBJCQ000002',lo:1,hi:1308,reverse:false},signal);
  const {sequence:aaSeq}=await engine.extract({key:'pep',id:'GWHPBJCQ000002',lo:1,hi:435,reverse:false},signal);
  expect(cdsSeq.length===1308&&cdsSeq.startsWith('ATG')&&cdsSeq.endsWith('TAG')&&aaSeq.length===435,'完整 CDS 示例提取失败。');
  const pair=await engine.searchPair({...params,key:'ptr',task:'blastn',targets:10,hsps:10,sequences:[cdsSeq],aaQueries:[{index:0,aa:aaSeq}]},signal);
  expect(pair.nucleotide?.rows?.length>0&&pair.translated?.rows?.length>0,'BLASTN+TBLASTN 双结果为空。');
  expect(pair.map?.length===1&&pair.map[0]===0,'TBLASTN 查询编号映射异常。');
  expect(pair.translated.rows.some(r=>r[20]?.some(s=>s[0]==='Potri.001G473200')),'TBLASTN 未命中毛果杨同源基因。');
  pass('完整 CDS 自动翻译与 BLASTN+TBLASTN 双结果');
  progress('正在验证 Cas9 脱靶 NGG 过滤…');
  const site20='ACGTACGTACGTACGTACGT';
  const nggTarget={targetId:'T1',site20};
  const off1=site20.split('').map((c,i)=>i===1?(c==='A'?'C':'A'):c).join('');
  const off2=off1.split('').map((c,i)=>i===2?(c==='A'?'C':'A'):c).join('');
  const mkHit=(sseqid,off20,pam)=>['T1__AGG',sseqid,'100','23','0','0','1','23','1','23','1e-5','100','plus',site20+'AGG',off20+pam].join('\t');
  const nggHits=cas9lib.summarizeOfftargets([
   mkHit('chr1',site20,'AGG'),
   mkHit('chr2',off1,'TGG'),
   mkHit('chr3',off2,'CGG'),
   mkHit('chr4',off1,'AAG'),
   mkHit('chr5',site20,'AGA')
  ].join('\n'),[nggTarget],cfdTables);
  expect(nggTarget.ontargetHits===1&&nggTarget.offtarget1mm===1&&nggTarget.offtarget2mm===1&&nggTarget.offtarget3mm===0&&nggTarget.offtargetLe3mm===2,'Cas9 脱靶 NGG 过滤未通过核对。');
  expect(nggHits.length===3&&nggHits.every(h=>/^[ACGT]GG$/.test(h.offPam)),'Cas9 脱靶统计仍包含非 NGG PAM。');
  pass('Cas9 脱靶统计仅计入 NGG PAM');
  progress('正在验证 Cas9 毛果杨模板锁…');
  const ptrCheck=engine.cas9Check(gene.transcript.cds);
  expect(ptrCheck.ptr===true&&ptrCheck.gene==='Potri.001G473200','Cas9 毛果杨 CDS 精确识别失败。');
  let ptrBlocked=false;
  try{await engine.cas9({seq:gene.transcript.cds,gene:'PtrTest',targets:2,genome:'pt741'},signal)}
  catch(e){ptrBlocked=/毛果杨/.test(e.message)}
  expect(ptrBlocked,'Cas9 毛果杨模板锁未拒绝裸 CDS。');
  pass('Cas9 毛果杨模板锁（裸 CDS 精确识别并拒绝）');
  progress('正在验证 Cas9 靶点设计与脱靶初筛…');
  const cas=await engine.cas9({seq:cdsSeq,gene:'SelfTest',targets:2,genome:'pt741'},signal);
  expect(cas.targets.length===2&&cas.offtarget?.done===true,'Cas9 靶点设计或脱靶初筛失败。');
  expect(cas.targets.every(t=>/^[ACGT]GG$/.test(t.pam)),'Cas9 靶点出现非 NGG PAM。');
  expect(cas.targets.every(t=>typeof t.ontargetHeuristic==='number'&&t.cfdMax!=null&&t.cfdSum!=null&&t.offtargetSiteRatePct!=null&&t.homologCount>=1),'Cas9 靶点评分、脱靶率或同源基因预测缺失。');
  expect(cas.targets.every(t=>t.adapterF&&t.adapterR&&t.promoter),'Cas9 引物或启动子分配缺失。');
  pass('Cas9 靶点设计、评分、脱靶率与同源基因预测（'+cas.targets.length+' 个靶点）');
  progress('正在验证 v1.4 毛果杨简写、别名、功能注释与 DEG 汇总…');
  const shortGene=engine.lookup('001g473200.1');
  expect(shortGene.found&&shortGene.gene==='Potri.001G473200'&&shortGene.selectedId==='Potri.001G473200.1','毛果杨简写登录号解析失败。');
  const aliasGene=engine.lookup('POPTR_001G473200v4');
  expect(aliasGene.found&&aliasGene.gene==='Potri.001G473200'&&aliasGene.aliases.length>=3,'毛果杨旧/别名登录号解析失败。');
  expect(shortGene.annotation&&Array.isArray(shortGene.annotation.goBp)&&shortGene.annotation.goBp.length>=1,'毛果杨功能注释 GO 未返回。');
  expect(shortGene.degTotal>=1&&shortGene.degSummary?.datasets?.length>=1&&shortGene.ptrGene?.biotype==='protein_coding','毛果杨 DEG 汇总或 ptr_gene 注释未返回。');
  const amb=engine.lookup('001g4732001');
  expect(!amb.found&&amb.ambiguous===true&&amb.suggestions.some(s=>s.kind==='transcript'),'毛果杨无分隔符转录本简写未返回候选。');
  const many=engine.lookupMany(['001g473200','001g000400']);
  expect(many.results.length===2&&many.results.every(r=>r.found),'毛果杨批量登录号解析失败。');
  pass('v1.4 毛果杨简写/别名/功能注释/DEG 汇总/批量解析');
  progress('正在验证 v1.4 数据库与模板来源…');
  expect(engine.datasets().datasets.length===11,'v1.4 毛果杨 DEG 数据集数量异常。');
  const hm0=engine.heatmap({genes:['001g473200','Potri.001G000800']});
  expect(hm0.ok&&hm0.rows.length===2&&hm0.cols.length>=1,'v1.4 热图矩阵构建失败。');
  const tProm=await engine.template({source:'promoter741',id:'GWHGBJCQ028093'},signal);
  expect(tProm.ok&&tProm.length===2000,'741 启动子模板提取失败。');
  const tCds=await engine.template({source:'cds741',id:'GWHTBJCQ000002'},signal);
  expect(tCds.ok&&tCds.length===1308&&tCds.sequence.startsWith('ATG'),'741 CDS 模板提取失败。');
  const ptrCdsTpl=await engine.template({source:'ptr_cds',id:'001g473200'},signal);
  expect(ptrCdsTpl.ok&&ptrCdsTpl.length>=100&&/毛果杨|C1/.test(ptrCdsTpl.warning||''),'毛果杨 CDS 模板禁用提示缺失。');
  pass('v1.4 DEG 数据集/热图矩阵/启动子与 CDS 模板');
  progress('正在验证 v1.4 载体、引物设计与热力学…');
  const vecs=await engine.vectors();
  expect(vecs.ok&&vecs.vectors.length===50&&Object.keys(vecs.enzymes||{}).length===40,'载体/限制酶清单不完整。');
  const vs=await engine.vectorScheme({vectorId:'pGreenII-0800',insertSeq:'ATG'+'GGAGAGGAAGAAGAAGAAGAAGAG'+'TAA'},signal);
  expect(vs.ok&&Array.isArray(vs.candidates),'载体酶切方案分析失败。');
  expect(cdsSeq.length===1308&&cdsSeq.startsWith('ATG')&&cdsSeq.endsWith('TAG'),'引物设计模板异常。');
  const dsn=await engine.primerDesign({templateSeq:cdsSeq,templateName:'GWHTBJCQ000002',geneName:'GWHTBJCQ000002',purpose:'PCR',preset:'pcr',numReturn:3},signal);
  expect(dsn.ok&&dsn.pairs.length>=1&&dsn.pairs[0].seqF&&dsn.pairs[0].seqR,'primer3 引物设计未返回候选对。');
  expect(dsn.pairs.every(p=>p.productSize>=100&&p.productSize<=1000&&p.tmF>40&&p.tmR>40),'primer3 产物长度或 Tm 异常。');
  expect(dsn.pairs.every(p=>p.thermo&&typeof p.thermo.fHairpinTh==='number'&&typeof p.thermo.pairComplAnyTh==='number'),'引物热力学字段缺失。');
  const ck=await engine.primerCheck({seqF:dsn.pairs[0].seqF,seqR:dsn.pairs[0].seqR},signal);
  expect(ck.ok&&ck.primers?.F?.tm>40&&ck.primers?.R?.tm>40,'引物热力学校验失败。');
  pass('v1.4 载体方案/primer3 引物设计/热力学校验');
  progress('正在验证 v1.4.2 特异性同序列配对、有效酶对加尾、同源 HSP 合并与热图说明…');
  const primerMod=require('./primer.cjs');
  const pairHits=primerMod._internal.pairSpecificityHits;
  const mkPh=(sseqid,strand,start,end)=>({sseqid,chrAlias:sseqid,strand,start,end,mismatches:0,threePrimeMismatches:0,pident:100,alen:end-start+1});
  const crossChr=pairHits([mkPh('chrA','plus',100,120)],[mkPh('chrB','minus',400,420)],40,2000);
  expect(crossChr.length===0,'v1.4.2 跨染色体 F/R 命中仍被拼成扩增产物。');
  const sameChr=pairHits([mkPh('chrA','plus',100,120)],[mkPh('chrB','minus',400,420),mkPh('chrA','minus',400,420)],40,2000);
  expect(sameChr.length===1&&sameChr[0].sseqid==='chrA'&&sameChr[0].productLength===321,'v1.4.2 同染色体合法产物配对异常。');
  const vsTail=await engine.vectorScheme({vectorId:'pGreenII-0800',insertSeq:'ATG'+'GGAGAGGAAGAAGAAGAAGAAGAG'+'TAA',pair:{seqF:'ATCGATCGATCG',seqR:'CGATCGATCGTA'}});
  expect(vsTail.ok&&vsTail.pairs.length>0&&vsTail.tails,'v1.4.2 有效载体加尾建议缺失。');
  expect(vsTail.tails.fwdEnzyme===vsTail.pairs[0].fwd&&vsTail.tails.revEnzyme===vsTail.pairs[0].rev&&vsTail.tails.fullF===vsTail.tails.tailF+'ATCGATCGATCG','v1.4.2 加尾酶对未采用筛选通过的有效酶对。');
  expect(primerMod._internal.selectEnzymePair([],[],null,3000).pair===null,'v1.4.2 无有效酶对时仍返回加尾酶对。');
  // v1.4.4：偏好酶对必须优先且默认；负链 pET-28a 按转录方向给出 NdeI→XhoI；跨原点按环状最短弧。
  const noSiteInsert='ATG'+'AAA'.repeat(120);
  const vsPjg=await engine.vectorScheme({vectorId:'pJG4-5',insertSeq:noSiteInsert,pair:{seqF:'ACGTACGTACGTACGTACGT',seqR:'GAAGCTGTGCGGGTATACGA'}});
  expect(vsPjg.ok&&vsPjg.tails?.fwdEnzyme==='EcoRI'&&vsPjg.tails?.revEnzyme==='XhoI'&&vsPjg.pairs[0]?.fwd==='EcoRI'&&vsPjg.pairs[0]?.rev==='XhoI','v1.4.4 pJG4-5 未把图谱偏好 EcoRI+XhoI 设为默认酶对。');
  const vsPet=await engine.vectorScheme({vectorId:'pET-28a(+)',insertSeq:noSiteInsert,pair:{seqF:'ACGTACGTACGTACGTACGT',seqR:'GAAGCTGTGCGGGTATACGA'}});
  expect(vsPet.ok&&vsPet.tails?.fwdEnzyme==='NdeI'&&vsPet.tails?.revEnzyme==='XhoI'&&vsPet.pairs[0]?.fwd==='NdeI'&&vsPet.pairs[0]?.rev==='XhoI','v1.4.4 pET-28a 负链载体未按转录方向给出偏好 NdeI→XhoI。');
  const vsPbi=await engine.vectorScheme({vectorId:'pBI121',insertSeq:noSiteInsert});
  expect(vsPbi.ok&&vsPbi.pairs.some(p=>p.fwd==='XbaI'&&p.rev==='SacI'),'v1.4.4 pBI121 偏好 XbaI+SacI 在 20 对上限内被截掉。');
  const vsWrap=await engine.vectorScheme({vectorId:'pAbAi',insertSeq:noSiteInsert});
  // pAbAi 为正链：NdeI 在 4761、HindIII 在 1，按转录方向跨原点 NdeI→HindIII 才是 134 bp。
  const wrapPair=vsWrap.pairs.find(p=>p.fwd==='NdeI'&&p.rev==='HindIII');
  expect(wrapPair&&wrapPair.gapBp===134,'v1.4.4 pAbAi 跨原点 NdeI→HindIII 未按环状最短弧 134 bp 配对。');
  const wrapAll=await engine.vectorScheme({vectorId:'pAbAi',insertSeq:noSiteInsert,maxPairs:10000});
  expect(wrapAll.pairs.length>20&&wrapAll.pairs.some(p=>p.fwd==='NdeI'&&p.rev==='HindIII'),'v1.4.4 扩大 maxPairs 后跨原点酶对仍缺失。');
  const cas9Mod=require('./cas9.cjs');
  const casShort=cas9Mod.design('ATGTTGCAGGGGGCAGATTATTCTGGTGCACGCGTTTCCACGACCGCACACATGAAGGAAGAATGCACGGTTTCAAAATTTCATTATGCTAGAACAGACACCTACACAGGGCGACATGAACTCAGTTCCAATGACGAAACCCTTGCTTAT',{gene:'test',targets:3});
  expect(casShort.targetCount===2&&casShort.promoterPlan.join(',')==='AtU6-1,AtU6-29'&&casShort.targets.every(t=>cas9Mod.PROMOTER_TSS[t.promoter]===t.first),'v1.4.4 Cas9 少选靶点时未改选兼容的启动子子集。');
  expect(casShort.targets.every(t=>t.adapterF.endsWith(t.target)&&t.adapterR==='AAAC'+cas9Mod.rc(t.target)),'v1.4.4 Cas9 接头引物与靶点不匹配。');
  const homMod=require('./homolog.cjs');
  const fakeSql={prepare:()=>({get:()=>null})};
  const mkPepRow=(sub,qstart,qend,sstart,send,pident,aln,qlen,slen,evalue,bits)=>{
   const r=new Array(19).fill('0');
   r[0]='Q1';r[1]=sub;r[2]=String(pident);r[3]=String(aln);r[4]=String(qstart);r[5]=String(qend);r[6]=String(sstart);r[7]=String(send);r[8]=evalue;r[9]=String(bits);r[10]=String(qlen);r[11]=String(slen);
   r[18]='OriGeneID='+sub+' Gene=G_'+sub+' mRNA=T_'+sub+' Protein='+sub;
   return r;
  };
  const mHits=homMod._internal.parsePepRows([
   mkPepRow('P1',1,100,50,149,90,100,200,300,'1e-30',100),
   mkPepRow('P1',80,180,120,200,80,101,200,300,'1e-20',80),
   mkPepRow('P2',10,50,10,50,95,41,200,200,'1e-10',60)
  ],fakeSql);
  expect(mHits.length===2&&mHits.every((h,idx)=>h.rank===idx+1),'v1.4.2 同源 HSP 未按蛋白合并或 rank 不连续。');
  const p1Merged=mHits.find(h=>h.subjectId==='P1');
  expect(p1Merged&&p1Merged.hspCount===2&&Math.abs(p1Merged.queryCoveragePct-90)<0.01,'v1.4.2 合并 HSP 的查询覆盖度区间并集不正确（期望 90%）。');
  const ptrRow1=mkPepRow('Potri.001G000400.5',1,56,1,56,100,56,56,56,'2e-30',120);
  ptrRow1[18]='OriGeneID=Potri.001G000400.v4.1 OriID=Potri.001G000400.5 Gene=PNT51873.1 Chr=Chr01 Loc=13697-17702';
  const ptrParsed=homMod._internal.parsePtrRows([ptrRow1],fakeSql);
  expect(ptrParsed.length===1&&ptrParsed[0].gene==='Potri.001G000400'&&ptrParsed[0].proteinId==='PNT51873.1'&&ptrParsed[0].lo===13697&&ptrParsed[0].hi===17702,'v1.4.2 毛果杨 ptr_pep 行解析与无注释回退失败。');
  expect(homMod._internal.fastaHeaderCount('>seqA\nMKKK\n>seqB\nMKKK')===2&&homMod._internal.fastaHeaderCount('>seqA\nMKKK')===1&&homMod._internal.fastaHeaderCount('MKKK')===0,'v1.4.5 FASTA 头计数不正确。');
  expect(homMod._internal.cleanProtein('>Header line\nMALW*')==='MALW*'&&homMod._internal.cleanProtein('>A\nKKK\n>B\nKKK')==='KKKKKK','v1.4.5 蛋白序列去头/清洗与多 FASTA 拆分口径不正确。');
  const hmNotes=(hm0.notes||[]).join(' ');
  expect(hmNotes.includes('4,770')&&hmNotes.includes('8,933')&&hmNotes.includes('不表达')&&hmNotes.includes('不是统一来源'),'v1.4.2 热图数据来源/缺失含义/未映射缺口说明缺失。');
  pass('v1.4.2 引物同序列配对与加尾酶对、同源 HSP 合并覆盖度、热图数据口径说明');
  if(full){
   progress('正在验证 v1.4 引物特异性与同源分析（较慢）…');
   const sp=await engine.primerSpecificity({pairs:[dsn.pairs[0]],genome:'ptr_cds',productMin:100,productMax:1000},signal);
   expect(sp.ok&&Array.isArray(sp.pairs)&&sp.pairs[0]?.status,'引物特异性筛查失败。');
   const hg=await engine.homolog({query:'001g473200',maxTargets:5},signal);
   expect(hg.ok&&hg.poplar741.length>=1&&hg.arabidopsis.length>=1,'同源分析（741+拟南芥）失败。');
   const hSym=await engine.homolog({query:'NRAMP1',maxTargets:3,targets:['pep']},signal);
   expect(hSym.ok&&hSym.query.gene==='Potri.001G044900'&&(hSym.warnings||[]).some(w=>w.includes('功能基因名')),'v1.4.5 功能基因名 NRAMP1 未回查到本地基因并给出提示。');
   const hAmbig=await engine.homolog({query:'0050678001',maxTargets:3,targets:['pep']},signal);
   expect(hAmbig.ok&&hAmbig.query.gene==='Potri.005G067800'&&(hAmbig.warnings||[]).some(w=>w.includes('多个匹配候选')),'v1.4.5 歧义简写未默认解析并给出候选提示。');
   let multiSymErr=null;
   try{await engine.homolog({query:'MLO',maxTargets:3,targets:['pep']},signal)}catch(e){multiSymErr=e.message}
   expect(multiSymErr&&multiSymErr.includes('多个候选')&&multiSymErr.includes('Potri.001G078800'),'v1.4.5 一对多功能基因名未列出候选 Potri 登录号。');
   let faErr=null;
   try{await engine.homolog({proteinSeq:'>seqA\nMALWMRLLPLLALLALWGPDPAAA\n>seqB\nMALWMRLLPLLALLALWGPDPAAA',targets:['pep']},signal)}catch(e){faErr=e.message}
   expect(faErr&&faErr.includes('多条 FASTA'),'v1.4.5 后端未拦截多条 FASTA 蛋白序列。');
   const hSingleFa=await engine.homolog({proteinSeq:'>Q1\nMALWMRLLPLLALLALWGPDPAAA',targets:['pep']},signal);
   expect(hSingleFa.ok&&hSingleFa.query.source==='custom'&&hSingleFa.query.aaLen===24,'v1.4.5 单条带 FASTA 头的蛋白序列未正常去头。');
   pass('v1.4 引物特异性筛查与同源分析');
   pass('v1.4.5 功能基因名/歧义简写/多 FASTA 同源输入回归');
  }
  progress('正在检查临时建库…');
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'PoplarTest-'));
  try{
   const trial=new Blast({...engine,library:path.join(tmp,'local db 样本')});
   for(const prot of (full?[false,true]:[false])){
    const data=prot?aa:dna;
    const file=path.join(tmp,prot?'样本 1.faa.gz':'样本 2.fa');
    await fs.writeFile(file,prot?gzipSync('>sample\n'+data+'\n'):'>sample\r\n'+data+'\r\n');
    const {db}=await trial.add(file,prot,'test',signal);
    const tool=prot?'blastp':'blastn';
    const result=await trial.search({...params,key:db.key,tool,task:tool,sequences:[data,data]},signal);
    expect(['Q1','Q2'].every(q=>result.rows.some(r=>r[0]===q&&+r[2]===100)),'临时建库或多序列查询失败。');
    pass((prot?'压缩蛋白库':'核酸库')+'创建及多序列比对');
   }
  }finally{await cleanup(tmp)}
  return {ok:true,message:log.join('\n')+'\n\n全部通过，可以开始比对。'};
 }catch(e){return {ok:false,message:log.join('\n')+'\n\n未通过检查。'+e.message,runtime:!!e.runtime}}
}
module.exports={diagnose};
