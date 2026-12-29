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
const proteome=new Set(['pep','ptr_pep','ath_pep']);
const builtins=['pt741','gm15','ptr','cds','pep','ptr_cds','ptr_pep','ptr_rna','ath_pep'];
const genomeReferences=Object.freeze({ptr:'GCA_000002775.4',pt741:'GWHBJCQ00000000',gm15:'GCA_018804465.1'});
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
  if(builtins.includes(k))return {dir:path.join(this.refs,k),prot:proteome.has(k)};
  const db=this.list().find(x=>x.key===k);
  expect(db,'找不到所选本地库。请重新打开软件或重新导入。');
  return {dir:path.join(this.library,k),prot:db.prot};
 }
 check(){
  for(const tool of tools)expect(fs.existsSync(path.join(this.bin,tool+this.suffix)),noData);
  for(const k of builtins){
   const ext=proteome.has(k)?'p':'n';
   for(const e of ['sq','in','hr','sd','si'])expect(fs.existsSync(path.join(this.refs,k,'ref.'+ext+e)),noData);
  }
  for(const f of ['genes.sqlite','arabidopsis.sqlite','promoters.sqlite','vectors.json'])
   expect(fs.existsSync(path.join(this.refs,f)),noData);
  for(const f of ['primer3_core','oligotm'])
   expect(fs.existsSync(path.join(this.bin,f+this.suffix)),noData);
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
  let m=s.match(/^(potri)\.(?:(\d{3})g(\d{6})|(t)(\d{6}))(?:\.(\d+))?$/i);
  if(m){
   const gene=m[2]?`Potri.${m[2]}G${m[3]}`:`Potri.T${m[5]}`;
   return {gene,transcript:m[6]?`${gene}.${m[6]}`:null,loose:false,ambiguous:false};
  }
  m=s.match(/^(?:(\d{3})g(\d{6})|(\d{3})(\d{6}))(?:([.\-])(\d{1,2})|(\d{1,2}))?$/i);
  if(m){
   const num=m[1]||m[3],six=m[2]||m[4],suf=m[6]||m[7]||null,explicit=!!m[6];
   const gene=`Potri.${num}G${six}`;
   return {gene,transcript:suf?`${gene}.${suf}`:null,loose:true,ambiguous:!!suf&&!explicit};
  }
  m=s.match(/^(?:potri\.)?t(\d{6})(?:\.?(\d{1,2}))?$/i);
  if(m){
   const gene=`Potri.T${m[1]}`;
   return {gene,transcript:m[2]?`${gene}.${m[2]}`:null,loose:true,ambiguous:!!m[2]};
  }
  return null;
 }
 _table(sql,name){
  try{return !!sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)}catch{return false}
 }
 _suggestions(sql,s){
  const out=[],seen=new Set();
  const push=(value,kind,label)=>{if(value&&!seen.has(value)){seen.add(value);out.push({value,kind,label})}};
  const check=(gene,tx)=>{
   if(tx&&sql.prepare('SELECT 1 FROM transcript WHERE id=?').get(tx))push(tx,'transcript','转录本 · '+tx);
   if(gene&&(sql.prepare('SELECT 1 FROM transcript WHERE gene=? LIMIT 1').get(gene)||(this._table(sql,'ptr_gene')&&sql.prepare('SELECT 1 FROM ptr_gene WHERE gene=?').get(gene))))
    push(gene,'gene','基因 · '+gene);
  };
  const loose=this.normalizePotri(s);
  if(loose){check(loose.gene,loose.transcript);return out.slice(0,20)}
  // prefix completion for Potri / shorthand / alias
  let pat=null;
  let m=s.match(/^(?:potri\.)?(?:(\d{3})g?(\d{0,6})(?:\.(\d{0,2}))?|t(\d{0,6})(?:\.(\d{0,2}))?)$/i);
  if(m){
   pat=m[4]!==undefined?`Potri.T${m[4]}%`:`Potri.${m[1]}G${m[2]}%`;
   for(const r of sql.prepare('SELECT gene FROM ptr_gene WHERE gene LIKE ? ORDER BY gene LIMIT 12').all(pat))push(r.gene,'gene','基因 · '+r.gene);
   for(const r of sql.prepare('SELECT id FROM transcript WHERE id LIKE ? ORDER BY id LIMIT 12').all(pat.replace('%','.%')+'%'))push(r.id,'transcript','转录本 · '+r.id);
  }
  if(this._table(sql,'ptr_alias')){
   const q=s.toUpperCase().includes('POPTR')||/^[A-Z]{2,}\d/i.test(s)?s.toUpperCase()+'%':s+'%';
   for(const r of sql.prepare('SELECT q,kind,target FROM ptr_alias WHERE q LIKE ? COLLATE NOCASE ORDER BY length(q),q LIMIT 12').all(q)){
    if(!out.some(x=>x.value===r.q))out.push({value:r.q,kind:'alias',label:(r.kind==='gene'?'别名→基因 ':(r.kind==='tx'?'别名→转录本 ':'别名→蛋白 '))+r.target});
   }
  }
  return out.slice(0,20);
 }
 suggest(raw){
  const s=String(raw||'').trim();
  if(!s)return {suggestions:[]};
  const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
  try{return {suggestions:this._suggestions(sql,s)}}finally{sql.close()}
 }
 _resolveInput(sql,raw,auto=false){
  const s=String(raw||'').trim().replace(/\s+/g,'');
  if(!s)return {error:'请输入毛果杨登录号、基因名或别名。'};
  let p=this.normalizePotri(s),viaAlias='';
  const exists=p&&(p.transcript?sql.prepare('SELECT 1 FROM transcript WHERE id=?').get(p.transcript):false);
  if((!p||(!exists&&p.loose))&&this._table(sql,'ptr_alias')){
   const tries=[s,s.replace(/\.v4\.1$/i,'')];
   let a=null;
   for(const q of tries){a=sql.prepare('SELECT q,kind,target FROM ptr_alias WHERE q=? COLLATE NOCASE').get(q);if(a)break}
   if(a){
    viaAlias=a.q;
    if(a.kind==='gene')p={gene:a.target,transcript:null,loose:false,ambiguous:false};
    else{
     const tx=sql.prepare('SELECT id,gene FROM transcript WHERE id=?').get(a.target);
     if(tx)p={gene:tx.gene,transcript:tx.id,loose:false,ambiguous:false};
     else p={gene:a.target.replace(/\.v4\.1$/i,'').split('.')[0],transcript:null,loose:false,ambiguous:false};
    }
   }
  }
  if(!p)return {error:'仅支持毛果杨 Potri. 登录号、简写（如 001g473200、001g473200.1、001g4732002）、POPTR_ 基因座名或蛋白 ID；例如 Potri.001G473200 或 Potri.001G473200.1。'};
  if(p.ambiguous&&!auto){
   const sug=[];
   const g=p.gene,tx=p.transcript;
   if(tx&&sql.prepare('SELECT 1 FROM transcript WHERE id=?').get(tx))sug.push({value:tx,kind:'transcript',label:'转录本 · '+tx});
   if(sql.prepare('SELECT 1 FROM transcript WHERE gene=? LIMIT 1').get(g))sug.push({value:g,kind:'gene',label:'基因 · '+g});
   if(sug.length>1)return {ambiguous:true,suggestions:sug,error:'该简写同时可对应基因与转录本，请在下拉候选里选择后再查询。'};
  }
  if(p.ambiguous&&auto&&p.transcript&&sql.prepare('SELECT 1 FROM transcript WHERE id=?').get(p.transcript))p={...p,loose:false};
  return {gene:p.gene,transcript:p.transcript,viaAlias};
 }
 _lookup(raw,auto){
  const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
  try{
   const r=this._resolveInput(sql,raw,auto);
   if(r.error)return {found:false,error:r.error,...(r.ambiguous?{ambiguous:true,suggestions:r.suggestions}:{})};
   const gene=r.gene;
   const rows=sql.prepare('SELECT id,gene,protein,product,cds,cds_len,aa,aa_len,complete,selected,strand,chr,lo,hi,gff_partial FROM transcript WHERE gene=? ORDER BY selected DESC,complete DESC,cds_len DESC,id').all(gene);
   if(!rows.length){
    if(this._table(sql,'ptr_gene')){
     const pg=sql.prepare('SELECT * FROM ptr_gene WHERE gene=?').get(gene);
     if(pg)return {found:false,gene,error:`基因 ${gene} 在 ptr_gene 有记录，但 transcript 表无可用转录本。`};
    }
    return {found:false,gene,error:`未找到毛果杨基因 ${gene}。`};
   }
   const picked=r.transcript?rows.find(x=>x.id===r.transcript):(rows.find(x=>x.selected===1)||rows[0]);
   if(!picked)return {found:false,gene,error:`基因 ${gene} 下未找到转录本 ${r.transcript}。`};
   const meta=sql.prepare('SELECT g.id AS contig,g.lo,g.hi,g.strand,g.acc,c.alias FROM gene g LEFT JOIN contig c ON c.id=g.id WHERE g.name=? LIMIT 1').get(gene)||{};
   const txAttrs={};
   if(this._table(sql,'ptr_tx'))for(const t of sql.prepare('SELECT tid,tidv,n_exons,mrna_len,cds_len,pep_len,protein_id,primary_iso FROM ptr_tx WHERE gene=?').all(gene))txAttrs[t.tid]=t;
   const summary=x=>({
    id:x.id,protein:x.protein,product:x.product,cdsLen:x.cds_len,aaLen:x.aa_len,
    complete:!!x.complete,selected:x.id===picked.id,gffPartial:!!x.gff_partial,
    cds:x.cds,aa:x.aa,chr:x.chr,strand:x.strand,
    mrnaLen:txAttrs[x.id]?.mrna_len??null,nExons:txAttrs[x.id]?.n_exons??null,
    proteinId:(txAttrs[x.id]?.protein_id??x.protein)||''
   });
   let ptrGene=null,annotation=null,aliases=[],deg=[],degSummary={total:0,datasets:[]};
   if(this._table(sql,'ptr_gene'))ptrGene=sql.prepare('SELECT * FROM ptr_gene WHERE gene=?').get(gene)||null;
   if(this._table(sql,'ptr_func')){
    const fn=sql.prepare('SELECT * FROM ptr_func WHERE gene=?').get(gene);
    const split=s=>String(s||'').split(/[;；]\s*/).map(x=>x.trim()).filter(Boolean);
    if(fn)annotation={symbol:fn.symbol||'',protein:fn.protein||'',goBp:split(fn.go_bp),goMf:split(fn.go_mf),goCc:split(fn.go_cc),
     goBpRaw:fn.go_bp||'',goMfRaw:fn.go_mf||'',goCcRaw:fn.go_cc||'',family:fn.family||'',pfam:split(fn.pfam),interpro:split(fn.interpro),
     pfamRaw:fn.pfam||'',interproRaw:fn.interpro||'',nUniprot:fn.n_uniprot??0};
   }
   if(this._table(sql,'ptr_alias')){
    const seen=new Set([gene,picked.id]);
    const add=x=>{if(x&&!seen.has(x)){seen.add(x);aliases.push(x)}};
    add(meta.acc);
    for(const q of [gene,picked.id,picked.protein,picked.id+'.v4.1',gene+'.v4.1']){
     for(const a of sql.prepare('SELECT q FROM ptr_alias WHERE target=? COLLATE NOCASE OR q=? COLLATE NOCASE LIMIT 20').all(q,q))add(a.q);
    }
    aliases=aliases.slice(0,30);
   }
   if(this._table(sql,'ptr_deg')){
    const dr=sql.prepare('SELECT dataset,contrast_id,treatment,duration,tissue,comparison,log2fc,pval,padj,direction,n_rep,note FROM ptr_deg WHERE base=? ORDER BY dataset,contrast_id').all(gene);
    deg=dr.map(x=>({...x}));
    const by={};
    for(const x of dr){const d=by[x.dataset]||(by[x.dataset]={dataset:x.dataset,count:0,up:0,down:0});d.count++;if(x.direction==='up')d.up++;else if(x.direction==='down')d.down++;}
    degSummary={total:dr.length,datasets:Object.values(by).sort((a,b)=>b.count-a.count)};
   }
   const result={
    found:true,gene,contig:meta.contig||picked.chr,chr:meta.alias||meta.contig||picked.chr,
    lo:meta.lo??picked.lo,hi:meta.hi??picked.hi,strand:meta.strand||picked.strand,acc:meta.acc||'',
    selectedId:picked.id,transcript:{...summary(picked)},
    transcripts:rows.map(summary),
    ptrGene,annotation,aliases,degSummary,deg:deg.slice(0,500),degTotal:deg.length
   };
   if(r.viaAlias)result.viaAlias=r.viaAlias;
   return result;
  }finally{sql.close()}
 }
 lookup(raw){return this._lookup(raw,false)}
 lookupMany(queries){
  expect(Array.isArray(queries)&&queries.length>=1&&queries.length<=60,'批量查询需要 1–60 个登录号。');
  return {results:queries.map(q=>({query:String(q),...this._lookup(q,true)}))};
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
 async homolog(data,signal){
  return require('./homolog.cjs').analyze(this,data||{},signal);
 }
 async primerDesign(data,signal){
  return require('./primer.cjs').design(this,data||{},signal);
 }
 async primerSpecificity(data,signal){
  return require('./primer.cjs').specificity(this,data||{},signal);
 }
 async primerCheck(data,signal){
  return require('./primer.cjs').check(this,data||{},signal);
 }
 vectors(){
  return require('./primer.cjs').vectorList(this);
 }
 vectorScheme(data){
  return require('./primer.cjs').vectorScheme(this,data||{});
 }
 heatmap(data){
  return require('./heatmap.cjs').buildMatrix(this,data||{});
 }
 datasets(){
  return require('./heatmap.cjs').listDatasets(this);
 }
 topHeatmapGenes(data){
  const mod=require('./heatmap.cjs');
  return mod.topGenesForDataset?mod.topGenesForDataset(this,data||{}):{ok:false,error:'未实现 topGenesForDataset'};
 }
 async template(data={},signal){
  const source=String(data.source||'');
  const raw=String(data.id||'').trim();
  expect(raw&&raw.length<=80&&/^[A-Za-z0-9_.-]+$/.test(raw),'请输入有效的模板 ID（字母、数字、点、下划线）。');
  if(source==='promoter741'){
   const sql=new DatabaseSync(path.join(this.refs,'promoters.sqlite'),{readOnly:true});
   try{
    const r=sql.prepare('SELECT gene_acc,gene_name,chr,chr_alias,strand,tss,upstream,seq FROM pt741_promoter WHERE gene_acc=? OR gene_name=? LIMIT 1').get(raw,raw);
    expect(r,`741 启动子库未找到 ${raw}。请填写 741 基因登录号（GWHGBJCQ…）或基因名（P.x_tomentosa…）。`);
    return {ok:true,sequence:r.seq.toUpperCase(),name:`${r.gene_acc} (${r.gene_name}) 启动子`,source:'741启动子',
     length:r.seq.length,meta:r,warning:'741 启动子为参考基因组 TSS 上游 2000 bp（表内已按转录方向给出），请核对 5′→3′ 方向后使用。'};
   }finally{sql.close()}
  }
  if(source==='cds741'){
   let tid=raw;
   if(!/^GWHTBJCQ\d+$/i.test(raw)){
    const sql=new DatabaseSync(path.join(this.refs,'promoters.sqlite'),{readOnly:true});
    try{
     const r=sql.prepare('SELECT tid,gene_acc,gene_name,protein_id FROM pt741_tx WHERE gene_acc=? OR gene_name=? OR tid=? ORDER BY primary_iso DESC,cds_len DESC LIMIT 1').get(raw,raw,raw);
     expect(r,`741 转录本表未找到 ${raw}。请填写 CDS 条目（GWHTBJCQ…）、基因登录号（GWHGBJCQ…）或基因名（P.x_tomentosa…）。`);
     tid=r.tid;
    }finally{sql.close()}
   }else{tid=raw.toUpperCase()}
   const {dir}=this.target('cds');
   const {out}=await this.execute('blastdbcmd',['-db','ref','-entry',tid,'-outfmt','%s'],dir,{signal,maxBytes:8*1024*1024});
   const seq=out.replace(/\s/g,'').toUpperCase();
   expect(seq.length>=30,`741 CDS 库未找到有效序列 ${tid}。`);
   return {ok:true,sequence:seq,name:tid,source:'741 CDS',length:seq.length,meta:{tid},warning:''};
  }
  if(source==='ptr_cds'||source==='ptr_rna'){
   const got=this._lookup(raw,true);
   expect(got.found,got.error||`未找到 ${raw}。`);
   if(source==='ptr_cds'){
    const tx=got.transcript;
    expect(tx&&tx.cds&&tx.cds.length>=30,`转录本 ${tx?.id||raw} 没有可用 CDS。`);
    return {ok:true,sequence:tx.cds.toUpperCase(),name:tx.id+' CDS',source:'毛果杨 v4.1 CDS（仅参考）',length:tx.cds.length,meta:{tx:tx.id,gene:got.gene},
     warning:'课题规则 C1：毛白杨引物设计禁止直接用毛果杨 v4.1 序列作模板；此序列仅供比对/参考，正式下单请改用 741 或实测序列。'};
   }
   const sql=new DatabaseSync(path.join(this.refs,'genes.sqlite'),{readOnly:true});
   try{
    const row=sql.prepare('SELECT mrna FROM ptr_tx WHERE tid=?').get(got.selectedId);
    expect(row&&row.mrna&&row.mrna.length>=30,`转录本 ${got.selectedId} 没有 mRNA 序列。`);
    return {ok:true,sequence:row.mrna.toUpperCase(),name:got.selectedId+' mRNA',source:'毛果杨 v4.1 mRNA（仅参考）',length:row.mrna.length,meta:{tx:got.selectedId,gene:got.gene},
     warning:'课题规则 C1：毛白杨引物设计禁止直接用毛果杨 v4.1 序列作模板；此序列仅供比对/参考，正式下单请改用 741 或实测序列。'};
   }finally{sql.close()}
  }
  throw new Error('未知模板来源。');
 }
 async extractRegion(data,signal){
  const {key,id,lo,hi,strand}=data;
  expect(typeof key==='string'&&Object.hasOwn(genomeReferences,key),'请选择内置基因组参考库；不支持 CDS、蛋白、转录本或自建库。');
  expect(typeof id==='string'&&/^[a-z0-9_][a-z0-9_.|-]{0,510}$/i.test(id)&&id.toLowerCase()!=='all','请输入一个有效的染色体或 scaffold ID。');
  expect(inRange(lo,1,2147483647)&&inRange(hi,1,2147483647),'起止坐标必须为从 1 开始的正整数。');
  expect(lo<=hi,'起点不得大于终点；提取负链时请选择负链，不要交换坐标。');
  expect(hi-lo<5000000,'单次最多提取 5,000,000 bp。');
  expect(strand==='+'||strand==='-','请选择输出链（+ 或 -）。');
  const {dir}=this.target(key);
  const {out}=await this.execute('blastdbcmd',['-db','ref','-entry',id,'-outfmt','%l'],dir,{signal,maxBytes:4096});
  const length=Number(out.trim());
  expect(/^\d+$/.test(out.trim())&&Number.isSafeInteger(length)&&length>0,'无法确定所选染色体的唯一长度，请核对参考库和 ID。');
  expect(hi<=length,`坐标超出 ${id} 的范围（1–${length}）。`);
  const {sequence}=await this.extract({key,id,lo,hi,reverse:strand==='-'},signal);
  const reference=genomeReferences[key];
  const fasta=`>${id}:${lo}-${hi}(${strand}) reference=${reference} db=${key} coordinate=1-based-closed\n${sequence.match(/.{1,70}/g).join('\n')}\n`;
  return {ok:true,reference,key,id,lo,hi,strand,length,bp:sequence.length,fasta};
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
