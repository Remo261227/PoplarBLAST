'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const os=require('node:os');
const {gzipSync}=require('node:zlib');
const {Blast,tools,expect,cleanup}=require('./engine.cjs');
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
