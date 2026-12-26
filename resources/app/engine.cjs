'use strict';
const fs=require('node:fs');
const fsp=fs.promises;
const path=require('node:path');
const os=require('node:os');
const {randomUUID}=require('node:crypto');
const {spawn}=require('node:child_process');
const {createGunzip}=require('node:zlib');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const {DatabaseSync}=require('node:sqlite');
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
