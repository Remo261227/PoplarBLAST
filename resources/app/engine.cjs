'use strict';
const fs=require('node:fs');
const fsp=fs.promises;
const path=require('node:path');
const os=require('node:os');
const {randomUUID,createHash}=require('node:crypto');
const {spawn}=require('node:child_process');
const {createGunzip}=require('node:zlib');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const {DatabaseSync}=require('node:sqlite');
const cas9=require('./cas9.cjs');
const cfd=require('./cfd.json');
const builtins=['pt741','gm15','ptr','cds','pep'];
const tools=['blastn','tblastn','blastp','blastx','blastdbcmd','makeblastdb'];
const fields='6 qseqid saccver pident length qstart qend sstart send evalue bitscore qlen slen qframe sframe mismatch gaps qseq sseq stitle';
const validKey=k=>typeof k==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(k);
const inRange=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const expect=(ok,s)=>{if(!ok) throw new Error(s)};
const noData='程序文件或数据库不完整，请将整个 ZIP 解压到本机后再打开 PoplarBLAST.exe。';
const needRuntime='Windows 缺少必要的运行组件。请确认已完整解压，并安装微软 Visual C++ v14 x64 运行库，再重新打开程序。';
const needPath='请把完整文件夹放到较短且不带空格的英文路径，例如 D:\\PoplarBLAST。';
function ensure(signal){if(signal?.aborted)throw new Error('任务已取消。')}
const cleanup=dir=>fsp.rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:150});
class Blast {
 constructor({bin,refs,library,suffix=process.platform==='win32'?'.exe':'',runner=null}){
  this.bin=bin; this.refs=refs; this.library=library;
  this.suffix=suffix; this.runner=runner;
  this.threads=Math.min(6,Math.max(1,os.availableParallelism()-1));
 }
 list(){
  if(!fs.existsSync(this.library))return [];
  return fs.readdirSync(this.library,{withFileTypes:true}).filter(x=>x.isDirectory()&&validKey(x.name)).flatMap(x=>{
    try{
      const data=JSON.parse(fs.readFileSync(path.join(this.library,x.name,'info.json'),'utf8'));
      if(data.key===x.name&&typeof data.name==='string'&&typeof data.prot==='boolean')
       return [{key:data.key,name:data.name,prot:data.prot,file:String(data.file),stat:String(data.stat)}];
    }catch{}
    return [];
  }).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans'));
 }
 target(k){
  if(builtins.includes(k))return {dir:path.join(this.refs,k),prot:k==='pep'};
  const db=this.list().find(x=>x.key===k);
  expect(db,'找不到所选本地库。请重新打开软件或重新导入。');
  return {dir:path.join(this.library,k),prot:db.prot};
 }
 check(){
  for(const tool of tools)expect(fs.existsSync(path.join(this.bin,tool+this.suffix)),noData);
  for(const k of builtins){
   for(const ext of ['sq','in','hr','sd','si'])expect(fs.existsSync(path.join(this.refs,k,'ref.'+(k==='pep'?'p':'n')+ext)),noData);
  }
  expect(fs.existsSync(path.join(this.refs,'genes.sqlite')),noData);
 }
 // Only fixed program names are executable. BLAST reads the query via stdin and
 // opens the database through its relative prefix, avoiding non-ASCII arguments.
 async execute(tool,args,cwd,{signal,text,file,maxBytes=32*1024*1024}={}){
  ensure(signal); expect(tools.includes(tool),'不支持的比对程序。');
  const exe=path.join(this.bin,tool+this.suffix);
  expect(fs.existsSync(exe)&&fs.existsSync(cwd),noData);
  const env={...process.env,BLAST_USAGE_REPORT:'false',NCBI_DONT_USE_NCBIRC:'1',
    NCBI_CONFIG__BLAST__DATA_LOADERS:'blastdb',BLASTDB:'.',LC_ALL:'C'};
  const proc=spawn(this.runner||exe,this.runner?[exe,...args]:args,{cwd,env,stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false});
  let warning='',size=0,fail,ioError; const chunks=[];
  const done=new Promise(resolve=>{
   proc.on('error',e=>{fail=e.code==='ENOENT'?noData:'无法启动 '+tool+'。'+e.message});
   proc.once('close',resolve);
  });
  const cancel=()=>{if(!proc.killed)proc.kill()};
  signal?.addEventListener('abort',cancel,{once:true});
  proc.stderr.on('data',buf=>{warning=(warning+buf.toString('utf8')).slice(-2400)});
  proc.stdout.on('data',buf=>{
   size+=buf.length;
   if(size>maxBytes){fail='结果过大，请调小 E 值、减少目标数或分批查询。';cancel()}
   else chunks.push(buf);
  });
  const streams=file?[fs.createReadStream(file)]:[Readable.from([Buffer.from(text||'','utf8')])];
  if(file&&/\.gz$/i.test(file))streams.push(createGunzip());
  streams.push(proc.stdin);
  const writing=pipeline(...streams).catch(e=>{
   if(!['EPIPE','ERR_STREAM_PREMATURE_CLOSE','ECONNRESET'].includes(e.code)){ioError=e;cancel()}
  });
  let code;
  try{code=await done;await writing}
  finally{signal?.removeEventListener('abort',cancel)}
  ensure(signal);
  if(fail)throw new Error(fail);
  if(ioError)throw new Error('读取输入文件失败，请检查内容或压缩格式。'+ioError.message);
  warning=warning.replaceAll('\r','').trim();
  if(code!==0){
   if([0xc0000135,0xc0000139,0xc0000142,0xc000007b].includes(code>>>0))
    throw Object.assign(new Error(needRuntime),{runtime:true});
   const suffix=/alias or index|cannot open|memory map|file not found|db path/i.test(warning)?'\n'+needPath:'';
   throw new Error(tool+' 运行失败（'+(code>>>0)+'）。'+suffix+'\n'+warning.slice(-1100));
  }
  return {out:Buffer.concat(chunks).toString('utf8').replaceAll('\r',''),warning};
 }
 async search(data,signal){
  const {key,tool,sequences,task,evalue,targets,hsps,filter}=data;
  const {dir,prot}=this.target(key);
  const dna=tool==='blastn'||tool==='blastx';
  expect((prot?['blastp','blastx']:['blastn','tblastn']).includes(tool),'请核对查询类型和目标库。');
  expect(Number.isFinite(evalue)&&evalue>0&&evalue<=1e6&&inRange(targets,1,500)&&inRange(hsps,1,100),'请核对比对参数。');
  const abc=dna?/^[ACGTRYSWKMBDHVN]+$/:/^[A-Z*]+$/;
  expect(Array.isArray(sequences)&&inRange(sequences.length,1,100)&&sequences.every(s=>typeof s==='string'&&s.length<=100000&&abc.test(s))&&sequences.reduce((t,s)=>t+s.length,0)<=1000000,'请检查序列类型、长度及字符。');
  const args=['-db','ref','-query','-','-num_threads',String(this.threads),'-outfmt',fields,
    '-evalue',String(evalue),'-max_target_seqs',String(targets),'-max_hsps',String(hsps)];
  if(tool==='blastn'){
   expect(['blastn','blastn-short','megablast'].includes(task),'核酸比对模式有误。');
   args.push('-task',task);
  }
  if(tool==='blastp'&&task==='blastp-short')args.push('-task',task);
  if(filter===false)args.push(tool==='blastn'?'-dust':'-seg','no');
  const text=sequences.map((s,i)=>'>Q'+(i+1)+'\n'+s+'\n').join('');
  const {out,warning}=await this.execute(tool,args,dir,{signal,text});
  const lines=out.split('\n').filter(Boolean);
  expect(lines.length<=25000,'结果超过 25,000 个片段，请减少返回数或分批查询。');
  let sql,aliases,genes;
  const rows=[];
  try{
   if(key==='pt741'||key==='gm15'||key==='ptr'){
    sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
    aliases=sql.prepare('SELECT alias FROM contig WHERE id=?');
    genes=sql.prepare('SELECT name,acc,strand,lo,hi FROM gene WHERE id=? AND lo<=? AND hi>=? ORDER BY lo');
   }
   for(const line of lines){
    if(!(rows.length%300)){await new Promise(r=>setImmediate(r));ensure(signal)}
    const cols=line.split('\t'),v=cols.slice(0,18);v.push(cols.slice(18).join(' '));
    const id=v[1],a=Number(v[6]),b=Number(v[7]);
    expect(v.length===19&&Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&/^Q\d+$/.test(v[0]),'BLAST 输出格式异常。');
    if(sql){
     const spans=genes.all(id,Math.max(a,b),Math.min(a,b)).map(g=>[g.name,g.acc,g.strand,String(g.lo),String(g.hi)]);
     v.push(aliases.get(id)?.alias||id,spans);
    }
    rows.push(v);
   }
  }finally{sql?.close()}
  return {rows,warning,threads:this.threads};
 }
 async searchPair(data,signal){
  const {aaQueries,...rest}=data;
  const nucleotide=await this.search({...rest,tool:'blastn'},signal);
  let translated=null,map=[];
  if(Array.isArray(aaQueries)&&aaQueries.length){
   expect(aaQueries.every(q=>q&&typeof q.aa==='string'&&inRange(q.index,0,999)),'翻译查询格式有误。');
   translated=await this.search({...rest,tool:'tblastn',task:'tblastn',sequences:aaQueries.map(q=>q.aa)},signal);
   map=aaQueries.map(q=>q.index);
  }
  return {nucleotide,translated,map,threads:this.threads};
 }
 normalizePotri(raw){
  const s=String(raw||'').trim();
  const m=s.match(/^(potri)\.(?:(\d{3})g(\d{6})|(t)(\d{6}))(?:\.(\d+))?$/i);
  if(!m)return null;
  const gene=m[2]?`Potri.${m[2]}G${m[3]}`:`Potri.T${m[5]}`;
  return {gene,transcript:m[6]?`${gene}.${m[6]}`:null};
 }
 lookup(raw){
  const parsed=this.normalizePotri(raw);
  if(!parsed)return {found:false,error:'仅支持 Potri. 开头的毛果杨基因名或转录本号，例如 Potri.001G473200 或 Potri.001G473200.1。'};
  const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
  try{
   const rows=sql.prepare('SELECT id,gene,protein,product,cds,cds_len,aa,aa_len,complete,selected,strand,chr,lo,hi,gff_partial FROM transcript WHERE gene=? ORDER BY selected DESC,complete DESC,cds_len DESC,id').all(parsed.gene);
   if(!rows.length)return {found:false,gene:parsed.gene,error:`未找到毛果杨基因 ${parsed.gene}。`};
   const picked=parsed.transcript?rows.find(r=>r.id===parsed.transcript):(rows.find(r=>r.selected===1)||rows[0]);
   if(!picked)return {found:false,gene:parsed.gene,error:`基因 ${parsed.gene} 下未找到转录本 ${parsed.transcript}。`};
   const meta=sql.prepare('SELECT g.id AS contig,g.lo,g.hi,g.strand,g.acc,c.alias FROM gene g LEFT JOIN contig c ON c.id=g.id WHERE g.name=? LIMIT 1').get(parsed.gene)||{};
   const summary=r=>({
    id:r.id,protein:r.protein,product:r.product,cdsLen:r.cds_len,aaLen:r.aa_len,
    complete:!!r.complete,selected:r.id===picked.id,gffPartial:!!r.gff_partial,
    cds:r.cds,aa:r.aa,chr:r.chr,strand:r.strand
   });
   return {
    found:true,gene:parsed.gene,contig:meta.contig||picked.chr,chr:meta.alias||meta.contig||picked.chr,
    lo:meta.lo??picked.lo,hi:meta.hi??picked.hi,strand:meta.strand||picked.strand,acc:meta.acc||'',
    selectedId:picked.id,transcript:{...summary(picked)},
    transcripts:rows.map(summary)
   };
  }finally{sql.close()}
 }
 ptrCdsMatch(seq){
  const s=String(seq||'').toUpperCase().replace(/U/g,'T');
  if(!s||s.length>100000||!/^[ACGT]+$/.test(s))return {ptr:false};
  const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
  try{
   const hit=sql.prepare('SELECT id,gene,protein FROM transcript WHERE cds=? LIMIT 1').get(s);
   return hit?{ptr:true,transcript:hit.id,gene:hit.gene,protein:hit.protein}:{ptr:false};
  }finally{sql.close()}
 }
 cas9Check(seq){return this.ptrCdsMatch(seq)}
 domains(data={}){
  const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
  try{
   let tx=null,gene=data.gene||null,protein=data.protein||null,fallback=false,defaulted=false,hashMatch=null;
   if(data.transcript)tx=sql.prepare('SELECT id,gene,protein,aa_len FROM transcript WHERE id=?').get(data.transcript);
   if(tx){gene=tx.gene;protein=tx.protein;}
   // Prefer an exact protein sequence match (e.g. the query translation from a
   // specific isoform) over the gene's default selected transcript.
   if(!tx&&!protein&&typeof data.aa==='string'&&/^[A-Z*]+$/i.test(data.aa)){
    const aa=data.aa.toUpperCase();
    const hash=createHash('sha256').update(aa,'utf8').digest('hex');
    if(gene)hashMatch=sql.prepare('SELECT ps.gene AS gene,ps.protein AS protein,ps.aa_len AS aa_len FROM protein_seq ps WHERE ps.source=? AND ps.seq_hash=? AND ps.gene=? LIMIT 1').get('ptr',hash,gene);
    if(!hashMatch)hashMatch=sql.prepare('SELECT ps.gene AS gene,ps.protein AS protein,ps.aa_len AS aa_len FROM protein_seq ps WHERE ps.source=? AND ps.seq_hash=? LIMIT 1').get('ptr',hash);
    if(hashMatch){gene=hashMatch.gene;protein=hashMatch.protein;fallback=true;}
   }
   if(!protein&&!tx&&gene){
    tx=sql.prepare('SELECT id,gene,protein,aa_len FROM transcript WHERE gene=? AND selected=1 LIMIT 1').get(gene);
    if(tx){protein=tx.protein;defaulted=true;}
   }
   const select='SELECT name,acc,description,start,end,hmm_from,hmm_to,i_evalue,score,protein,gene FROM domains';
   const pack=rows=>rows.map(r=>({
    name:r.name,acc:r.acc||'',description:r.description||'',start:r.start,end:r.end,
    hmmFrom:r.hmm_from,hmmTo:r.hmm_to,iEvalue:r.i_evalue,score:r.score,protein:r.protein,gene:r.gene
   }));
   let rows=[],label='';
   if(protein){
    rows=sql.prepare(select+' WHERE source=? AND protein=? ORDER BY start,name').all('ptr',protein);
    if(rows.length)label=`${gene||''}${gene?' · ':''}${protein}`;
   }
   if(!rows.length&&!protein&&gene){
    rows=sql.prepare(select+' WHERE source=? AND gene=? ORDER BY protein,start,name').all('ptr',gene);
    if(rows.length)label=gene;
   }
   return {
    found:rows.length>0,gene,protein,label,fallback,defaulted,aaLen:tx?.aa_len??hashMatch?.aa_len??null,
    dbKey:data.dbKey||null,dbName:data.dbName||null,
    source:'NCBI CDD/Pfam Region 注释（本地离线）',domains:pack(rows),
    message:rows.length?'':'本地结构域注释库未收录该蛋白的结构域信息。'
   };
  }finally{sql.close()}
 }
 async cas9(data,signal){
  const {seq,gene,targets=3,genome='pt741'}=data||{};
  const upper=String(seq||'').toUpperCase();
  expect(upper.length>=30&&upper.length<=20000&&/^[ACGT]+$/.test(upper),'Cas9 靶点设计需要 30–20,000 bp 且仅含 A/T/C/G 的 CDS 序列。');
  const ptrHit=this.ptrCdsMatch(upper);
  expect(!ptrHit.ptr,`该序列与毛果杨 v4.1 转录本 ${ptrHit.transcript}（${ptrHit.gene}）的 CDS 完全一致，按课题规则不能作为毛白杨 Cas9 模板。请改用毛白杨 741 / GM15 的 CDS。`);
  expect(['pt741','gm15'].includes(genome),'脱靶初筛仅支持内置毛白杨 741 或 GM15 基因组（不使用毛果杨 v4.1 替代）。');
  const result=cas9.design(upper,{gene,targets});
  const total19=result.pools['19bp'].length,total20=result.pools['20bp'].length;
  const {fasta}=cas9.buildOfftargetQueries(result.targets);
  const {dir}=this.target(genome);
  const fmt='6 qseqid sseqid pident length mismatch gapopen qstart qend sstart send evalue bitscore sstrand qseq sseq';
  const args=['-db','ref','-query','-','-num_threads',String(this.threads),'-task','blastn-short','-word_size','7','-evalue','10','-max_target_seqs','500','-outfmt',fmt];
  let warning='';
  try{
   const out=await this.execute('blastn',args,dir,{signal,text:fasta,maxBytes:32*1024*1024});
   warning=out.warning;
   const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
   try{
    const genesStmt=sql.prepare('SELECT name,acc,strand,lo,hi FROM gene WHERE id=? AND lo<=? AND hi>=? ORDER BY lo');
    const aliasStmt=sql.prepare('SELECT alias FROM contig WHERE id=?');
    const geneLookup=(sseqid,lo,hi)=>genesStmt.all(sseqid,hi,lo).map(g=>({
     name:g.name,acc:g.acc,strand:g.strand,lo:g.lo,hi:g.hi,chr:aliasStmt.get(sseqid)?.alias||sseqid
    }));
    cas9.summarizeOfftargets(out.out,result.targets,cfd,geneLookup);
   }finally{sql.close()}
   const noHit=result.targets.filter(t=>!t.ontargetHits).length;
   if(noHit===result.targets.length)result.warnings.push('脱靶 BLAST 完成，但未在所选基因组中找到完全一致的靶序列；请确认序列来源与所选基因组。');
   result.offtarget={done:true,genome,genomeName:genome==='pt741'?'毛白杨 741 基因组':'毛白杨 GM15（PTv2）基因组',warning};
  }catch(e){
   if(signal?.aborted)throw e;
   for(const t of result.targets){t.cfdMax=null;t.cfdSum=null;t.offtargetSiteRatePct=null;t.homologCount=null;t.homologGenes=[];}
   result.offtarget={done:false,error:e.message};
   result.warnings.push('脱靶 BLAST 初筛失败：'+e.message);
  }
  for(const pool of ['19bp','20bp']){
   const list=result.pools[pool].sort((a,b)=>a.rankInPool-b.rankInPool);
   result.pools[pool]=list.slice(0,200);
  }
  result.poolTotals={'19bp':total19,'20bp':total20};
  return result;
 }
 async extract(data,signal){
  const {key,id,lo,hi,reverse}=data,{dir,prot}=this.target(key);
  expect(typeof id==='string'&&/^[^\s,-][^\s,]{0,510}$/.test(id)&&id.toLowerCase()!=='all'&&inRange(lo,1,2147483647)&&inRange(hi,lo,lo+4999999),'提取区间或目标 ID 无效。');
  const args=['-db','ref','-entry',id,'-range',lo+'-'+hi,'-outfmt','%s'];
  if(!prot)args.push('-strand',reverse?'minus':'plus');
  const {out}=await this.execute('blastdbcmd',args,dir,{signal,maxBytes:6*1024*1024});
  const sequence=out.replace(/\s/g,'');
  expect(sequence.length===hi-lo+1,'提取长度与坐标不符，请检查目标 ID 和范围。');
  return {sequence};
 }
 async add(file,protein,name,signal){
  const key=randomUUID(),base=path.basename(file);
  const roots=[os.tmpdir(),this.library,path.dirname(this.refs)];
  const candidates=[...new Set(roots)].sort((a,b)=>+(/[^\x21-\x7e]/.test(a))-+(/[^\x21-\x7e]/.test(b)));
  await fsp.mkdir(this.library,{recursive:true});
  let stage;
  for(const root of candidates){
   try{stage=await fsp.mkdtemp(path.join(root,'PoplarTmp-'));break}catch{}
  }
  expect(stage,'无法创建本地索引临时目录，请检查可用空间和写入权限。');
  const temp=path.join(this.library,'.'+key);
  try{
   const args=['-in','-','-dbtype',protein?'prot':'nucl','-title',key,'-out','ref','-parse_seqids','-blastdb_version','4'];
   let warning='';
   try{({warning}=await this.execute('makeblastdb',args,stage,{signal,file}))}
   catch(e){
    // Version 2.17 can fail in the post-build metadata step when an absolute
    // parent path contains spaces. Only retry in an ASCII path, never accept partial files.
    if(/\s/.test(stage)&&/alias or index/.test(e.message))throw new Error('建库路径含空格。'+needPath);
    throw e;
   }
   if(/invalid residues|does not look like|invalid nucleotide/i.test(warning))throw new Error('请核对参考序列类型及 FASTA 内容。\n'+warning);
   const meta=await this.execute('blastdbcmd',['-db','ref','-info'],stage,{signal});
   const stat=meta.out.split('\n').find(s=>/sequences?;/.test(s))?.trim()||'';
   expect(stat,'新库没有有效的序列统计，请检查 FASTA 文件。');
   const db={key,name:(String(name||'').trim()||base).slice(0,90),prot:!!protein,stat,file:base};
   await fsp.writeFile(path.join(stage,'info.json'),JSON.stringify(db));
   ensure(signal);
   try{await fsp.rename(stage,temp)}catch(e){
    if(e.code!=='EXDEV')throw e;
    await fsp.cp(stage,temp,{recursive:true,errorOnExist:true,force:false});
   }
   ensure(signal);
   await fsp.rename(temp,path.join(this.library,key));
   return {db,warning};
  }finally{await Promise.allSettled([cleanup(stage),cleanup(temp)])}
 }
}
module.exports={Blast,tools,cleanup,expect,needRuntime};
