'use strict';
const $=id=>document.getElementById(id);
const send=(op,rest={})=>window.poplar.send(op,rest);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n).toLocaleString("en-US");
const sign=n=>(n>0?'+':'')+n;
const icons={
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M9 9a3 3 0 1 1 4.4 2.65Q12 12.3 12 14M12 17h.01',
  plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19L19 5',
  right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
  dna:'M5 2C5 13 19 11 19 22M19 2C19 13 5 11 5 22M6 5h12M6 19h12M9 8h6M9 16h6',
  prot:'M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M15 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6.5 8.5l4 7M17.5 8.5l-4 7M8 6h8',
  file:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
  settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 0-4 0 2 2 0 1 0 4 0M17 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0M11 18a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  search:'M18.5 10.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16.3 16.3L22 22',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2M15 5V4q0-1-2-1H5q-2 0-2 2v8q0 2 2 2',
  info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v6M12 7h.01',
  target:'M12 2v4M12 18v4M2 12h4M18 12h4M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{const d=b.closest('dialog');if(d.id==='cas9Dialog'&&busy)return;d.close()});
const dbs=[
 {key:'ptr',name:'毛果杨 v4.1 · 基因组',title:'毛果杨 v4.1 · Nisqually-1',kind:'默认参考基因组 · 毛果杨（模式树种）',acc:'GCA_000002775.4',metrics:[['组装长度','392.2','Mb'],['染色体','19','条'],['注释基因','34,699','个']],caption:'毛果杨 v4.1 默认参考基因组：19 条染色体，另含 27 条未锚定 scaffold；支持 Potri. 登录号本地检索。'},
 {key:'pt741',name:'毛白杨 741 · 基因组',title:'毛白杨 741 · 三倍体',kind:'毛白杨参考基因组',acc:'GWHBJCQ00000000',metrics:[['组装长度','1.507','Gb'],['染色体','57','条'],['注释基因','91,397','个']],caption:'19 个同源组，每组 3 条染色体。比对还包含 16,287 条未锚定序列。'},
 {key:'gm15',name:'毛白杨 GM15 · PTv2 基因组',title:'毛白杨 GM15 · PTv2',kind:'毛白杨参考基因组',acc:'GCA_018804465.1',metrics:[['组装长度','739.8','Mb'],['染色体','38','条'],['注释基因','60,139','个']],caption:'19 个同源组，每组 2 条染色体。比对还包含 2,367 条未锚定序列。'},
 {key:'cds',name:'毛白杨 741 · CDS',title:'毛白杨 741 · CDS',kind:'毛白杨 741 编码序列库',acc:'GWHBJCQ00000000',metrics:[['总长度','139.3','Mb'],['编码序列','101,227','条'],['最长序列','26,949','bp']]},
 {key:'pep',name:'毛白杨 741 · 蛋白质',title:'毛白杨 741 · 蛋白质',kind:'毛白杨 741 蛋白质库',acc:'GWHBJCQ00000000',prot:true,metrics:[['总长度','46.3','M aa'],['蛋白序列','101,227','条'],['最长序列','8,982','aa']]}
];
const examples=[
  '>741_cds_full GWHTBJCQ000002 完整CDS\nATGAGTTCACCTAATTCCCATGATTATCAGGAACAAGATCAAGAAGAAGAGATTAATCCACCGACACCAACAACAGCATTCCATACGCGTCAGTTGCTAGTCAGTTGCGCAGATCTCATTTCTCAATCTGACTTCTCCGCCGCTCAACGCCTTCTCTCCCATCTTTTGTCCACCTACAACTCTTCTCCTCATGGTGACTCCGCTGAGAGGTTGGTTCATCAATTTGTTCGAGCCCTCTCTCTCCGCCTTAATCGCCGTGCCAATCCCGCTAGGAGTACTACTACTGCTCCTCTTGTTTTCAATATGAACAGCATAGCTCCTCCTCCTCCTTGTACTACTACAAATACTAATAATAACAAGAGGATGGTGATCAGCTATAAGTCGATGGATCAGGACACTCTTCAGTCTTGCTATTTGTCTTTGAATCAGATCACCCCATTCATAAGATTCAGCCATCTAACTGCCAATCAGGCTATCTTGGAAGCCATACAAGTAGGGCAGCAAGCCATTCACATCATAGATTTTGATATTATGCATGGGGTGCAATGGCCTCCATTGATGCAAGCTTTGGCCGACCGATCTAACAACACTCTTCATCCTCCTCCTATGCTTCGGATCACAGGGACTGGTCATGATTTGAGCATCCTCCAAAGGACTGGGGATCGCCTTTTGAAATTTGCCCACTCCTTGGGCCTCAGGTTCCAATTCCATCCTCTTCTTCTTCTCAACAATGACCCTGCCTCTCTTGCCCTCTATCTCCCCTCAGCAATTACTCTTCTCCCAGATGAAGCCCTGGCGGTGAACTGCGTGTTGTGTCTTCACCGGTTCCTTATGGATGATTCTCGTGAACTGCTCCTTTTACTCCATAAAATCAAGGCCTTGAACCCCAATGTGGTGACGGTTGCTGAAAGGGAAGCCAACCACAACCACCTTCTCTTCTTGCAGAGGTTCCTGGAGGCCTTGGATCACTATACAGCTCTCTTCGACTCCCTAGAGGCAACCGTACCACCAAACAGCGAGGAGAGACTTGCAGTTGAGCAGATATGGTTTGGGAGAGAGATAATGGACATCGTAGCAGCAGAGGGAGAAGGAAGAAGAGAAAGGCACCAGAGGTTCGAGACATGGGAAATGATGCTAAAGAGTTCAGGGTTTAGCAACGTTCCATTGAGTCCCTTTGCACTTTCACAGGCCAAGCTCTTACTAAGGCTCCATTATCCTTCTAAGGGCTATCAGCTTCAGATTGTCAACAATTCTTTCTTCTTGGGTTGGCAAAATCATTCCCTCTTCTCTGTCTCTTCATGGCACTAG',
  '>741_protein_full GWHPBJCQ000002 完整蛋白\nMSSPNSHDYQEQDQEEEINPPTPTTAFHTRQLLVSCADLISQSDFSAAQRLLSHLLSTYNSSPHGDSAERLVHQFVRALSLRLNRRANPARSTTTAPLVFNMNSIAPPPPCTTTNTNNNKRMVISYKSMDQDTLQSCYLSLNQITPFIRFSHLTANQAILEAIQVGQQAIHIIDFDIMHGVQWPPLMQALADRSNNTLHPPPMLRITGTGHDLSILQRTGDRLLKFAHSLGLRFQFHPLLLLNNDPASLALYLPSAITLLPDEALAVNCVLCLHRFLMDDSRELLLLLHKIKALNPNVVTVAEREANHNHLLFLQRFLEALDHYTALFDSLEATVPPNSEERLAVEQIWFGREIMDIVAAEGEGRRERHQRFETWEMMLKSSGFSNVPLSPFALSQAKLLLRLHYPSKGYQLQIVNNSFFLGWQNHSLFSVSSWH'
];
const CODON={TTT:'F',TTC:'F',TTA:'L',TTG:'L',CTT:'L',CTC:'L',CTA:'L',CTG:'L',ATT:'I',ATC:'I',ATA:'I',ATG:'M',GTT:'V',GTC:'V',GTA:'V',GTG:'V',TCT:'S',TCC:'S',TCA:'S',TCG:'S',CCT:'P',CCC:'P',CCA:'P',CCG:'P',ACT:'T',ACC:'T',ACA:'T',ACG:'T',GCT:'A',GCC:'A',GCA:'A',GCG:'A',TAT:'Y',TAC:'Y',TAA:'*',TAG:'*',CAT:'H',CAC:'H',CAA:'Q',CAG:'Q',AAT:'N',AAC:'N',AAA:'K',AAG:'K',GAT:'D',GAC:'D',GAA:'E',GAG:'E',TGT:'C',TGC:'C',TGA:'*',TGG:'W',CGT:'R',CGC:'R',CGA:'R',CGG:'R',AGT:'S',AGC:'S',AGA:'R',AGG:'R',GGT:'G',GGC:'G',GGA:'G',GGG:'G'};
const STOP=new Set(['TAA','TAG','TGA']);
const POTRI_RE=/^Potri\.(?:\d{3}G\d{6}|T\d{6})(?:\.\d+)?$/i;
let blastVersion='', protein=false, db=dbs[0],busy='',initialized=false,active=null,previous=null,lastRun=null,rows=[],filtered=[],page=0,index=0,timer,startTime,toastTime,extracting,currentTab='nuc';
let lookupReq=0,geneReq=0,geneView=null,domainReq=0,cas9CheckReq=0,cas9CheckedSeq='',cas9Source='custom',cas9LastResult=null,fromPotriInput='',fromIncompleteInput='';
const pageSize=60;
const program=()=> db.prot ? (protein?'blastp':'blastx') : (protein?'tblastn':'blastn');
function message(s=''){
 const el=$('detail').open?$('extractError'):$('error');
 el.textContent=s;el.hidden=!s;
}
function toast(s){
 const el=$('toast');(document.querySelector('dialog[open]')||document.body).append(el);el.hidden=false;el.textContent=s;
 clearTimeout(toastTime);toastTime=setTimeout(()=>el.hidden=true,2600);
}
function view(name){for(const id of ['home','gene','busy','results']) $(id).hidden=id!==name}
function cleanSeq(raw){return String(raw||'').split(/\r?\n/).filter(l=>!l.trim().startsWith('>')).join('').replace(/\s+/g,'').toUpperCase()}
function classifyCds(raw){
 const s=cleanSeq(raw);
 if(/[^ACGT]/.test(s))return {ok:false,kind:'chars',message:'你看看这是cds吗？'};
 if(s.length<3)return {ok:false,kind:'no_atg_stop',message:'没有ATG或终止密码子'};
 const terminal=s.length%3===0&&STOP.has(s.slice(-3));
 let internal=false;
 for(let i=0;i+3<=s.length;i+=3){
   if(STOP.has(s.slice(i,i+3))&&!(terminal&&i+3===s.length)){internal=true;break}
 }
 if(internal)return {ok:false,kind:'internal_stop',message:'该基因内部含有终止密码子，请检查序列'};
 if(!s.startsWith('ATG')||!terminal)return {ok:false,kind:'no_atg_stop',message:'没有ATG或终止密码子'};
 let aa='';
 for(let i=0;i+3<=s.length;i+=3){const c=s.slice(i,i+3);if(STOP.has(c))break;aa+=CODON[c]||'X'}
 return {ok:true,kind:'cds',cds:s,aa,message:''};
}
function potriState(text){
 const t=String(text||'').trim();
 if(!t||!/^Potri\./i.test(t))return {state:'none'};
 if(POTRI_RE.test(t))return {state:'valid',acc:t};
 return {state:'invalid',message:'Potri. 登录号格式应为 Potri.001G473200、Potri.001G473200.1 或 Potri.T001500(.1)，仅支持毛果杨登录号。'};
}
function isPtrTemplate(input){
 const t=String(input??$('query').value);
 if(fromPotriInput&&t===fromPotriInput)return true;
 return /^>[^\n]*Potri\./im.test(t)||/^Potri\./i.test(t.trim());
}
function primaryGene(r){
 if(r.spans&&r.spans.length){const s=r.spans.find(x=>/^Potri\./i.test(x[0]))||r.spans[0];return s[0]}
 return r.gene?r.gene.trim():'';
}
function safeName(s){return String(s||'file').replace(/[^a-zA-Z0-9_.\-\u4e00-\u9fff]/g,'_').slice(0,80)}
function refreshDBs(){
 const select=$('db');select.replaceChildren();
 const groups=[
  ['毛果杨 · 模式参考基因组（默认）',dbs.filter(d=>d.key==='ptr')],
  ['毛白杨 · 参考基因组',dbs.filter(d=>d.key==='pt741'||d.key==='gm15')],
  ['毛白杨 741 · 编码与蛋白库',dbs.filter(d=>d.key==='cds'||d.key==='pep')],
  ['自建库',dbs.filter(d=>d.custom)]
 ];
 for(const [label,list] of groups){
  if(!list.length)continue;
  const og=document.createElement('optgroup');og.label=label;
  for(const d of list)og.append(new Option(d.name,d.key));
  select.append(og);
 }
 select.value=db.key;
 $('dbstat').textContent=dbs.length+' 个本地库 · 毛果杨默认';
}
function intro(){
 const key=db.key, data=chromosomes[key],el=$('home');
 const lines=Array.from({length:19},(_,i)=>'<path d="M'+(14+i*10)+' 192 Q'+(165+i*5)+' '+(142-i*5)+' '+(202+i*14)+' -24"/>').join('');
 const art='<svg viewBox="0 0 360 160" preserveAspectRatio="xMaxYMid slice"><g stroke="#98cfaa" opacity=".45" fill="none" stroke-width=".95">'+lines+'<path stroke-width="2.7" d="M-4 168Q174 154 356 -8"/>'+Array.from({length:13},(_,i)=>'<path d="M'+(i*23+25)+' '+(165-i*5-i*i*.55)+'Q'+(i*23+93)+' '+(156-i*3-i*i*.65)+' 385 '+(201-i*10)+'"/>').join('')+'</g></svg>';
 let html='<div class="hero">'+art+'<div class="eyebrow">'+esc(db.kind||'自建'+(db.prot?'蛋白质':'核酸')+'库')+'</div><h1>'+esc(db.title||db.name)+'</h1><p>'+esc(db.acc||db.file)+'</p></div><div class="overview">';
 if(db.metrics) html+='<div class="metrics">'+db.metrics.map(([label,v,unit])=>'<div><p>'+label+'</p><strong>'+v+'</strong><small>'+unit+'</small></div>').join('')+'</div>';
 if(data){
   const colors=['#18735e','#6eb39c','#c1d978'], names=key==='pt741'?['.1','.2','.3']:key==='gm15'?['A','D']:[];
   html+='<div class="chart"><div class="titleRow"><h3>染色体长度</h3>'+(names.length?'<div class="legend">'+names.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+s+'</span>').join('')+'</div>':'')+'</div><div class="plot">';
   for(let i=0;i<=5;i++)html+='<div class="grid" style="bottom:'+i*20+'%"><span>'+i*10+(i===5?' Mb':'')+'</span></div>';
   for(let i=1;i<=19;i++){
     const group=data.filter(c=>c[0]===i);
     html+='<div class="group" data-group="'+i+'"><span>'+i+'</span>'+group.map((c,j)=>'<i title="'+c[3]+'  '+num(c[2])+' bp  ·  '+c[4]+'" style="height:'+c[2]/500000+'%;background:'+colors[j]+'"></i>').join('')+'</div>';
   }
   html+='</div><div class="caption" id="chromNote">'+db.caption+'</div></div>';
 }else if(db.acc){
   html+='<div><h3>坐标与注释</h3><p style="margin-top:10px">本库来自 clone 741 的配套注释。命中位置以'+(db.prot?'氨基酸（aa）':'编码序列碱基（bp）')+'计。点击结果行，可查看原始基因和转录本 ID，也可以保存完整目标序列。</p><p style="margin-top:10px">若要获取染色体上的位置或两侧 DNA，请将目标数据库切换到对应的基因组。</p></div>';
 }else html+='<div><h3>本地 FASTA 索引</h3><p style="margin:10px 0">'+esc(db.stat)+'</p><button class="secondary" id="showDB">在资源管理器中显示</button></div>';
 const tip=key==='ptr'
  ? '默认参考基因组：毛果杨 v4.1 已置顶并支持 Potri. 基因/转录本详情、结构域与 CDS 自动翻译 TBLASTN；全部毛白杨库在下方单独分组。'
  : (db.acc?'可先点击「载入示例」，再按「开始比对」查看示例命中。':'请粘贴或导入要查询的序列。');
 html+='<div class="hint">'+icon('info')+'<div><h3>'+program().toUpperCase()+' · '+(protein?'蛋白质':'核酸')+'查询</h3><p>'+$('method').textContent+'。'+tip+'</p></div></div></div>';
 el.innerHTML=html;
 if($('showDB'))$('showDB').onclick=()=>send('show',{key});
 el.querySelectorAll('[data-group]').forEach(g=>{
  g.onmouseenter=()=>{$('chromNote').textContent=data.filter(c=>c[0]===+g.dataset.group).map(c=>c[3]+'   '+num(c[2])+' bp').join('　·　')};
  g.onmouseleave=()=>{$('chromNote').textContent=db.caption};
 });
 view('home');
}
function mode(p){
 if(busy)return;
 const isSample=examples.includes($('query').value);
 protein=p;
 if(isSample)$('query').value=examples[+p];
 $('dna').setAttribute('aria-pressed',String(!p));
 $('protein').setAttribute('aria-pressed',String(p));
 $('query').placeholder=p?'粘贴氨基酸单字母序列或 FASTA\n可一次查询多条蛋白质序列':'粘贴 DNA、RNA 或 FASTA\n或只输入毛果杨登录号 Potri.001G473200';
 $('tool').textContent=program().toUpperCase();
 $('method').textContent=({blastn:'在目标核酸序列中搜索正、负链匹配',tblastn:'将目标核酸按六个阅读框翻译后比对',blastp:'直接搜索与查询相似的蛋白质',blastx:'将查询核酸按六个阅读框翻译后搜索蛋白库'})[program()];
 $('taskWrap').hidden=program()!=='blastn';
 inspect();intro();
}
function parse(text){
 if(text.length>3*1024*1024)throw Error('查询文件过大，请分批提交。');
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
 const records=[];let rec,plain=false;
 for(let raw of lines){
   const line=raw.trim();if(!line)continue;
   if(line.startsWith('>')){
     if(plain)throw Error('第一条序列缺少标题。多条记录请使用 FASTA，每个标题行以 > 开头。');
     rec={name:line.slice(1).trim().replace(/\s+/g,' ')||'Query_'+(records.length+1),seq:''};
     records.push(rec);continue;
   }
   if(!rec){plain=true;rec={name:'Query_1',seq:''};records.push(rec)}
   rec.seq+=line.replace(/\s/g,'').toUpperCase();
 }
 if(records.length>100)throw Error('每批最多 100 条查询，请分批提交。');
 let total=0;
 for(const [i,r] of records.entries()){
   if(!r.seq)throw Error('第 '+(i+1)+' 条序列为空，请检查 FASTA 标题。');
   if(r.name.length>500)r.name=r.name.slice(0,500);
   const bad=r.seq.match(protein?/[^A-Z*]/g:/[^ACGTURYSWKMBDHVN]/g);
   if(bad){const err=Error('第 '+(i+1)+' 条序列含无效字符「'+[...new Set(bad)].slice(0,8).join(' ')+'」。'+(!protein&&/[EFILPQZOJX*]/.test(r.seq)?'如为氨基酸，请选择「蛋白质」。':'请移除行号、缺口或其他符号。'));err.code='invalid_chars';throw err}
   if(!protein)r.seq=r.seq.replace(/U/g,'T');
   if(r.seq.length>100000)throw Error('单条查询最长为 10 万字符。大型参考序列请用「添加库」。');
   total+=r.seq.length;
 }
 if(total>1000000)throw Error('查询总长度超过 100 万，请分批提交。');
 return records;
}
function options(records){
 const short=records.some(r=>r.seq.length<30);
 const tool=program();
 let task=tool;
 if(tool==='blastn')task=$('task').value==='auto'?(short?'blastn-short':'blastn'):$('task').value;
 if(tool==='blastp'&&short)task='blastp-short';
 const def=task.endsWith('short')?'1000':'1e-5';
 const evalue=Number($('ev').value.trim()||def);
 return {tool,task,def,evalue,targets:Number($('targets').value),hsps:Number($('hsps').value),filter:$('filter').checked};
}
function inspect(){
 if(!$('results').hidden&&lastRun){$('revision').hidden=$('query').value===lastRun.input;}
 message();let recs=[],warning='';
 const text=$('query').value,ps=potriState(text);
 $('lookupHint').hidden=true;
 if(ps.state==='valid'){
   $('tool').textContent='GENE';$('runLabel').textContent='检索基因';
   $('count').textContent='毛果杨登录号';$('clear').disabled=!text||!!busy;
   $('lookupHint').hidden=false;$('lookupHint').textContent='检测到毛果杨登录号 '+ps.acc+'：点击「检索基因」打开本地基因详情页（不运行 BLAST）。';
   $('typeHint').hidden=true;$('preview').textContent='本地基因检索';
   return;
 }
 $('runLabel').textContent='开始比对';
 if(ps.state==='invalid'){warning=ps.message}
 else try{recs=parse(text)}catch(e){warning=e.message}
 if(!warning)$('tool').textContent=program().toUpperCase();
 const n=recs.reduce((s,r)=>s+r.seq.length,0);
 $('count').textContent=warning?'检查输入':recs.length+' 条序列  ·  '+num(n)+(protein?' aa':' nt');
 $('clear').disabled=!text||!!busy;
 if(!warning&&protein&&recs.some(r=>/^[ACGTUN]+$/.test(r.seq)&&r.seq.length>=10))warning='包含仅由 A、C、G、T、U、N 组成的序列，请确认是否为蛋白质。';
 if(!warning&&recs.length&&program()==='tblastn'&&recs.some(r=>r.seq.length<25))warning='短肽可能无法得到显著命中。可适当放宽 E 值，或改用注释蛋白库。';
 $('typeHint').hidden=!warning;$('typeHint').textContent=warning;
 const opt=options(recs);
 $('ev').placeholder='自动（'+opt.def+'）';
 $('preview').textContent=(opt.task.endsWith('short')?'短序列 · ':'')+'E ≤ '+($('ev').value.trim().slice(0,10)||opt.def);
}
function showCdsNotice(messages){
 const list=Array.isArray(messages)?messages:[messages];
 $('cdsNoticeText').textContent=list.join('\n');
 if(!$('cdsNotice').open)$('cdsNotice').showModal();
}
function run(){
 if(busy||!initialized||document.querySelector('dialog[open]'))return;
 try{
   const rawText=$('query').value,trimmed=rawText.trim();
   const annotatedIncomplete=!protein&&!!fromIncompleteInput&&rawText===fromIncompleteInput;
   const ps=potriState(rawText);
   if(ps.state==='valid'){lookupGene(ps.acc);return}
   if(ps.state==='invalid')throw Error(ps.message);
   const queries=parse(rawText),opts=options(queries);
   if(!queries.length){$('query').focus();throw Error('请先粘贴序列、导入文件或载入示例。')}
   const minimum=({blastn:11,'blastn-short':7,megablast:28,blastp:3,'blastp-short':2,tblastn:3,blastx:9})[opts.task];
   if(queries.some(r=>r.seq.length<minimum))throw Error('当前模式的查询序列至少需要 '+minimum+(protein?' aa。':' nt。'));
   if(!(opts.evalue>0&&opts.evalue<=1e6)||!Number.isInteger(opts.targets)||opts.targets<1||opts.targets>500||!Number.isInteger(opts.hsps)||opts.hsps<1||opts.hsps>100){
     $('params').open=true;throw Error('请检查参数。E 值须大于 0 且不超过 1e6，目标数为 1–500，片段数为 1–100。');
   }
   message();
   const isPair=!protein&&!db.prot&&opts.tool==='blastn';
   let cdsInfo=[],translations=[],invalidCds=[],aaQueries=[],messages=[];
   if(isPair){
     cdsInfo=queries.map((q,i)=>{
       const c=classifyCds(q.seq);
       if(annotatedIncomplete&&c.ok)return {index:i,name:q.name,...c,ok:false,kind:'annotated_incomplete',message:'该转录本注释为不完整 CDS，仅运行 BLASTN，不自动翻译。'};
       return {index:i,name:q.name,...c};
     });
     for(const c of cdsInfo){
       if(c.ok){translations.push({index:c.index,name:c.name,aa:c.aa,cds:c.cds});if(c.aa.length>=3)aaQueries.push({index:c.index,aa:c.aa})}
       else{invalidCds.push({index:c.index,name:c.name,kind:c.kind,message:c.message});if(!messages.includes(c.message))messages.push(c.message)}
     }
     if(messages.length)showCdsNotice(messages);
   }
   active={queries,db,input:rawText,...opts,pair:isPair,cdsInfo,translations,invalidCds,aaQueries};
   setBusy('results');
   if(isPair){
     $('busyTitle').textContent=aaQueries.length?'正在运行 BLASTN + TBLASTN':'正在运行 BLASTN';
     send('searchPair',{key:db.key,task:opts.task,evalue:opts.evalue,targets:opts.targets,hsps:opts.hsps,filter:opts.filter,sequences:queries.map(q=>q.seq),aaQueries});
   }else{
     send('search',{key:db.key,tool:opts.tool,task:opts.task,evalue:opts.evalue,targets:opts.targets,hsps:opts.hsps,filter:opts.filter,sequences:queries.map(q=>q.seq)});
   }
 }catch(err){
   message(err.message);
   if(!protein&&err.code==='invalid_chars')showCdsNotice(['你看看这是cds吗？',err.message]);
 }
}
function lookupGene(acc){
 const req=++geneReq;
 setBusy('lookup');
 $('busyTitle').textContent='正在检索毛果杨基因';
 send('lookup',{query:acc,reqId:req});
}
function setBusy(kind){
 if(busy===kind)return;
 busy=kind;clearInterval(timer);
 for(const id of ['dna','protein','db','demo','file','add','test','query','task','ev','targets','hsps','filter','run','clear','cas9Open'])$(id).disabled=!!kind;
 $('clear').disabled=!!kind||!$('query').value;
 $('run').hidden=!!kind;$('stop').hidden=!kind;$('stop').disabled=false;
 for(const id of ['getseq','whole','backHit','nextHit','closeDetail'])$(id).disabled=!!kind;
 if(kind){
   startTime=performance.now();
   if(kind==='sequence'){$('getseq').textContent='提取中…';return}
   if(kind==='cas9'){$('closeCas9').disabled=true;return}
   $('busyTitle').textContent=kind==='added'?'正在建立本地索引':kind==='lookup'?'正在检索毛果杨基因':'正在运行 '+program().toUpperCase();
   const elapsed=()=>$('timer').textContent='已用时 '+((performance.now()-startTime)/1000).toFixed(1)+' 秒';
   elapsed();timer=setInterval(elapsed,200);view('busy');
 }else{
   $('getseq').textContent='提取序列';$('backHit').disabled=index<=0;$('nextHit').disabled=index>=filtered.length-1;
   $('closeCas9').disabled=false;
   $('export').disabled=!filtered.length;
 }
}
function unpack(v,qmap){
 const [q,id,pid,len,a,b,c,d,ev,score,qlen,slen,qf,sf,mis,gaps,qs,ss,title,label,spans]=v;
 const get=k=>title.match(new RegExp('(?:^|\\s)'+k+'=(\\S+)'))?.[1]||'';
 const gene=spans?.map(s=>s[0]).join(', ')||get('OriGeneID');
 const acc=spans?.map(s=>s[1]).join(', ')||get('Gene');
 const qi=qmap?qmap[Number(q.slice(1))-1]:Number(q.slice(1))-1;
 const chr=label||get('OriSeqID');
 const cov=(Math.abs(+b-+a)+1)*100/+qlen;
 const name=previous?.queries?.[qi]?.name||('Query_'+(qi+1));
 return {qi,id,pid:+pid,len:+len,a:+a,b:+b,c:+c,d:+d,ev,expect:+ev,score:+score,qlen:+qlen,slen:+slen,qf:+qf,sf:+sf,mis:+mis,gaps:+gaps,qs,ss,title:title.trim(),chr,gene,acc,cover:cov,spans,transcript:get('OriID'),name};
}
function handleSingle(data){
 const elapsed=((performance.now()-startTime)/1000).toFixed(2);
 lastRun={...active,elapsed,threads:data.threads,pair:false,single:data,tool:active.tool,task:active.task};
 setBusy('');
 previous={...lastRun,qmap:null,qIndices:lastRun.queries.map((_,i)=>i)};
 rows=(data.rows||[]).map(v=>unpack(v,null));
 currentTab='single';
 paintResults();
}
function handlePair(data){
 const elapsed=((performance.now()-startTime)/1000).toFixed(2);
 lastRun={...active,elapsed,threads:data.threads,pair:true,nucleotide:data.nucleotide,translated:data.translated,aaMap:data.map||[]};
 setBusy('');
 const nucRows=lastRun.nucleotide?.rows||[],aaRows=lastRun.translated?.rows||[];
 renderTab(nucRows.length||!aaRows.length?'nuc':'aa');
}
function renderTab(mode){
 if(!lastRun?.pair)return;
 currentTab=mode;
 const base=lastRun;
 if(mode==='aa'){
   previous={...base,tool:'tblastn',task:'tblastn',qmap:base.aaMap||[],qIndices:(base.translations||[]).map(t=>t.index)};
   rows=(base.translated?.rows||[]).map(v=>unpack(v,previous.qmap));
 }else{
   previous={...base,tool:base.tool,task:base.task,qmap:null,qIndices:base.queries.map((_,i)=>i)};
   rows=(base.nucleotide?.rows||[]).map(v=>unpack(v,null));
 }
 paintResults();
}
function paintResults(){
 $('revision').hidden=true;
 const base=lastRun,isPair=!!base?.pair;
 $('resultTabs').hidden=!isPair;
 $('aaInfo').hidden=true;$('aaInvalid').hidden=true;
 $('resultTools').hidden=false;$('tableArea').hidden=false;$('resultBottom').hidden=false;
 $('cas9Open').hidden=false;
 if(isPair){
   const nucRows=base.nucleotide?.rows||[],aaRows=base.translated?.rows||[];
   $('nucCount').textContent='('+num(nucRows.length)+')';
   $('aaCount').textContent='('+(base.translations?.length?num(aaRows.length):'无')+')';
   $('tabNuc').setAttribute('aria-pressed',String(currentTab==='nuc'));
   $('tabAa').setAttribute('aria-pressed',String(currentTab==='aa'));
 }
 if(isPair&&currentTab==='aa'){
   if(!base.translations?.length){
     $('num').textContent='无氨基酸结果';
     $('desc').textContent=[base.db.name,'TBLASTN','未翻译'].join('  ·  ')+'  ·  '+base.elapsed+' 秒';
     $('warnings').hidden=true;$('export').disabled=true;
     $('resultTools').hidden=true;$('tableArea').hidden=true;$('resultBottom').hidden=true;
     $('aaInvalid').hidden=false;
     $('aaInvalidDetail').textContent='该输入不是完整 CDS：CDS 需仅含 A/T/C/G、以 ATG 起始、以终止密码子结尾、长度为 3 的倍数且无内部终止密码子。BLASTN 结果仍可在上方页签查看。';
     view('results');return;
   }
   let info='<details class="aaDetails"><summary>已自动翻译 '+base.translations.length+' 条完整 CDS 为氨基酸（点击查看序列）</summary>';
   info+=base.translations.map(t=>'<div style="margin-top:8px"><b style="font:12px var(--mono);color:#1a5847">'+esc(t.name)+' · '+t.aa.length+' aa</b><pre>'+esc(formatFasta(t.aa))+'</pre></div>').join('');
   info+='</details>';
   if(base.invalidCds?.length)info+='<div class="aaNotice">以下查询不是完整 CDS，已跳过自动翻译：'+base.invalidCds.map(c=>esc(c.name)+'（'+esc(c.message)+'）').join('；')+'</div>';
   $('aaInfo').innerHTML=info;$('aaInfo').hidden=false;
   $('desc').textContent=[base.db.name,'TBLASTN','E ≤ '+base.evalue,base.translations.length+' 条翻译查询',base.elapsed+' 秒'].join('  ·  ');
 }else if(isPair){
   $('desc').textContent=[base.db.name,(base.task||'blastn').toUpperCase(),'E ≤ '+base.evalue,base.queries.length+' 条查询',(base.translations?.length?'已同时运行 TBLASTN（'+base.translations.length+' 条完整 CDS）':'仅 BLASTN（未检测到完整 CDS）'),base.elapsed+' 秒'].join('  ·  ');
 }else{
   $('desc').textContent=[base.db.name,(base.task||base.tool).toUpperCase(),'E ≤ '+base.evalue,base.queries.length+' 条查询',base.elapsed+' 秒'].join('  ·  ');
 }
 const sheet=isPair?(currentTab==='aa'?base.translated:base.nucleotide):base.single;
 $('num').textContent=num(rows.length)+' 个片段';
 $('warnings').hidden=!sheet?.warning;$('warnings').open=false;
 $('warnings').querySelector('pre').textContent=sheet?.warning||'';
 const qIdx=previous.qIndices||[];
 $('qFilter').replaceChildren(new Option('全部查询','all'),...qIdx.map(i=>new Option((i+1)+' · '+previous.queries[i].name,String(i))));
 $('qFilter').hidden=qIdx.length<=1;
 $('search').value='';$('sort').value='score';
 $('targetHead').textContent=qIdx.length>1?'目标 / 基因 / 查询':'目标 / 基因';
 $('coordHead').textContent='命中位置 ('+(previous.db.prot?'aa':'bp')+')';
 view('results');filter();
}
function formatFasta(seq){return String(seq||'').replace(/(.{1,60})/g,'$1\n').trim()}
function filter(){
 const key=$('sort').value,q=$('qFilter').value,term=$('search').value.trim().toLowerCase();
 filtered=rows.filter(r=>(q==='all'||r.qi===+q)&&(!term||[r.id,r.chr,r.gene,r.acc,r.transcript,r.name,r.title].join(' ').toLowerCase().includes(term)));
 filtered.sort((a,b)=>(key==='pos'?a.id.localeCompare(b.id,'en',{numeric:true})||Math.min(a.c,a.d)-Math.min(b.c,b.d):key==='expect'?a.expect-b.expect:b[key]-a[key])||b.score-a.score||a.qi-b.qi);
 page=0;render();
}
function pct(v){return Number(v.toFixed(2))+'%'}
function render(){
 const n=filtered.length,base=page*pageSize,pages=Math.max(1,Math.ceil(n/pageSize));
 $('num').textContent=num(n)+' 个片段';
 $('export').disabled=!n;
 $('rows').innerHTML=filtered.slice(base,base+pageSize).map((r,j)=>{
  const i=base+j,genomic=!!r.spans;
  const label=(genomic?r.chr:r.id)||r.id;
  const sub=(previous.qIndices?.length>1?'Q'+(r.qi+1)+' · ':'')+(r.gene||((genomic||r.chr)?(genomic?r.id:r.chr):''));
  const strand=previous.db.prot?'':(r.c>r.d?'<span class="strand neg">−</span>':'<span class="strand">+</span>');
  const domainTitle=previous.db.key==='ptr'?'查看该命中基因的蛋白结构域':'查询是否与毛果杨蛋白完全一致并查看结构域（结构域库仅覆盖毛果杨 v4.1）';
  return '<tr data-row="'+i+'" tabindex="0" title="查看 '+esc(r.id)+' 的比对详情"><td><b>'+esc(label)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</td><td>'+num(r.c)+'–'+num(r.d)+' '+strand+'</td><td>'+pct(r.pid)+'</td><td>'+pct(r.cover)+'<div class="meter"><div style="width:'+Math.min(100,r.cover)+'%"></div></div></td><td>'+esc(r.ev)+'</td><td>'+r.score+'</td><td class="actionCell"><button class="mini" data-domain="'+i+'" type="button" title="'+esc(domainTitle)+'">结构域</button></td><td>'+icon('right')+'</td></tr>';
 }).join('');
 $('tableArea').scrollTop=0;
 $('empty').hidden=!!n;
 const noFilterHits=rows.length&&termActive();
 let emptyHtml='<h3>未找到符合条件的片段</h3><p>请核对序列类型和参考库，或在比对参数中放宽 E 值上限。</p>';
 if(noFilterHits)emptyHtml='<h3>没有符合筛选条件的片段</h3><p>可清除搜索词，或切换到全部查询。</p>';
 else if(lastRun?.pair&&currentTab==='nuc'&&!lastRun.nucleotide?.rows?.length&&lastRun.translated?.rows?.length)emptyHtml='<h3>BLASTN 没有命中</h3><p>可点击上方「TBLASTN 氨基酸比对」查看翻译后的蛋白比对结果。</p>';
 else if(lastRun?.pair&&currentTab==='aa')emptyHtml='<h3>TBLASTN 未找到符合条件的片段</h3><p>可尝试放宽 E 值，或切换到 BLASTN 页签查看核酸结果。</p>';
 $('empty').innerHTML=emptyHtml;
 $('pageInfo').textContent=n?(num(base+1)+'–'+num(Math.min(n,base+pageSize))+' / '+num(n)+'　点击行查看详情'):'共 0 个片段';
 $('page').textContent=(page+1)+' / '+pages;
 $('prev').disabled=page===0;$('next').disabled=page>=pages-1;
}
function termActive(){return $('search').value.trim()||$('qFilter').value!=='all'}
function alignment(r){
 const stepQ=(previous.tool==='blastx'?3:1)*(r.a>r.b?-1:1);
 const stepS=(previous.tool==='tblastn'?3:1)*(r.c>r.d?-1:1);
 const lines=[];let q=r.a,s=r.c;
 for(let i=0;i<r.qs.length;i+=60){
  const x=r.qs.slice(i,i+60),y=r.ss.slice(i,i+60);
  const qnext=q+x.replaceAll('-','').length*stepQ,snext=s+y.replaceAll('-','').length*stepS;
  const mid=Array.from(x,(c,j)=>c===y[j]?'|':c==='-'||y[j]==='-'?' ':'.').join('');
  const line=(prefix,pos,seq,end)=>prefix+' '+String(pos).padStart(9)+'  '+seq+'  '+end;
  lines.push(line('Query',q,x,qnext-Math.sign(stepQ))+'\n'+' '.repeat(17)+mid+'\n'+line('Sbjct',s,y,snext-Math.sign(stepS)));
  q=qnext;s=snext;
 }
 return lines.join('\n\n');
}
function showHit(i){
 if(busy||!filtered[i])return;
 index=i;
 const r=filtered[i],prot=previous.db.prot,genome=!!r.spans;
 $('which').textContent=(i+1)+' / '+filtered.length;
 $('backHit').disabled=i<=0;$('nextHit').disabled=i>=filtered.length-1;
 $('flank').value=0;$('extracted').hidden=true;$('extractError').hidden=true;
 const st=prot?'':r.c>r.d?'负链':'正链';
 const frm=previous.tool==='tblastn'?' · 目标阅读框 '+sign(r.sf):previous.tool==='blastx'?' · 查询阅读框 '+sign(r.qf):'';
 let head='<span class="badge">'+esc(previous.task.toUpperCase())+'</span><h2>'+esc((genome?r.chr:r.id)||r.id)+'　'+num(r.c)+'–'+num(r.d)+(prot?' aa':' bp')+'</h2>';
 head+='<p>'+esc(previous.db.name)+'　·　'+esc(r.id)+'　'+st+frm+'<br>查询 '+(r.qi+1)+'　'+esc(r.name)+'　·　'+num(r.a)+'–'+num(r.b)+' / '+num(r.qlen)+(previous.tool==='blastn'||previous.tool==='blastx'?' nt':' aa')+'</p>';
 const vals=[['一致率',pct(r.pid)],['查询覆盖率',pct(r.cover)],['比对长度',num(r.len)+(previous.tool==='blastn'?' bp':' aa')],['E 值',r.ev],['得分',r.score],['错配',r.mis],['缺口',r.gaps]];
 head+='<div class="values">'+vals.map(([k,v])=>'<span>'+k+'<b>'+esc(v)+'</b></span>').join('')+'</div>';
 if(genome)head+='<p>'+(r.spans.length?'重叠基因<br>'+r.spans.map(([gene,acc,strand,lo,hi])=>esc(gene)+'　'+esc(acc)+'　'+num(lo)+'–'+num(hi)+' ('+esc(strand)+')').join('<br>'):'该区间未与本库的基因注释重叠。')+'</p>';
 else if(r.title&&r.title!=='N/A')head+='<p>'+esc(r.title)+'</p>';
 $('info').innerHTML=head;
 $('align').innerHTML=alignment(r).split('\n').map(l=>l.startsWith(' ')?'<span>'+esc(l)+'</span>':esc(l)).join('\n');
 $('align').scrollTop=0;$('align').scrollLeft=0;
 $('rawTitle').textContent=prot?'目标蛋白序列':'目标 DNA 序列';
 $('strandInfo').textContent=prot?'按目标蛋白坐标提取':(r.c>r.d?'负链 · 自动反向互补':'正链 · 按命中方向提取');
 $('whole').hidden=genome||r.slen>5000000;
 $('around').hidden=!!prot;
 if(!$('detail').open)$('detail').showModal();
 $('detail').querySelector('.content').scrollTop=0;
}
function extract(all=false){
 if(busy)return;
 const r=filtered[index],flank=previous.db.prot||all?0:Number($('flank').value);
 if(!Number.isInteger(flank)||flank<0||flank>1000000){message('两侧延伸长度须为 0–1,000,000 的整数。');return}
 const lo=all?1:Math.max(1,Math.min(r.c,r.d)-flank),hi=all?r.slen:Math.min(r.slen,Math.max(r.c,r.d)+flank);
 const reverse=!all&&!previous.db.prot&&r.c>r.d;
 extracting={key:previous.db.key,id:r.id,lo,hi,reverse};
 message();$('extracted').hidden=true;setBusy('sequence');send('extract',extracting);
}
function resultSeq(seq){
 const {id,lo,hi,reverse}=extracting,unit=previous.db.prot?'aa':'bp';
 const label=previous.db.prot?'':(reverse?'(-)':'(+)');
 const lines=seq.match(/.{1,70}/g);
 $('raw').value='>'+id+':'+lo+'-'+hi+label+' '+(previous.db.acc||previous.db.name)+'\n'+lines.join('\n')+'\n';
 $('rawCount').textContent=num(seq.length)+' '+unit+'　'+num(lo)+'–'+num(hi)+' '+label;
 $('extracted').hidden=false;
 $('extracted').scrollIntoView({block:'nearest'});
}
function save(text,file){send('save',{text,file})}
function exportTSV(){
 if(!previous||!filtered.length)return;
 const fields=['query_number','query_title','subject_id','chromosome','gene_id','gene_accession','transcript','pident','query_coverage_pct','alignment_length','query_start','query_end','subject_start','subject_end','strand','evalue','bit_score','mismatches','gaps','query_length','subject_length','query_frame','subject_frame','aligned_query','aligned_subject','subject_title','database','assembly_or_file','program','evalue_cutoff','max_target_seqs','max_hsps','complexity_filter','BLAST_version'];
 const cell=x=>typeof x==='number'?String(x):String(x??'').replace(/[\t\r\n]/g,' ').replace(/^(\s*[=+@-].+)/,"'$1");
 const lines=filtered.map(r=>[r.qi+1,r.name,r.id,r.chr,r.gene,r.acc,r.transcript,r.pid,r.cover.toFixed(3),r.len,r.a,r.b,r.c,r.d,previous.db.prot?'':r.c>r.d?'-':'+',r.ev,r.score,r.mis,r.gaps,r.qlen,r.slen,r.qf,r.sf,r.qs,r.ss,r.title,previous.db.name,previous.db.acc||previous.db.file,previous.task,previous.evalue,previous.targets,previous.hsps,previous.filter?'default':'off',blastVersion].map(cell).join('\t'));
 save('\uFEFF'+fields.join('\t')+'\r\n'+lines.join('\r\n')+'\r\n',safeName(previous.db.name)+'_'+previous.task+'.tsv');
}
function fill(text){
 $('query').value=text;inspect();
 $('query').scrollTop=0;
}
function selectDB(key){
 const found=dbs.find(d=>d.key===key);if(!found)return;
 db=found;refreshDBs();mode(protein);
}
/* ---------- Populus trichocarpa gene detail ---------- */
function renderGene(data){
 geneView={...data,currentId:data.selectedId};
 $('gene').innerHTML='<div class="geneWrap"><div class="geneTop"><button class="link" id="geneBack" data-icon="left" type="button">返回概览</button><span class="badge">毛果杨 v4.1 · 本地基因详情</span></div><div class="geneTitle"><div><h1 id="geneName">'+esc(data.gene)+'</h1><p class="geneSub" id="geneSub"></p></div><div class="inline geneActions"><button class="secondary" id="geneDomain" type="button">查看结构域</button><button class="primary" id="geneBlast" data-icon="search" type="button">BLAST（自动输入 CDS）</button></div></div><div class="geneMetrics" id="geneMetrics"></div><div class="geneMain"><div class="txRow"><label for="txSelect">选择转录本</label><select id="txSelect"></select></div><p id="geneNotice" class="warn" hidden></p><div class="seqHead"><h3>CDS（编码序列）<span id="geneCdsLen"></span></h3><span class="inline"><button class="link" id="geneCopyCds" data-icon="copy" type="button">复制 CDS（FASTA）</button><button class="link" id="geneCopyCdsRaw" type="button">复制纯 CDS</button></span></div><pre class="seqBox" id="geneCds"></pre><div class="seqHead"><h3>蛋白质序列<span id="geneAaLen"></span></h3><button class="link" id="geneCopyAa" data-icon="copy" type="button">复制蛋白</button></div><pre class="seqBox" id="geneAa"></pre><p class="geneFoot">默认选择规则：优先选择<b>完整且最长</b>的 CDS；若该基因在 GFF 中标注为 partial、没有完整 CDS，则显示最长 CDS 并标注不完整。登录号检索只支持毛果杨 Potri. 基因名或转录本号。</p></div></div>';
 document.querySelectorAll('#gene [data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
 const sel=$('txSelect');
 sel.replaceChildren(...data.transcripts.map(t=>new Option(t.id+' · '+num(t.cdsLen)+' bp CDS · '+num(t.aaLen)+' aa · '+(t.complete?'完整':'不完整')+(t.id===data.selectedId?' · 默认':''),t.id)));
 sel.value=geneView.currentId;
 sel.onchange=()=>{const t=data.transcripts.find(x=>x.id===sel.value);if(t){geneView.transcript=t;geneView.currentId=t.id;paintTranscript()}};
 $('geneBack').onclick=()=>{view('home');intro()};
 $('geneDomain').onclick=()=>{const t=geneView.transcript;openDomainDialog({gene:geneView.gene,transcript:t.id},t.id+(t.protein?' · '+t.protein:''))};
 $('geneCopyCds').onclick=()=>{const t=geneView.transcript;if(t?.cds)send('copy',{text:'>'+t.id+' '+geneView.gene+(t.complete?' 完整CDS':' 不完整CDS')+'\n'+formatFasta(t.cds)})};
 $('geneCopyCdsRaw').onclick=()=>{const t=geneView.transcript;if(t?.cds)send('copy',{text:t.cds})};
 $('geneCopyAa').onclick=()=>{const t=geneView.transcript;if(t?.aa)send('copy',{text:t.aa})};
 $('geneBlast').onclick=()=>blastFromGene();
 paintTranscript();view('gene');
}
function paintTranscript(){
 const g=geneView,t=g.transcript;if(!t)return;
 const dir=t.strand==='+'?'正链 (+)':'负链 (−)';
 $('geneSub').textContent=(g.chr||'')+':'+num(g.lo)+'–'+num(g.hi)+' · '+dir+' · '+(g.acc||'');
 $('geneMetrics').innerHTML='<div><p>基因跨度</p><strong>'+num(g.hi-g.lo+1)+'</strong><small>bp</small></div><div><p>转录本</p><strong>'+g.transcripts.length+'</strong><small>个</small></div><div><p>CDS 长度</p><strong>'+num(t.cdsLen)+'</strong><small>bp</small></div><div><p>蛋白长度</p><strong>'+num(t.aaLen)+'</strong><small>aa</small></div>';
 $('geneNotice').hidden=!!t.complete;
 $('geneNotice').textContent=!t.complete?'该转录本不是完整 CDS（GFF partial，或缺起始/终止密码子），仅展示 CDS 序列；如用于 Cas9 选靶需先确认完整编码区。':'';
 $('geneCdsLen').textContent=num(t.cdsLen)+' bp'+(t.complete?' · 完整 CDS':' · 不完整');
 $('geneAaLen').textContent=num(t.aaLen)+' aa · '+(t.protein||'');
 $('geneCds').textContent=formatFasta(t.cds||'');
 $('geneAa').textContent=formatFasta(t.aa||'');
 $('geneName').textContent=g.gene+(t.id!==g.gene?t.id.slice(g.gene.length):'');
 $('geneBlast').innerHTML=icon('search')+esc(t.complete?'BLAST（自动输入 CDS）':'BLAST（不完整 CDS，仅 BLASTN）');
}
function blastFromGene(){
 if(!geneView?.transcript?.cds)return;
 const t=geneView.transcript,complete=!!t.complete;
 const text='>'+t.id+' '+geneView.gene+(complete?' 完整CDS':' 不完整CDS')+'\n'+t.cds;
 db=dbs.find(d=>d.key==='ptr');protein=false;refreshDBs();mode(false);
 fill(text);fromPotriInput=$('query').value;fromIncompleteInput=complete?'':fromPotriInput;
 view('home');intro();
 $('query').focus();$('query').scrollTop=0;
 toast(complete?'已自动输入cds':'已自动输入不完整CDS（仅 BLASTN）');
}
/* ---------- domains ---------- */
function openDomainDialog(payload,label){
 const req=++domainReq;
 $('domainSource').textContent='本地离线 · CDD/Pfam';
 $('domainBody').innerHTML='<p class="note">正在读取本地结构域注释…</p>';
 if(!$('domainDialog').open)$('domainDialog').showModal();
 send('domains',{...payload,reqId:req,label});
}
function renderDomains(data){
 if(data.reqId!==domainReq)return;
 const body=$('domainBody');
 if(!data.found){
  const nonPtr=data.dbKey&&data.dbKey!=='ptr';
  const detail=nonPtr
   ? '当前使用的参考库「'+esc(data.dbName||data.dbKey)+'」没有内置结构域注释；本地结构域库只覆盖毛果杨 v4.1。只有查询蛋白与毛果杨已知蛋白完全一致时才会回退显示，此次未匹配到完全一致的毛果杨蛋白。'
   : esc(data.message||'本地结构域注释库未收录该蛋白的结构域信息。');
  body.innerHTML='<div class="domainEmpty"><h3>未找到结构域注释</h3><p>'+detail+'</p><p class="note">当前结构域注释库离线内置了毛果杨 v4.1 蛋白的 NCBI CDD/Pfam Region 注释；非毛果杨命中只有在查询蛋白与已知毛果杨蛋白完全一致时才会回退显示。自建库不关联结构域注释。</p></div>';
  return;
 }
 const title=data.label||data.gene||data.protein||'';
 let html='<div class="domainHead"><h3>'+esc(title)+'</h3><span class="badge">'+data.domains.length+' 个结构域</span></div>';
 if(data.fallback)html+='<p class="note">查询蛋白与毛果杨已知蛋白完全一致，显示 '+esc((data.gene||'')+' · '+(data.protein||''))+' 的结构域注释。</p>';
 else if(data.defaulted)html+='<p class="note">未找到与查询蛋白完全一致的毛果杨蛋白，按基因 '+esc(data.gene||'')+' 的默认转录本显示结构域；结果可能不对应本次命中的具体 isoform。</p>';
 html+='<table class="dataTable"><thead><tr><th>结构域</th><th>登录号</th><th>位置 (aa)</th><th>描述</th></tr></thead><tbody>'+data.domains.map(d=>'<tr><td><span class="domainName">'+esc(d.name||'未命名结构域')+'</span></td><td><span class="domainAcc">'+esc(d.acc||'—')+'</span></td><td>'+num(d.start)+'–'+num(d.end)+'</td><td>'+esc(d.description||'—')+'</td></tr>').join('')+'</tbody></table>';
 html+='<p class="note">来源：'+esc(data.source||'NCBI CDD/Pfam Region 注释（本地离线）')+'。坐标为蛋白氨基酸位置；点击搜索结果的「结构域」或基因详情页的「查看结构域」可再次打开。注释随程序离线提供，不联网查询。</p>';
 body.innerHTML=html;
}
function getQueryAa(qi){
 if(lastRun?.translations?.length){const t=lastRun.translations.find(x=>x.index===qi);if(t)return t.aa}
 if(protein&&previous?.queries?.[qi])return previous.queries[qi].seq;
 return '';
}
function openRowDomains(i){
 const r=filtered[i];if(!r)return;
 const gene=primaryGene(r);const payload={};let label='';
 if(gene){payload.gene=gene;label=gene}
 if(r.transcript&&POTRI_RE.test(r.transcript))payload.transcript=r.transcript;
 const aa=getQueryAa(r.qi);
 if(aa){payload.aa=aa;if(!label)label='查询蛋白'}
 if(!gene&&!payload.transcript&&!aa){
  openDomainDialog({},'结构域');return;
 }
 if(previous?.db?.key){payload.dbKey=previous.db.key;payload.dbName=previous.db.name}
 if(r.spans?.length>1&&gene)label=gene+'（共 '+r.spans.length+' 个重叠基因，显示首个）';
 openDomainDialog(payload,label);
}
/* ---------- Cas9 design ---------- */
function updateCas9SeqInfo(){
 const el=$('cas9SeqInfo'),s=cleanSeq($('cas9Seq').value);
 if(!s){el.innerHTML='请粘贴毛白杨完整 CDS 序列（ATG 起始、终止密码子结尾）。';return}
 const c=classifyCds(s);
 if(c.ok)el.innerHTML='<span class="ok">✓ 完整 CDS：'+num(s.length)+' bp → '+num(c.aa.length)+' aa（ATG…'+esc(s.slice(-3))+'）</span>';
 else el.innerHTML='<span class="bad">✗ '+esc(c.message)+'</span>';
}
function lockCas9Ptr(detail){
 cas9Source='ptr';
 const info=detail?'（'+esc(detail)+'）':'';
 $('cas9Block').innerHTML='<b>模板来自毛果杨 v4.1'+info+'，已锁定。</b><br>按课题规则，毛白杨 Cas9 选靶不能直接用毛果杨序列作模板。请改用毛白杨 741 / GM15 的 CDS；如在别处获得了毛白杨同源 CDS，可清空后手动输入，或点击下方“清空并手动输入毛白杨 CDS”。';
 $('cas9Block').hidden=false;$('cas9Seq').disabled=true;$('cas9Run').disabled=true;$('cas9Clear').hidden=false;
}
function openCas9Dialog(){
 if(!lastRun||document.querySelector('dialog[open]'))return;
 cas9LastResult=null;cas9Source='custom';cas9CheckedSeq='';const checkReq=++cas9CheckReq;
 $('cas9Form').hidden=false;$('cas9Result').hidden=true;$('cas9Busy').hidden=true;$('cas9Stop').hidden=true;
 $('cas9Error').hidden=true;$('cas9Run').hidden=false;$('cas9Run').disabled=false;$('cas9Clear').hidden=true;$('cas9Block').hidden=true;$('cas9Seq').disabled=false;
 let seq='',name='';
 if(!protein&&lastRun.queries?.length===1){seq=lastRun.queries[0].seq;name=lastRun.queries[0].name}
 $('cas9Seq').value=seq;
 $('cas9Gene').value=(name||'Gene').replace(/[^A-Za-z0-9_.-]/g,'_').slice(0,60)||'Gene';
 $('cas9Targets').value='3';$('cas9Genome').value='pt741';
 const ptrTmpl=isPtrTemplate(lastRun.input);
 if(ptrTmpl){
  cas9CheckReq++;
  lockCas9Ptr('');
 }else if(seq&&!protein){
  cas9CheckedSeq=cleanSeq(seq);
  if(cas9CheckedSeq)send('cas9check',{seq:cas9CheckedSeq,reqId:checkReq});
 }
 updateCas9SeqInfo();
 $('cas9Dialog').showModal();
}
function unlockCas9(){
 cas9CheckReq++;cas9CheckedSeq='';
 cas9Source='custom';$('cas9Block').hidden=true;$('cas9Seq').disabled=false;$('cas9Seq').value='';$('cas9Run').disabled=false;$('cas9Clear').hidden=true;$('cas9Error').hidden=true;
 updateCas9SeqInfo();$('cas9Seq').focus();$('cas9Dialog').querySelector('.content').scrollTop=0;
}
function cas9ShowError(msg){
 $('cas9Error').textContent=msg;$('cas9Error').hidden=!msg;
}
function runCas9(){
 if(busy)return;
 $('cas9Error').hidden=true;
 if(cas9Source==='ptr'){cas9ShowError('模板来自毛果杨 v4.1，按课题规则不能直接用于毛白杨 Cas9 选靶。请改用毛白杨 741/GM15 的 CDS。');return}
 const raw=$('cas9Seq').value;
 if(/>[^\n]*Potri\./i.test(raw)||/^Potri\./i.test(raw.trim())){cas9ShowError('模板来自毛果杨 v4.1（Potri.），已锁定。按课题规则不能直接用于毛白杨 Cas9 选靶，请改用毛白杨 741/GM15 的 CDS。');return}
 const seq=cleanSeq(raw);
 if(!seq){cas9ShowError('请先粘贴毛白杨完整 CDS 序列。');return}
 const c=classifyCds(seq);
 if(!c.ok){cas9ShowError(c.message);return}
 if(seq.length<30){cas9ShowError('完整 CDS 至少需要 30 bp 才能设计 Cas9 靶点。');return}
 if(seq.length>20000){cas9ShowError('CDS 最长为 20,000 bp。');return}
 const gene=($('cas9Gene').value.trim()||'Gene').replace(/[^A-Za-z0-9_.-]/g,'_').slice(0,60)||'Gene';
 const targets=Number($('cas9Targets').value),genome=$('cas9Genome').value;
 setBusy('cas9');
 $('cas9Form').hidden=true;$('cas9Result').hidden=true;$('cas9Busy').hidden=false;$('cas9Stop').hidden=false;$('cas9Stop').disabled=false;
 send('cas9',{seq,gene,targets,genome});
}
const fmt3=v=>v==null?'—':Number(v).toFixed(3);
const fmtPct=v=>v==null?'—':Number(v).toFixed(1)+'%';
function casTargetsTSV(d){
 const rows=[[
  'target_id','promoter','pool','target_len_nt','target_seq','pam','strand','start_1','end_1','cut_after_1','dist_to_atg_bp','gc_pct','ontarget_heuristic_0to1','cfd_max_0to1','cfd_sum_0to1','offtarget_le3mm','offtarget_site_rate_pct','ontarget_hits','homolog_count','homolog_genes','adapter_F_name','adapter_F_5to3','adapter_R_name','adapter_R_5to3','genome'
 ]];
 for(const t of d.targets){
  rows.push([t.targetId,t.promoter,t.pool,t.targetLen,t.target,t.pam,t.strand,t.start1,t.end1,t.cutAfter1,t.distToAtgBp,t.gc,fmt3(t.ontargetHeuristic),fmt3(t.cfdMax),fmt3(t.cfdSum),t.offtargetLe3mm,fmtPct(t.offtargetSiteRatePct),t.ontargetHits,t.homologCount==null?'':t.homologCount,(t.homologGenes||[]).map(g=>g.name+(g.acc?'('+g.acc+')':'')).join(';'),t.adapterFName,t.adapterF,t.adapterRName,t.adapterR,d.offtarget?.genomeName||d.offtarget?.genome||'']);
 }
 const cell=x=>String(x??'').replace(/[\t\r\n]/g,' ');
 return rows.map(r=>r.map(cell).join('\t')).join('\r\n');
}
function casPrimersTSV(d){
 const rows=[['category','target_id','name','seq_5to3','length_nt','gc_pct','note']];
 for(const p of d.primerRows||[])rows.push([p.category,p.targetId,p.name,p.seq,p.length,p.gc,p.note]);
 const cell=x=>String(x??'').replace(/[\t\r\n]/g,' ');
 return rows.map(r=>r.map(cell).join('\t')).join('\r\n');
}
function casExportTSV(d){return '# targets\r\n'+casTargetsTSV(d)+'\r\n\r\n# primers\r\n'+casPrimersTSV(d)+'\r\n'}
function renderCas9Result(d){
 cas9LastResult=d;
 $('cas9Form').hidden=true;$('cas9Busy').hidden=true;$('cas9Stop').hidden=true;$('cas9Result').hidden=false;
 const genomeName=d.offtarget?.genomeName||d.offtarget?.genome||'—';
 let html='<div class="casSummary"><b>'+esc(d.gene)+'</b> · CDS '+num(d.seqLength)+' bp · 请求 '+num(d.targetRequested)+' 个靶点，实际选中 '+num(d.targetCount)+' 个 · 启动子分配：'+esc((d.promoterPlan||[]).join(' → ')||'—')+'<br>脱靶初筛：'+(d.offtarget?.done?'已完成（'+esc(genomeName)+'）':'未完成')+' · 候选池：19-bp '+(d.poolTotals?.['19bp']??'—')+' 个 / 20-bp '+(d.poolTotals?.['20bp']??'—')+' 个';
 if(d.offtarget?.error)html+=' · 错误：'+esc(d.offtarget.error);
 if(d.warnings?.length)html+='<div class="casWarnings">'+d.warnings.map(esc).join('<br>')+'</div>';
 html+='</div>';
 if(d.offtarget?.done===false)html+='<div class="casWarnings" style="margin-bottom:12px">脱靶初筛未完成，因此 CFD、位点脱靶率和同源基因预测不可用；下方显示靶点选择与引物设计结果。</div>';
 const targets=(d.targets||[]).slice().sort((a,b)=>(Number(String(a.targetId).replace(/\D/g,''))||0)-(Number(String(b.targetId).replace(/\D/g,''))||0));
 if(!targets.length)html+='<div class="domainEmpty"><h3>未找到符合条件的 Cas9 靶点</h3><p>请检查 CDS 是否完整，或稍后更换序列/参数重试。</p></div>';
 for(const t of targets){
  const hom=Array.isArray(t.homologGenes)?t.homologGenes:[];
  const homTitle=t.homologCount==null?'—':t.homologCount+' 个';
  const homDetail=t.homologCount==null?'脱靶初筛未完成，无法预测同源基因。':(t.homologCount>0?hom.map(g=>esc(g.name)+(g.acc?'（'+esc(g.acc)+'，'+esc(g.chr||'')+':'+num(g.lo)+'–'+num(g.hi)+'）':'')).join('、'):'所选基因组中未找到 0 错配完全一致的靶位点覆盖基因。');
  html+='<div class="casCard"><div class="casCardHead"><h3>'+esc(t.targetId)+' · '+esc(t.promoter)+' 启动子 · '+esc(t.pool)+' 池</h3><div class="scorePill">综合评分<b>'+esc(fmt3(t.ontargetHeuristic))+'</b></div></div>';
  html+='<div class="casSeqLine"><code>5\'-<span class="targetSeq">'+esc(t.target)+'</span> <span class="pamSeq">'+esc(t.pam)+'</span>-3\'</code><small>位置 '+num(t.start1)+'–'+num(t.end1)+'（'+esc(t.strand)+'链）· 距 ATG '+num(t.distToAtgBp)+' bp · 切点(1-based) '+num(t.cutAfter1)+' · GC '+Number(t.gc).toFixed(1)+'%</small></div>';
  html+='<div class="casMetrics"><div><span>综合评分（0–1，本地启发式）</span><b>'+esc(fmt3(t.ontargetHeuristic))+'</b></div><div><span>CFD max / sum（越高脱靶风险越大）</span><b>'+esc(fmt3(t.cfdMax))+' / '+esc(fmt3(t.cfdSum))+'</b></div><div><span>位点脱靶率（≤3 错配，仅 NGG）</span><b>'+esc(fmtPct(t.offtargetSiteRatePct))+'</b></div><div><span>预测可敲掉同源基因</span><b>'+esc(homTitle)+'</b></div></div>';
  html+='<div class="casHomolog"><b>预测可敲掉同源基因：'+esc(homTitle)+'</b>　'+homDetail+'<br><span style="color:#6d817a">完全一致 on-target 位点 '+(t.ontargetHits??'—')+' 个；≤3 错配脱靶位点 '+(t.offtargetLe3mm??'—')+' 个（1/2/3 错配：'+(t.offtarget1mm??'—')+'/'+(t.offtarget2mm??'—')+'/'+(t.offtarget3mm??'—')+'）</span></div>';
  html+='<div class="casPrimers"><b>接头引物：</b><br>F <code>'+esc(t.adapterFName)+'</code>　5\'-'+esc(t.adapterF)+'-3\'<br>R <code>'+esc(t.adapterRName)+'</code>　5\'-'+esc(t.adapterR)+'-3\'</div></div>';
 }
 const primers=d.primerRows||[];
 html+='<div class="primerTitle"><h3>引物表（'+primers.length+' 条）</h3></div><div class="primerWrap"><table><thead><tr><th>类别</th><th>靶点</th><th>名称</th><th>序列 (5′→3′)</th><th>长度</th><th>GC%</th><th>说明</th></tr></thead><tbody>'+primers.map(p=>'<tr><td>'+esc(p.category)+'</td><td>'+esc(p.targetId)+'</td><td>'+esc(p.name)+'</td><td class="seqCell">'+esc(p.seq)+'</td><td>'+esc(p.length)+'</td><td>'+esc(p.gc)+'</td><td class="noteCell">'+esc(p.note)+'</td></tr>').join('')+'</tbody></table></div>';
 html+='<div class="casActions"><button class="secondary" id="cas9Again" data-icon="left" type="button">再设计一次</button><button class="secondary" id="cas9CopyPrimers" data-icon="copy" type="button">复制引物表 TSV</button><button class="secondary" id="cas9CopyTargets" data-icon="copy" type="button">复制靶点表 TSV</button><button class="primary" id="cas9Export" data-icon="download" type="button">导出 TSV</button></div>';
 html+='<div class="casFoot">说明：综合评分为内置 Cas9 选靶规则的本地启发式（GC 含量 + 末端碱基等，0–1），不等同于 CRISPR-P 在线综合分；CFD（Doench 2016）越高表示脱靶风险越大；脱靶初筛仅统计 NGG PAM 位点，非 NGG PAM 已排除；位点脱靶率 = ≤3 错配 NGG 位点数 ÷（完全一致 on-target NGG 位点数 + ≤3 错配 NGG 位点数），是初筛位点数量占比而非全基因组脱靶概率；同源基因预测为所选基因组中 0 错配完全一致的靶位点所覆盖基因的去重结果，仅供预测，需结合拷贝数与实验验证；脱靶指标在选靶后计算，不参与靶点淘汰。完整 CDS 按全外显子处理（无内含子信息）。</div>';
 $('cas9Result').innerHTML=html;
 document.querySelectorAll('#cas9Result [data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
 $('cas9Again').onclick=()=>{ $('cas9Result').hidden=true;$('cas9Form').hidden=false;$('cas9Error').hidden=true;updateCas9SeqInfo();$('cas9Dialog').querySelector('.content').scrollTop=0; };
 $('cas9CopyPrimers').onclick=()=>send('copy',{text:casPrimersTSV(cas9LastResult)});
 $('cas9CopyTargets').onclick=()=>send('copy',{text:casTargetsTSV(cas9LastResult)});
 $('cas9Export').onclick=()=>save(casExportTSV(cas9LastResult),'Cas9_'+safeName(cas9LastResult.gene||'Gene')+'_result.tsv');
 $('cas9Dialog').querySelector('.content').scrollTop=0;
}
function handleCas9(data){
 setBusy('');
 $('cas9Busy').hidden=true;$('cas9Stop').hidden=true;
 if(!$('cas9Dialog').open)return;
 renderCas9Result(data);
}
/* ---------- events ---------- */
$('dna').onclick=()=>{if(protein)mode(false)};$('protein').onclick=()=>{if(!protein)mode(true)};
$('db').onchange=()=>selectDB($('db').value);
$('clear').onclick=()=>{fromPotriInput='';fromIncompleteInput='';fill('');$('query').focus()};
$('demo').onclick=()=>{fromPotriInput='';fromIncompleteInput='';fill(examples[+protein])};
$('file').onclick=()=>send('file');
$('help').onclick=()=>{if(!document.querySelector('dialog[open]'))$('guide').showModal()};
$('add').onclick=()=>{$('dbname').value='';$('addDB').showModal()};
$('build').onclick=()=>{$('addDB').close();send('add',{prot:$('dbType').value==='aa',name:$('dbname').value})};
$('params').ontoggle=()=>{if($('params').open)$('params').scrollIntoView({block:'nearest'})};
for(const k of ['query','ev','task'])$(k).oninput=inspect;
$('stop').onclick=()=>{send('cancel');$('stop').disabled=true;if(!$('cas9Stop').hidden)$('cas9Stop').disabled=true};
$('run').onclick=run;
$('return').onclick=()=>{message();view('home');intro()};
$('export').onclick=exportTSV;
$('qFilter').onchange=filter;$('search').oninput=filter;$('sort').onchange=filter;
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
$('rows').onclick=e=>{
 const d=e.target.closest('[data-domain]');
 if(d){e.stopPropagation();openRowDomains(+d.dataset.domain);return}
 const tr=e.target.closest('[data-row]');if(tr)showHit(+tr.dataset.row);
};
$('rows').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&!e.target.closest('[data-domain]')){e.preventDefault();e.target.click()}};
$('backHit').onclick=()=>showHit(index-1);
$('nextHit').onclick=()=>showHit(index+1);
$('closeDetail').onclick=()=>$('detail').close();
$('detail').oncancel=e=>{if(busy)e.preventDefault()};
$('getseq').onclick=()=>extract(false);
$('whole').onclick=()=>extract(true);
$('copyRaw').onclick=()=>send('copy',{text:$('raw').value});
$('copyAln').onclick=()=>send('copy',{text:$('align').textContent});
$('saveRaw').onclick=()=>save($('raw').value,safeName(extracting.id)+'_'+extracting.lo+'-'+extracting.hi+(previous.db.prot?'.faa':'.fna'));
$('tabNuc').onclick=()=>{if(currentTab!=='nuc')renderTab('nuc')};
$('tabAa').onclick=()=>{if(currentTab!=='aa')renderTab('aa')};
$('cas9Open').onclick=openCas9Dialog;
$('cas9Seq').oninput=()=>{$('cas9Error').hidden=true;updateCas9SeqInfo()};
$('cas9Run').onclick=runCas9;
$('cas9Clear').onclick=unlockCas9;
$('cas9Stop').onclick=()=>{send('cancel');$('cas9Stop').disabled=true};
$('cas9Dialog').oncancel=e=>{if(busy)e.preventDefault()};
$('cdsNoticeOk').onclick=()=>$('cdsNotice').close();
window.poplar.listen(data=>{
 const kind=busy;
 switch(data.event){
  case 'testStep':
    $('diagnosis').textContent=data.message;break;
  case 'testEnd':
    $('diagnosis').textContent=data.message;
    $('diagnosis').classList.toggle('bad',!data.ok);
    $('testDone').disabled=false;
    $('vc').hidden=!data.runtime;break;
  case 'ready':
    blastVersion=data.blastVersion;
    $('appBuild').textContent='v'+data.appVersion+' · Windows x64';
    $('engineBuild').textContent=$('engineAbout').textContent='NCBI BLAST+ '+blastVersion.replace(/\+$/,'');
    dbs.push(...data.databases.map(d=>({...d,custom:true})));
    db=dbs.find(d=>d.key==='ptr')||dbs[0];
    initialized=true;refreshDBs();mode(false);$('run').disabled=false;break;
  case 'choose':if(!busy&&!document.querySelector('dialog[open]'))$('file').click();break;
  case 'help':$('help').click();break;
  case 'file':fill(data.text);fromPotriInput='';fromIncompleteInput='';toast('已载入 '+data.file);break;
  case 'start':run();break;
  case 'busy':if(!busy)setBusy(data.kind);break;
  case 'results':handleSingle(data);break;
  case 'pair':handlePair(data);break;
  case 'added':
    setBusy('');dbs.push({...data.db,custom:true});selectDB(data.db.key);
    if(data.warning)message(data.warning);else toast('已建立本地数据库');break;
  case 'sequence':setBusy('');resultSeq(data.sequence);break;
  case 'lookup':
    if(data.reqId!==geneReq)return;
    setBusy('');
    if(data.found){renderGene(data);message('')}
    else{view('home');intro();message(data.error||'未找到毛果杨基因。')}
    break;
  case 'domains':renderDomains(data);break;
  case 'cas9check':
    if(data.reqId!==cas9CheckReq)return;
    if(data.ptr&&$('cas9Dialog').open&&cas9Source==='custom'&&cleanSeq($('cas9Seq').value)===cas9CheckedSeq){
      lockCas9Ptr(data.transcript+' · '+data.gene);
    }
    break;
  case 'cas9':handleCas9(data);break;
  case 'error':
    setBusy('');
    if(kind==='cas9'){
      $('cas9Busy').hidden=true;$('cas9Stop').hidden=true;$('cas9Form').hidden=false;$('cas9Result').hidden=true;
      cas9ShowError(data.message);return;
    }
    if(kind==='results'||kind==='added'||kind==='lookup'||kind==='pair'){view('home');intro()}
    message(data.message);break;
  case 'toast':toast(data.message);break;
 }
});
window.addEventListener('error',e=>{setBusy('');message('界面错误：'+e.message)});
$('test').onclick=()=>{
 if(busy||document.querySelector('dialog[open]'))return;
 $('diagnosis').classList.remove('bad');
 $('diagnosis').textContent='正在检查本地环境…';
 $('testDone').disabled=true;$('vc').hidden=true;
 $('diagnostics').showModal();send('test');
};
$('diagnostics').oncancel=e=>{if($('testDone').disabled)e.preventDefault()};
$('vc').onclick=()=>send('runtime');
window.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||busy)return;
 if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();run()}
 if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();$('file').click()}
 if(e.key==='F1'){e.preventDefault();$('help').click()}
});
send('ready');