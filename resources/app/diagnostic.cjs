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