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
 {key:'grp_ptr',group:'ptr',name:'毛果杨 Populus trichocarpa',title:'毛果杨 Populus trichocarpa',kind:'毛果杨 · 参考基因组与编码/蛋白库',acc:'GCA_000002775.4',genomeKey:'ptr',cdsKey:'ptr_cds',pepKey:'ptr_pep',prot:false,metrics:[['组装长度','392.2','Mb'],['染色体','19','条'],['注释基因','34,699','个']],caption:'毛果杨 v4.1 合并检索项：核酸默认检索 CDS 库（ptr_cds，BLASTN），可切换为基因组（ptr）；蛋白质序列检索蛋白库（ptr_pep，BLASTP）。下方染色体图按参考基因组 ptr 展示。'},
 {key:'grp_tome',group:'tome',name:'毛白杨 Populus tomentosa',title:'毛白杨 Populus tomentosa',kind:'毛白杨 741 · 参考基因组与编码/蛋白库',acc:'GWHBJCQ00000000',genomeKey:'pt741',cdsKey:'cds',pepKey:'pep',prot:false,metrics:[['组装长度','1.507','Gb'],['染色体','57','条'],['注释基因','91,397','个']],caption:'毛白杨 741 合并检索项：核酸默认检索 CDS 库（cds，BLASTN），可切换为基因组（pt741）；蛋白质序列检索蛋白库（pep，BLASTP）。下方染色体图按参考基因组 pt741 展示。'},
 {key:'ptr',name:'毛果杨 v4.1 · 基因组',title:'毛果杨 v4.1 · Nisqually-1',kind:'默认参考基因组 · 毛果杨（模式树种）',acc:'GCA_000002775.4',metrics:[['组装长度','392.2','Mb'],['染色体','19','条'],['注释基因','34,699','个']],caption:'毛果杨 v4.1 默认参考基因组：19 条染色体，另含 27 条未锚定 scaffold；支持 Potri. 登录号本地检索。'},
 {key:'pt741',name:'毛白杨 741 · 基因组',title:'毛白杨 741 · 三倍体',kind:'毛白杨参考基因组',acc:'GWHBJCQ00000000',metrics:[['组装长度','1.507','Gb'],['染色体','57','条'],['注释基因','91,397','个']],caption:'19 个同源组，每组 3 条染色体。比对还包含 16,287 条未锚定序列。'},
 {key:'gm15',name:'毛白杨 GM15 · PTv2 基因组',title:'毛白杨 GM15 · PTv2',kind:'毛白杨参考基因组',acc:'GCA_018804465.1',metrics:[['组装长度','739.8','Mb'],['染色体','38','条'],['注释基因','60,139','个']],caption:'19 个同源组，每组 2 条染色体。比对还包含 2,367 条未锚定序列。'},
 {key:'cds',name:'毛白杨 741 · CDS',title:'毛白杨 741 · CDS',kind:'毛白杨 741 编码序列库',acc:'GWHBJCQ00000000',metrics:[['总长度','139.3','Mb'],['编码序列','101,227','条'],['最长序列','26,949','bp']]},
 {key:'pep',name:'毛白杨 741 · 蛋白质',title:'毛白杨 741 · 蛋白质',kind:'毛白杨 741 蛋白质库',acc:'GWHBJCQ00000000',prot:true,metrics:[['总长度','46.3','M aa'],['蛋白序列','101,227','条'],['最长序列','8,982','aa']]},
 {key:'ptr_cds',name:'毛果杨 v4.1 · CDS',title:'毛果杨 v4.1 · CDS',kind:'毛果杨编码与蛋白库',info:'毛果杨 v4.1 编码序列库',caption:'毛果杨 v4.1 CDS 库（34,699 基因 / 52,400 转录本 CDS），用于序列比对与登录号检索；仅作参考，毛白杨引物设计不得直接使用。'},
 {key:'ptr_pep',name:'毛果杨 v4.1 · 蛋白质',title:'毛果杨 v4.1 · 蛋白质',kind:'毛果杨编码与蛋白库',prot:true,info:'毛果杨 v4.1 蛋白库',caption:'毛果杨 v4.1 蛋白库，用于 BLASTP 同源比对参考；仅作参考。'},
 {key:'ptr_rna',name:'毛果杨 v4.1 · 转录本 mRNA',title:'毛果杨 v4.1 · 转录本 mRNA',kind:'毛果杨编码与蛋白库',info:'毛果杨 v4.1 mRNA 库',caption:'毛果杨 v4.1 mRNA 转录本库，用于参考序列比对；仅作参考，正式引物设计请改用 741 / 实测序列。'},
 {key:'ath_pep',name:'拟南芥 TAIR10 · 蛋白质',title:'拟南芥 TAIR10 · 蛋白质',kind:'拟南芥蛋白库',prot:true,info:'拟南芥 TAIR10 蛋白库',caption:'拟南芥 TAIR10 蛋白库，用于同源分析参照；同源只代表序列相似，不等于功能等同。'}
];
const examples=[
  '>741_cds_full GWHTBJCQ000002 完整CDS\nATGAGTTCACCTAATTCCCATGATTATCAGGAACAAGATCAAGAAGAAGAGATTAATCCACCGACACCAACAACAGCATTCCATACGCGTCAGTTGCTAGTCAGTTGCGCAGATCTCATTTCTCAATCTGACTTCTCCGCCGCTCAACGCCTTCTCTCCCATCTTTTGTCCACCTACAACTCTTCTCCTCATGGTGACTCCGCTGAGAGGTTGGTTCATCAATTTGTTCGAGCCCTCTCTCTCCGCCTTAATCGCCGTGCCAATCCCGCTAGGAGTACTACTACTGCTCCTCTTGTTTTCAATATGAACAGCATAGCTCCTCCTCCTCCTTGTACTACTACAAATACTAATAATAACAAGAGGATGGTGATCAGCTATAAGTCGATGGATCAGGACACTCTTCAGTCTTGCTATTTGTCTTTGAATCAGATCACCCCATTCATAAGATTCAGCCATCTAACTGCCAATCAGGCTATCTTGGAAGCCATACAAGTAGGGCAGCAAGCCATTCACATCATAGATTTTGATATTATGCATGGGGTGCAATGGCCTCCATTGATGCAAGCTTTGGCCGACCGATCTAACAACACTCTTCATCCTCCTCCTATGCTTCGGATCACAGGGACTGGTCATGATTTGAGCATCCTCCAAAGGACTGGGGATCGCCTTTTGAAATTTGCCCACTCCTTGGGCCTCAGGTTCCAATTCCATCCTCTTCTTCTTCTCAACAATGACCCTGCCTCTCTTGCCCTCTATCTCCCCTCAGCAATTACTCTTCTCCCAGATGAAGCCCTGGCGGTGAACTGCGTGTTGTGTCTTCACCGGTTCCTTATGGATGATTCTCGTGAACTGCTCCTTTTACTCCATAAAATCAAGGCCTTGAACCCCAATGTGGTGACGGTTGCTGAAAGGGAAGCCAACCACAACCACCTTCTCTTCTTGCAGAGGTTCCTGGAGGCCTTGGATCACTATACAGCTCTCTTCGACTCCCTAGAGGCAACCGTACCACCAAACAGCGAGGAGAGACTTGCAGTTGAGCAGATATGGTTTGGGAGAGAGATAATGGACATCGTAGCAGCAGAGGGAGAAGGAAGAAGAGAAAGGCACCAGAGGTTCGAGACATGGGAAATGATGCTAAAGAGTTCAGGGTTTAGCAACGTTCCATTGAGTCCCTTTGCACTTTCACAGGCCAAGCTCTTACTAAGGCTCCATTATCCTTCTAAGGGCTATCAGCTTCAGATTGTCAACAATTCTTTCTTCTTGGGTTGGCAAAATCATTCCCTCTTCTCTGTCTCTTCATGGCACTAG',
  '>741_protein_full GWHPBJCQ000002 完整蛋白\nMSSPNSHDYQEQDQEEEINPPTPTTAFHTRQLLVSCADLISQSDFSAAQRLLSHLLSTYNSSPHGDSAERLVHQFVRALSLRLNRRANPARSTTTAPLVFNMNSIAPPPPCTTTNTNNNKRMVISYKSMDQDTLQSCYLSLNQITPFIRFSHLTANQAILEAIQVGQQAIHIIDFDIMHGVQWPPLMQALADRSNNTLHPPPMLRITGTGHDLSILQRTGDRLLKFAHSLGLRFQFHPLLLLNNDPASLALYLPSAITLLPDEALAVNCVLCLHRFLMDDSRELLLLLHKIKALNPNVVTVAEREANHNHLLFLQRFLEALDHYTALFDSLEATVPPNSEERLAVEQIWFGREIMDIVAAEGEGRRERHQRFETWEMMLKSSGFSNVPLSPFALSQAKLLLRLHYPSKGYQLQIVNNSFFLGWQNHSLFSVSSWH'
];
const CODON={TTT:'F',TTC:'F',TTA:'L',TTG:'L',CTT:'L',CTC:'L',CTA:'L',CTG:'L',ATT:'I',ATC:'I',ATA:'I',ATG:'M',GTT:'V',GTC:'V',GTA:'V',GTG:'V',TCT:'S',TCC:'S',TCA:'S',TCG:'S',CCT:'P',CCC:'P',CCA:'P',CCG:'P',ACT:'T',ACC:'T',ACA:'T',ACG:'T',GCT:'A',GCC:'A',GCA:'A',GCG:'A',TAT:'Y',TAC:'Y',TAA:'*',TAG:'*',CAT:'H',CAC:'H',CAA:'Q',CAG:'Q',AAT:'N',AAC:'N',AAA:'K',AAG:'K',GAT:'D',GAC:'D',GAA:'E',GAG:'E',TGT:'C',TGC:'C',TGA:'*',TGG:'W',CGT:'R',CGC:'R',CGA:'R',CGG:'R',AGT:'S',AGC:'S',AGA:'R',AGG:'R',GGT:'G',GGC:'G',GGA:'G',GGG:'G'};
const STOP=new Set(['TAA','TAG','TGA']);
const POTRI_RE=/^Potri\.(?:\d{3}G\d{6}|T\d{6})(?:\.\d+)?$/i;
let blastVersion='', protein=false, db=dbs[0],nucTarget='cds',busy='',initialized=false,active=null,previous=null,lastRun=null,rows=[],filtered=[],page=0,index=0,timer,startTime,toastTime,extracting,currentTab='nuc';
let lookupReq=0,geneReq=0,geneView=null,domainReq=0,cas9CheckReq=0,cas9CheckedSeq='',cas9Source='custom',cas9LastResult=null,fromPotriInput='',fromIncompleteInput='';
let suggestReq=0,suggestTimer=null,lookupManyReq=0,lastLookupMany=[],templateReq=0,vectorReq=0,schemeReq=0,primerCheckReq=0,datasetReq=0,topReq=0,heatReq=0,homologReq=0,specReq=0;
let primerLong=false,homologLong=false,specLong=false,vectorCache={},primerVectors=[],primerPairsResult=null,lastPrimerTemplate=null,loadedDatasets=[],lastLookupFound=[],introAckReq=0;
let heatState={source:'deg',rowLabels:[],colLabels:[],matrix:[],missing:[],notes:[],truncated:false};
const pageSize=60;
const effDb=()=>{
 if(!db||!db.group)return db;
 const k=protein?db.pepKey:(nucTarget==='genome'?db.genomeKey:db.cdsKey);
 return dbs.find(d=>d.key===k)||dbs.find(d=>d.key===db.cdsKey);
};
const program=()=>{const r=effDb();return r.prot ? (protein?'blastp':'blastx') : (protein?'tblastn':'blastn')};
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
function fastaHeaderCount(seq){return (String(seq||'').match(/^\s*>/gm)||[]).length}
function classifyCds(raw){
 const s=cleanSeq(raw);
 if(/[^ACGT]/.test(s))return {ok:false,kind:'chars',message:'你看看这是cds吗？'};
 if(s.length<3)return {ok:false,kind:'no_atg_stop',message:'没有ATG或终止密码子'};
 const terminal=s.length%3===0&&STOP.has(s.slice(-3));
 // ① 先判断是否缺少起始 ATG 或终止密码子；该判断优先于内部终止密码子
 if(!s.startsWith('ATG')||!terminal)return {ok:false,kind:'no_atg_stop',message:'没有ATG或终止密码子'};
 // ② 通过无 ATG / 无终止密码子检查后，再判断序列内部是否含终止密码子
 let internal=false;
 for(let i=0;i+3<=s.length;i+=3){
   if(STOP.has(s.slice(i,i+3))&&!(terminal&&i+3===s.length)){internal=true;break}
 }
 if(internal)return {ok:false,kind:'internal_stop',message:'该基因内部含有终止密码子，燕子博士曾被坑过'};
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
function lookupLike(text){
 const t=String(text||'').trim();
 if(!t||/\s/.test(t)||t.startsWith('>'))return false;
 if(POTRI_RE.test(t))return true;
 if(/^Potri\./i.test(t))return true;
 if(/^\d{3}g?\d{6,7}(\.\d+)?$/i.test(t))return true;
 if(/^t\d{6}/i.test(t))return true;
 if(/^POPTR_/i.test(t)||/^POP_/i.test(t))return true;
 return false;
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
  ['毛果杨',[dbs.find(d=>d.key==='grp_ptr'),dbs.find(d=>d.key==='ptr_rna')].filter(Boolean)],
  ['毛白杨',[dbs.find(d=>d.key==='grp_tome'),dbs.find(d=>d.key==='gm15')].filter(Boolean)],
  ['其他参考库',dbs.filter(d=>d.key==='ath_pep')],
  ['自建库',dbs.filter(d=>d.custom)]
 ];
 for(const [label,list] of groups){
  if(!list.length)continue;
  const og=document.createElement('optgroup');og.label=label;
  for(const d of list)og.append(new Option(d.name,d.key));
  select.append(og);
 }
 select.value=db.key;
 $('dbstat').textContent=dbs.filter(d=>!d.group).length+' 个本地库 · 毛果杨默认';
}
function refreshGroupRoute(){
 const bar=$('groupRouteBar');if(!bar)return;
 bar.hidden=!db?.group||protein;
 $('groupRouteCds').classList.toggle('on',nucTarget!=='genome');
 $('groupRouteGenome').classList.toggle('on',nucTarget==='genome');
 $('groupRouteCds').setAttribute('aria-pressed',String(nucTarget!=='genome'));
 $('groupRouteGenome').setAttribute('aria-pressed',String(nucTarget==='genome'));
}
function intro(){
 const key=db.key, chartKey=db.group?db.genomeKey:key, data=chromosomes[chartKey],el=$('home');
 const lines=Array.from({length:19},(_,i)=>'<path d="M'+(14+i*10)+' 192 Q'+(165+i*5)+' '+(142-i*5)+' '+(202+i*14)+' -24"/>').join('');
 const art='<svg viewBox="0 0 360 160" preserveAspectRatio="xMaxYMid slice"><g stroke="#98cfaa" opacity=".45" fill="none" stroke-width=".95">'+lines+'<path stroke-width="2.7" d="M-4 168Q174 154 356 -8"/>'+Array.from({length:13},(_,i)=>'<path d="M'+(i*23+25)+' '+(165-i*5-i*i*.55)+'Q'+(i*23+93)+' '+(156-i*3-i*i*.65)+' 385 '+(201-i*10)+'"/>').join('')+'</g></svg>';
 let html='<div class="hero">'+art+'<div class="eyebrow">'+esc(db.kind||'自建'+(db.prot?'蛋白质':'核酸')+'库')+'</div><h1>'+esc(db.title||db.name)+'</h1><p>'+esc(db.acc||db.file)+'</p></div><div class="overview">';
 if(db.metrics) html+='<div class="metrics">'+db.metrics.map(([label,v,unit])=>'<div><p>'+label+'</p><strong>'+v+'</strong><small>'+unit+'</small></div>').join('')+'</div>';
 if(data){
   const colors=['#18735e','#6eb39c','#c1d978'], names=chartKey==='pt741'?['.1','.2','.3']:chartKey==='gm15'?['A','D']:[];
   html+='<div class="chart"><div class="titleRow"><h3>染色体长度</h3>'+(names.length?'<div class="legend">'+names.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+s+'</span>').join('')+'</div>':'')+'</div><div class="plot">';
   for(let i=0;i<=5;i++)html+='<div class="grid" style="bottom:'+i*20+'%"><span>'+i*10+(i===5?' Mb':'')+'</span></div>';
   for(let i=1;i<=19;i++){
     const group=data.filter(c=>c[0]===i);
     html+='<div class="group" data-group="'+i+'"><span>'+i+'</span>'+group.map((c,j)=>'<i title="'+c[3]+'  '+num(c[2])+' bp  ·  '+c[4]+'" style="height:'+c[2]/500000+'%;background:'+colors[j]+'"></i>').join('')+'</div>';
   }
   html+='</div><div class="caption" id="chromNote">'+db.caption+'</div></div>';
 }else if(db.info){
   html+='<div><h3>'+esc(db.info)+'</h3><p style="margin-top:10px">'+esc(db.caption||'')+'</p><p style="margin-top:10px">可通过顶部「登录号查询」按登录号检索，或通过「同源分析」查看相似序列。</p></div>';
 }else if(db.acc){
   html+='<div><h3>坐标与注释</h3><p style="margin-top:10px">本库来自 clone 741 的配套注释。命中位置以'+(db.prot?'氨基酸（aa）':'编码序列碱基（bp）')+'计。点击结果行，可查看原始基因和转录本 ID，也可以保存完整目标序列。</p><p style="margin-top:10px">若要获取染色体上的位置或两侧 DNA，请将目标数据库切换到对应的基因组。</p></div>';
 }else html+='<div><h3>本地 FASTA 索引</h3><p style="margin:10px 0">'+esc(db.stat)+'</p><button class="secondary" id="showDB">在资源管理器中显示</button></div>';
 const tip=db.group
  ? '按序列类型自动选库：核酸默认查 CDS 库（下方可切换查基因组），蛋白序列查蛋白库；下方染色体图取自参考基因组 '+chartKey+'。'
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
 $('method').textContent=db.group
  ? (protein?'输入蛋白序列，自动检索 '+db.pepKey+' 蛋白库':(nucTarget==='genome'?'输入核酸序列，当前检索 '+db.genomeKey+' 基因组（可切换回 CDS 库）':'输入核酸序列，默认检索 '+db.cdsKey+' CDS 库'))
  : ({blastn:'在目标核酸序列中搜索正、负链匹配',tblastn:'将目标核酸按六个阅读框翻译后比对',blastp:'直接搜索与查询相似的蛋白质',blastx:'将查询核酸按六个阅读框翻译后搜索蛋白库'})[program()];
 $('taskWrap').hidden=program()!=='blastn';
 refreshGroupRoute();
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
 if(!protein&&lookupLike(text)){
   const short=text.trim();
   $('tool').textContent='GENE';$('runLabel').textContent='检索基因';
   $('count').textContent='登录号简写 / 别名';$('clear').disabled=!text||!!busy;
   $('lookupHint').hidden=false;$('lookupHint').textContent='检测到登录号简写 / 别名 '+short+'：点击「检索基因」打开本地基因详情页（不运行 BLAST）。';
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
   if(!protein&&lookupLike(rawText)){lookupGene(rawText.trim());return}
   const queries=parse(rawText),opts=options(queries);
   if(!queries.length){$('query').focus();throw Error('请先粘贴序列、导入文件或载入示例。')}
   const minimum=({blastn:11,'blastn-short':7,megablast:28,blastp:3,'blastp-short':2,tblastn:3,blastx:9})[opts.task];
   if(queries.some(r=>r.seq.length<minimum))throw Error('当前模式的查询序列至少需要 '+minimum+(protein?' aa。':' nt。'));
   if(!(opts.evalue>0&&opts.evalue<=1e6)||!Number.isInteger(opts.targets)||opts.targets<1||opts.targets>500||!Number.isInteger(opts.hsps)||opts.hsps<1||opts.hsps>100){
     $('params').open=true;throw Error('请检查参数。E 值须大于 0 且不超过 1e6，目标数为 1–500，片段数为 1–100。');
   }
   message();
   const targetDb=effDb();
   const isPair=!db.group&&!protein&&!targetDb.prot&&opts.tool==='blastn';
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
   active={queries,db:targetDb,selKey:db.key,selName:db.name,input:rawText,...opts,pair:isPair,cdsInfo,translations,invalidCds,aaQueries};
   setBusy('results');
   if(isPair){
     $('busyTitle').textContent=aaQueries.length?'正在运行 BLASTN + TBLASTN':'正在运行 BLASTN';
     send('searchPair',{key:targetDb.key,task:opts.task,evalue:opts.evalue,targets:opts.targets,hsps:opts.hsps,filter:opts.filter,sequences:queries.map(q=>q.seq),aaQueries});
   }else{
     send('search',{key:targetDb.key,tool:opts.tool,task:opts.task,evalue:opts.evalue,targets:opts.targets,hsps:opts.hsps,filter:opts.filter,sequences:queries.map(q=>q.seq)});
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
function renderLookupFail(data){
 const el=$('error');el.hidden=false;
 let html='<div>'+esc(data.error||'未找到该登录号。')+'</div>';
 if(Array.isArray(data.suggestions)&&data.suggestions.length){
  html+='<div class="inline" style="margin-top:8px">'+data.suggestions.map(s=>'<button class="mini" data-look="'+esc(s.value)+'">'+esc(s.label||s.value)+'</button>').join('')+'</div>';
 }
 el.innerHTML=html;
 el.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>lookupGene(b.dataset.look));
}
function setBusy(kind){
 if(busy===kind)return;
 busy=kind;clearInterval(timer);
 for(const id of ['dna','protein','db','groupRouteCds','groupRouteGenome','demo','file','add','test','query','task','ev','targets','hsps','filter','run','clear','cas9Open'])$(id).disabled=!!kind;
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
 db=found;nucTarget='cds';refreshDBs();mode(protein);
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
 const extra=renderGeneExtra(data);
 if(extra)$('gene').querySelector('.geneMain').insertAdjacentHTML('afterend',extra);
 const gh=$('geneHeat');if(gh)gh.onclick=()=>openHeat([data.gene]);
 const gh2=$('geneHomolog');if(gh2)gh2.onclick=()=>openHomolog(data.gene);
 const gh3=$('genePrimer');if(gh3)gh3.onclick=()=>openPrimer({geneName:data.gene});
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
 db=dbs.find(d=>d.key==='grp_ptr');nucTarget='cds';protein=false;refreshDBs();mode(false);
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
 const fmtTa=v=>v&&typeof v==='object'?(Number(v.low).toFixed(1)+'–'+Number(v.high).toFixed(1)+' ℃'):(v==null?'—':fmt3(v)+' ℃');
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
 html+='<div class="casFoot">说明：综合评分为 rxy-cas9-primer 的本地启发式（GC 含量 + 末端碱基等，0–1），不等同于 CRISPR-P 在线综合分；CFD（Doench 2016）越高表示脱靶风险越大；脱靶初筛仅统计 NGG PAM 位点，非 NGG PAM 已排除；位点脱靶率 = ≤3 错配 NGG 位点数 ÷（完全一致 on-target NGG 位点数 + ≤3 错配 NGG 位点数），是初筛位点数量占比而非全基因组脱靶概率；同源基因预测为所选基因组中 0 错配完全一致的靶位点所覆盖基因的去重结果，仅供预测，需结合拷贝数与实验验证；脱靶指标在选靶后计算，不参与靶点淘汰。完整 CDS 按全外显子处理（无内含子信息）。</div>';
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
/* ================= v1.4 新增功能 ================= */
function splitStr(s){return String(s||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean)}
function splitList(text){return String(text||'').split(/[\s,，、;；]+/).map(x=>x.trim()).filter(Boolean)}
function kindLabel(k){return {gene:'基因',transcript:'转录本',alias:'别名'}[k]||k||'候选'}
function escArr(a){return Array.isArray(a)?a.map(esc).join('、'):esc(a)}
function annoChips(a){
 if(!a)return '<p class="note">暂无功能注释。</p>';
 const groups=[];
 if(a.family)groups.push(['家族',[a.family]]);
 const pfam=Array.isArray(a.pfam)?a.pfam:splitStr(a.pfam);
 if(pfam.length)groups.push(['Pfam',pfam]);
 const interpro=Array.isArray(a.interpro)?a.interpro:splitStr(a.interpro);
 if(interpro.length)groups.push(['InterPro',interpro]);
 const goBp=a.goBp||splitStr(a.go_bp),goMf=a.goMf||splitStr(a.go_mf),goCc=a.goCc||splitStr(a.go_cc);
 if(goBp.length)groups.push(['GO BP',goBp]);
 if(goMf.length)groups.push(['GO MF',goMf]);
 if(goCc.length)groups.push(['GO CC',goCc]);
 if(!groups.length)return '<p class="note">暂无功能注释。</p>';
 return groups.map(([lab,arr])=>'<div class="annoGroup"><span class="annoLab">'+esc(lab)+'</span>'+arr.map(x=>'<span class="annoChip">'+esc(x)+'</span>').join('')+'</div>').join('');
}
/* ---------- 首次使用说明 ---------- */
function openGuide(first=false){$('guideAckBar').hidden=!first;if(!$('guide').open)$('guide').showModal()}
/* ---------- 登录号候选下拉 ---------- */
function suggestReady(){
 const raw=$('query').value,t=raw.trim();
 if(protein||!t||/\s/.test(t)||t.startsWith('>')||t.length<4)return null;
 if(!lookupLike(t)&&!/^[A-Za-z0-9_.-]{4,}$/.test(t))return null;
 return t;
}
function scheduleSuggest(){
 clearTimeout(suggestTimer);
 const t=suggestReady();
 if(!t){hideSuggest();return}
 suggestTimer=setTimeout(()=>{const req=++suggestReq;send('suggest',{raw:t,reqId:req})},180);
}
function hideSuggest(){$('suggestBox').hidden=true;$('suggestBox').innerHTML=''}
function renderSuggestions(data){
 if(data.reqId!==suggestReq)return;
 const list=data.suggestions||[],box=$('suggestBox');
 if(!list.length){hideSuggest();return}
 box.innerHTML=list.map(s=>'<button type="button" class="suggestItem" data-val="'+esc(s.value)+'"><span class="suggestVal">'+esc(s.value)+'</span><small>'+esc(s.label||kindLabel(s.kind))+'</small></button>').join('');
 box.hidden=false;
 box.querySelectorAll('.suggestItem').forEach(b=>b.onclick=()=>{
  const v=b.dataset.val;$('query').value=v;hideSuggest();inspect();
  if(lookupLike(v))lookupGene(v);
 });
}
/* ---------- 批量登录号查询 ---------- */
function openGeneLook(){
 $('lookInput').value='';$('lookResults').innerHTML='';$('lookStatus').hidden=true;lastLookupMany=[];lastLookupFound=[];
 $('geneLookDialog').showModal();
}
function runLookupMany(){
 const qs=splitList($('lookInput').value);
 if(!qs.length){toast('请先输入登录号');return}
 if(qs.length>60){toast('批量查询最多 60 个登录号');return}
 const req=++lookupManyReq;
 $('lookStatus').hidden=false;$('lookStatus').textContent='正在批量查询 '+qs.length+' 个登录号…';
 send('lookupMany',{queries:qs,reqId:req});
}
function degSummaryRows(ds){return (ds?.datasets||[]).map(d=>'<tr><td>'+esc(d.dataset)+'</td><td>'+num(d.count)+'</td><td class="up">'+num(d.up||0)+'</td><td class="down">'+num(d.down||0)+'</td></tr>').join('')}
function renderLookCard(r){
 const g=r.gene||r.selectedId||r.query;
 if(!r.found){
  let h='<div class="lookCard lookFail"><b>'+esc(r.query)+'</b><div class="warn">'+esc(r.error||'未找到。')+'</div>';
  if(Array.isArray(r.suggestions)&&r.suggestions.length){h+='<div class="inline" style="margin-top:8px">'+r.suggestions.map(s=>'<button class="mini" data-look="'+esc(s.value)+'">'+esc(s.label||s.value)+'</button>').join('')+'</div>'}
  return h+'</div>';
 }
 const ann=r.annotation||{},tx=r.transcript||{},ptr=r.ptrGene||{};
 const pos=(r.chr?r.chr+':'+(r.lo!=null?num(r.lo):'')+'–'+(r.hi!=null?num(r.hi):''):'—')+(r.strand?' ('+esc(r.strand)+')':'');
 let h='<div class="lookCard">';
 h+='<div class="lookHead"><b>'+esc(g)+'</b><span class="badge">'+esc(tx.id||r.selectedId||'')+'</span></div>';
 h+='<div class="lookMeta">位置：'+esc(pos)+'　生物类型：'+esc(r.biotype||ptr.biotype||'—')+'　位点：'+esc(ptr.locus||r.locus||'—')+'</div>';
 if(tx.product||ann.protein)h+='<div class="lookMeta">产物：'+esc(tx.product||ann.protein)+'</div>';
 h+='<div class="annoWrap">'+annoChips(ann)+'</div>';
 if(Array.isArray(r.aliases)&&r.aliases.length)h+='<div class="lookMeta">别名：'+r.aliases.map(esc).join('、')+'</div>';
 if(r.degSummary&&(r.degSummary.total>0||(r.degSummary.datasets||[]).length)){
  h+='<div class="degMini">DEG 概览：共 '+num(r.degSummary.total)+' 条；<table class="dataTable"><thead><tr><th>数据集</th><th>总数</th><th>上调</th><th>下调</th></tr></thead><tbody>'+degSummaryRows(r.degSummary)+'</tbody></table></div>';
 }
 h+='<div class="casBtnRow"><button class="mini" data-look-detail="'+esc(g)+'">查看详情</button><button class="mini" data-look-heat="'+esc(g)+'">加入热图</button></div>';
 return h+'</div>';
}
function renderLookupMany(data){
 if(data.reqId!==lookupManyReq)return;
 const results=data.results||[];
 lastLookupMany=results;
 lastLookupFound=results.filter(r=>r.found).map(r=>r.gene||r.selectedId||r.query);
 $('lookStatus').hidden=false;
 $('lookStatus').textContent='共 '+results.length+' 项，找到 '+lastLookupFound.length+' 项，未找到 '+(results.length-lastLookupFound.length)+' 项。';
 $('lookResults').innerHTML=results.map(r=>renderLookCard(r)).join('')||'<p class="note">无结果。</p>';
 bindLookButtons();
}
function bindLookButtons(){
 $('lookResults').querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>lookupGene(b.dataset.look));
 $('lookResults').querySelectorAll('[data-look-detail]').forEach(b=>b.onclick=()=>{const g=b.dataset.lookDetail;$('geneLookDialog').close();lookupGene(g)});
 $('lookResults').querySelectorAll('[data-look-heat]').forEach(b=>b.onclick=()=>{openHeat([b.dataset.lookHeat]);$('geneLookDialog').close()});
}
/* ---------- 同源分析 ---------- */
const HOMOLOG_DB_OPTIONS=[
 {key:'pep',label:'毛白杨 741',fullLabel:'毛白杨 741 蛋白库'},
 {key:'ptr_pep',label:'毛果杨 v4.1',fullLabel:'毛果杨 v4.1 蛋白库'},
 {key:'ath_pep',label:'拟南芥 TAIR10',fullLabel:'拟南芥 TAIR10 蛋白库'}
];
let homologLastQuery='';
function homologErr(msg){$('homologError').hidden=!msg;$('homologError').textContent=msg||''}
function openHomolog(prefill){
 if(prefill)$('homologQuery').value=prefill;
 const hp=$('homologProtein');if(hp)hp.value='';
 $('homologResult').innerHTML='';homologErr('');
 setHomologBusyUi(false);
 if(!$('homologDialog').open)$('homologDialog').showModal();
}
function getCheckedHomologTargets(which){
 const sel=which==='result'?'.homologResDb:checked':'.homologTopDb:checked';
 return Array.from(document.querySelectorAll(sel)).map(c=>c.value);
}
function setHomologTargetChecks(targets){
 const set=new Set(targets||[]);
 document.querySelectorAll('.homologTopDb,.homologResDb').forEach(c=>{c.checked=set.has(c.value)});
}
function setHomologBusyUi(on){
 homologLong=!!on;
 $('homologRun').disabled=!!on;
 $('homologStop').hidden=!on;
 const cb=$('homologContinueBtn');
 if(cb)cb.disabled=!!on;
}
function runHomolog(opts){
 opts=opts&&typeof opts==='object'&&!Array.isArray(opts)?opts:{};
 if(homologLong){homologErr('同源分析正在运行中，请等待完成或点击「取消」后再选择基因组。');return}
 const source=opts.source==='result'?'result':'top';
 const targets=Array.isArray(opts.targets)?opts.targets:getCheckedHomologTargets(source);
 const valid=HOMOLOG_DB_OPTIONS.map(o=>o.key).filter(k=>targets.includes(k));
 if(!valid.length){
  homologErr('请至少选择一个目标基因组（蛋白库）：毛白杨 741 / 毛果杨 v4.1 / 拟南芥 TAIR10。');
  toast('请至少选择一个目标基因组（蛋白库）');
  return;
 }
 const hp=$('homologProtein');
 const rawProtein=hp?hp.value:'';
 if(fastaHeaderCount(rawProtein)>1){homologErr('一次只支持一条蛋白序列：检测到多条 FASTA，请只保留一条后再查询。');setHomologBusyUi(false);return}
 const protein=cleanSeq(rawProtein);
 let q=protein?'':$('homologQuery').value.trim();
 if(!protein&&!q&&homologLastQuery){q=homologLastQuery;$('homologQuery').value=q}
 if(!protein&&!q){homologErr('请输入登录号、基因名，或在「蛋白序列」中粘贴蛋白序列。');return}
 if(protein)homologLastQuery='';else homologLastQuery=q;
 setHomologTargetChecks(valid);
 homologErr('');
 setHomologBusyUi(true);
 const names=HOMOLOG_DB_OPTIONS.filter(o=>valid.includes(o.key)).map(o=>o.label).join(' + ');
 $('homologResult').innerHTML='<div class="spinner"></div><p class="note">正在本地运行 BLASTP（'+esc(names)+'）…</p>';
 send('homolog',{query:q,proteinSeq:protein||undefined,name:protein?'自定义蛋白序列':undefined,maxTargets:Number($('homologMax').value),targets:valid});
}
function renderHomolog(d){
 setHomologBusyUi(false);
 if(!d||d.ok===false){homologErr(d&&d.error||'同源分析失败');return}
 const q=d.query||{},sum=d.summary||{};
 const targetsUsed=Array.isArray(d.selectedTargets)?d.selectedTargets:(Array.isArray(d.targets)?d.targets:['pep','ath_pep']);
 setHomologTargetChecks(targetsUsed);
 let h='';
 // 结果区顶部「自选基因组继续分析」控制条
 h+='<div class="homologResBar" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:14px;background:#f6faf7">';
 h+='<p style="font-size:13px;font-weight:600;margin-bottom:6px">选择目标基因组继续分析（与本次实际查询库一致）</p>';
 h+='<div class="inline" style="flex-wrap:wrap;gap:14px">';
 h+=HOMOLOG_DB_OPTIONS.map(o=>'<label style="display:flex;align-items:center;gap:5px;font-weight:500"><input type="checkbox" class="homologResDb" value="'+o.key+'"'+(targetsUsed.includes(o.key)?' checked':'')+'>'+esc(o.label)+'（蛋白库）</label>').join('');
 h+='</div><div class="casBtnRow" style="margin-top:10px;align-items:center">';
 h+='<button type="button" id="homologContinueBtn" class="primary" style="width:auto;padding:0 16px"'+ (homologLong?' disabled':'') +'>按所选基因组继续分析</button>';
 h+='<span class="note">沿用当前最大命中数（'+Number($('homologMax').value||10)+' 个），也可修改上方「最大命中数」后再点击</span></div></div>';
 if(q.source==='custom')h+='<div class="note">当前查询为粘贴的自定义蛋白序列（'+(q.aaLen!=null?num(q.aaLen)+' aa':'长度未知')+'），未经过本地基因检索；继续分析沿用该蛋白序列。</div>';

 h+='<div class="geneMetrics" style="margin-bottom:14px">';
 h+='<div><p>基因</p><strong style="font-size:15px">'+esc(q.gene||(q.source==='custom'?'自定义蛋白序列':'—'))+'</strong></div>';
 h+='<div><p>转录本 / 蛋白</p><strong style="font-size:13px">'+esc(q.transcript||q.protein||'—')+'</strong></div>';
 h+='<div><p>蛋白长度</p><strong>'+(q.aaLen!=null?num(q.aaLen)+' aa':'—')+'</strong></div>';
 h+='<div><p>位置</p><strong style="font-size:12px">'+esc(q.chr?q.chr+(q.lo!=null?':'+num(q.lo)+'–'+num(q.hi):''):'—')+'</strong></div></div>';
 h+='<div class="annoWrap">'+annoChips(q.annotation||{})+'</div>';
 if(Array.isArray(q.domains)&&q.domains.length){
  h+='<div class="lookMeta">结构域：'+q.domains.map(x=>esc(x.name||x.acc||'')).join('、')+'</div>';
 }
 if((d.notes||[]).length)h+='<div class="note">'+d.notes.map(esc).join('<br>')+'</div>';
 if((d.warnings||[]).length)h+='<div class="casWarnings">'+d.warnings.map(esc).join('<br>')+'</div>';
 h+='<div class="note">命中数按合并 HSP 后的蛋白条目计，不等于不同同源基因数；序列相似与排名不能直接证明正交同源或功能等价。</div>';

 let sections=[];
 if(Array.isArray(d.sections)){
  sections=d.sections;
 }else{
  // 兼容未带 sections 的旧调用数据
  if(targetsUsed.includes('pep'))sections.push({key:'pep',label:'毛白杨 741 蛋白库',rows:Array.isArray(d.poplar741)?d.poplar741:[],geneCount:sum.poplar741GeneCount});
  if(targetsUsed.includes('ath_pep'))sections.push({key:'ath_pep',label:'拟南芥 TAIR10 蛋白库',rows:Array.isArray(d.arabidopsis)?d.arabidopsis:[],geneCount:sum.arabidopsisGeneCount});
 }
 for(const sec of sections){
  const rows=Array.isArray(sec.rows)?sec.rows:[];
  const gc=sec.geneCount!=null?sec.geneCount:'—';
  if(sec.key==='pep'){
   h+='<h3 style="margin-top:14px">毛白杨 741 同源蛋白（合并后 '+rows.length+' 个蛋白条目，涉及 '+gc+' 个不同基因；已合并同一蛋白多个 HSP）</h3>';
   if(!rows.length)h+='<p class="note">该蛋白库（'+esc(sec.label||'毛白杨 741')+'）在当前 E 值 / 目标数下无命中。</p>';
   else{
    h+='<div class="tableWrap"><table class="dataTable"><thead><tr><th>#</th><th>基因</th><th>登录号</th><th>mRNA</th><th>位置</th><th>一致率</th><th>查询覆盖</th><th>E 值</th><th>得分</th><th>HSP数</th><th>操作</th></tr></thead><tbody>';
    h+=rows.map(x=>'<tr><td>'+x.rank+'</td><td>'+esc(x.geneName||'—')+'</td><td>'+esc(x.geneAcc||'—')+'</td><td>'+esc(x.mrnaId||'—')+'</td><td>'+esc(x.chr?x.chr+(x.lo!=null?num(x.lo)+'–'+num(x.hi):''):'—')+'</td><td>'+fmtPct(x.pident)+'</td><td>'+fmtPct(x.queryCoveragePct)+'</td><td>'+esc(x.evalue)+'</td><td>'+x.bitscore+'</td><td>'+(x.hspCount||1)+'</td><td class="actionCell"><button class="mini" data-hom-tmpl="cds741|'+esc(x.geneAcc||x.mrnaId||x.subjectId||'')+'">载入 741 CDS</button><button class="mini" data-hom-tmpl="promoter741|'+esc(x.geneAcc||x.geneName||'')+'">载入启动子</button></td></tr>').join('');
    h+='</tbody></table></div>';
   }
  }else if(sec.key==='ptr_pep'){
   h+='<h3 style="margin-top:14px">毛果杨 v4.1 同源蛋白（合并后 '+rows.length+' 个蛋白条目，涉及 '+gc+' 个不同基因；已合并同一蛋白多个 HSP）</h3>';
   if(!rows.length)h+='<p class="note">该蛋白库（'+esc(sec.label||'毛果杨 v4.1')+'）在当前 E 值 / 目标数下无命中。</p>';
   else{
    h+='<div class="tableWrap"><table class="dataTable"><thead><tr><th>#</th><th>基因</th><th>转录本</th><th>蛋白登录号</th><th>位置</th><th>一致率</th><th>查询覆盖</th><th>E 值</th><th>得分</th><th>HSP数</th><th>操作</th></tr></thead><tbody>';
    h+=rows.map(x=>'<tr><td>'+x.rank+'</td><td>'+esc(x.gene||x.geneName||'—')+'</td><td>'+esc(x.mrnaId||x.subjectId||'—')+'</td><td>'+esc(x.proteinId||'—')+'</td><td>'+esc(x.chr?x.chr+(x.lo!=null?':'+num(x.lo)+'–'+num(x.hi):''):'—')+'</td><td>'+fmtPct(x.pident)+'</td><td>'+fmtPct(x.queryCoveragePct)+'</td><td>'+esc(x.evalue)+'</td><td>'+x.bitscore+'</td><td>'+(x.hspCount||1)+'</td><td class="actionCell">'+(x.gene?'<button class="mini" data-ptr-look="'+esc(x.gene)+'">基因详情</button>':'')+'<button class="mini" data-ptr-copy="'+esc(x.subjectId||x.mrnaId||'')+'">复制登录号</button></td></tr>').join('');
    h+='</tbody></table></div>';
   }
  }else if(sec.key==='ath_pep'){
   h+='<h3 style="margin-top:14px">拟南芥 TAIR10 同源蛋白（合并后 '+rows.length+' 个蛋白条目，涉及 '+gc+' 个不同 AGI；已合并同一蛋白多个 HSP）</h3>';
   if(!rows.length)h+='<p class="note">该蛋白库（'+esc(sec.label||'拟南芥 TAIR10')+'）在当前 E 值 / 目标数下无命中。</p>';
   else{
    h+='<div class="tableWrap"><table class="dataTable"><thead><tr><th>#</th><th>AGI</th><th>符号</th><th>名称 / 描述</th><th>一致率</th><th>查询覆盖</th><th>E 值</th><th>得分</th><th>HSP数</th><th>摘要</th></tr></thead><tbody>';
    h+=rows.map(x=>'<tr><td>'+x.rank+'</td><td>'+esc(x.agi||'—')+'</td><td>'+esc(x.symbol||'—')+'</td><td>'+esc(x.fullName||x.shortDescription||x.description||'—')+'</td><td>'+fmtPct(x.pident)+'</td><td>'+fmtPct(x.queryCoveragePct)+'</td><td>'+esc(x.evalue)+'</td><td>'+x.bitscore+'</td><td>'+(x.hspCount||1)+'</td><td class="noteCell">'+esc(x.summary||'')+'</td></tr>').join('');
    h+='</tbody></table></div>';
   }
  }
 }
 if(!sections.length)h+='<p class="note">本次未选择目标蛋白库。</p>';

 $('homologResult').innerHTML=h;
 $('homologResult').querySelectorAll('[data-hom-tmpl]').forEach(b=>b.onclick=()=>{
  const [src,id]=b.dataset.homTmpl.split('|');
  $('homologDialog').close();
  openPrimer({templateSource:src,templateId:id,geneName:q.gene||''});
 });
 const cont=$('homologContinueBtn');
 if(cont)cont.onclick=()=>{
  const targets=getCheckedHomologTargets('result');
  const hp=$('homologProtein');
  const keepProtein=hp?cleanSeq(hp.value):'';
  if(keepProtein){
   // 自定义蛋白查询：保留蛋白框内容，继续按该蛋白序列分析，不回退到登录号框。
  }else{
   const qv=$('homologQuery').value.trim()||homologLastQuery||'';
   if(qv)$('homologQuery').value=qv;
  }
  runHomolog({source:'result',targets});
 };
 $('homologResult').querySelectorAll('[data-ptr-copy]').forEach(b=>b.onclick=()=>{if(b.dataset.ptrCopy)send('copy',{text:b.dataset.ptrCopy})});
 $('homologResult').querySelectorAll('[data-ptr-look]').forEach(b=>b.onclick=()=>{const g=b.dataset.ptrLook;if(g){$('homologDialog').close();lookupGene(g)}});
 $('homologResult').querySelectorAll('.homologResDb').forEach(c=>c.addEventListener('change',()=>{
  document.querySelectorAll('.homologTopDb').forEach(x=>{if(x.value===c.value)x.checked=c.checked});
 }));
}
/* ---------- 引物设计 ---------- */
function switchPrimerTab(id){
 for(const p of ['panelPrimer','panelVector','panelCheck'])$(p).hidden=p!==id;
 document.querySelectorAll('#primerTabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.primerTab===id)));
}
function specGenomeForSource(src){
 if(src==='ptr_cds'||src==='ptr_rna')return 'ptr';
 return 'pt741';
}
function openPrimer(prefill={}){
 switchPrimerTab('panelPrimer');
 if(prefill.geneName)$('primerGeneName').value=prefill.geneName;
 if(prefill.purpose)$('primerPurpose').value=prefill.purpose;
 if(prefill.templateSource)$('primerTmplSource').value=prefill.templateSource;
 if(prefill.templateId)$('primerTmplId').value=prefill.templateId;
 if(prefill.templateSeq)$('primerTemplate').value=prefill.templateSeq;
 $('primerTmplRow').hidden=$('primerTmplSource').value==='custom';
 $('primerResult').innerHTML='';$('primerVectorResult').innerHTML='';$('primerCheckResult').innerHTML='';
 applyPreset();
 if(!primerVectors.length)send('vectors',{reqId:++vectorReq});
 $('primerDialog').showModal();
 updateNamePreview();
}
function updateNamePreview(){
 const base=($('primerGeneName').value.trim()||'Gene')+'-'+($('primerPurpose').value.trim()||'PCR');
 const repeat=$('primerRepeat').value,alt=$('primerAlt').value;
 let suffix=repeat==='首次'?'':repeat;
 if(alt!=='无')suffix+=alt;
 $('primerNamePreview').textContent='命名预览（建议）：'+base+(suffix?'_'+suffix:'')+'F / R；多候选会依次加 a、b 后缀。';
}
function parsePair(str,dmin,dmax){
 const m=String(str||'').split(/[-–—]/).map(x=>Number(x.trim()));
 if(m.length>=2&&Number.isFinite(m[0])&&Number.isFinite(m[1]))return {min:m[0],max:m[1]};
 return {min:dmin,max:dmax};
}
function parseTriple(str,def){
 const m=String(str||'').split(/[-–—]/).map(x=>Number(x.trim()));
 if(m.length===3&&m.every(Number.isFinite))return {min:m[0],opt:m[1],max:m[2]};
 return {min:def[0],opt:def[1],max:def[2]};
}
function applyPreset(){
 const p=$('primerPreset').value;
 if(p==='pcr'){$('primerProduct').value='100 – 1000';$('primerTm').value='58 – 60 – 62';$('primerSize').value='18 – 20 – 25';$('primerGc').value='40 – 60'}
 else if(p==='qpcr'){$('primerProduct').value='70 – 150';$('primerTm').value='58 – 60 – 62';$('primerSize').value='18 – 20 – 25';$('primerGc').value='40 – 60'}
}
function handleTemplate(data){
 if(data.reqId!==templateReq)return;
 if(!data.ok){$('primerTmplMeta').innerHTML='<span class="bad">✗ '+esc(data.error||'载入模板失败')+'</span>';return}
 $('primerTemplate').value=data.sequence||'';
 const warn=data.warning||'';
 $('primerTmplMeta').innerHTML='<span class="ok">✓ '+esc(data.name||'')+' · '+num(data.length||0)+' bp</span>'+(warn?'<div class="bad" style="margin-top:4px">'+esc(warn)+'</div>':'');
 lastPrimerTemplate={seq:data.sequence,name:data.name,source:data.source};
}
function primerErr(msg){primerLong=false;$('primerStop').hidden=true;$('primerResult').innerHTML='<div class="casWarnings">'+esc(msg)+'</div>'}
function collectPrimerData(){
 const src=$('primerTmplSource').value;
 const product=parsePair($('primerProduct').value,100,1000);
 const tm=parseTriple($('primerTm').value,[58,60,62]);
 const size=parseTriple($('primerSize').value,[18,20,25]);
 const gc=parsePair($('primerGc').value,40,60);
 const target=splitList($('primerTarget').value);
 return {
  templateSeq:cleanSeq($('primerTemplate').value),templateName:lastPrimerTemplate?.name||'',templateSource:src,
  geneName:$('primerGeneName').value.trim(),purpose:$('primerPurpose').value.trim(),
  repeat:$('primerRepeat').value,alternative:$('primerAlt').value,preset:$('primerPreset').value,
  productMin:product.min,productMax:product.max,
  tmMin:tm.min,tmMax:tm.max,optTm:tm.opt,
  minSize:size.min,optSize:size.opt,maxSize:size.max,
  gcMin:gc.min,gcMax:gc.max,
  targetStart:target[0]?Number(target[0]):null,targetLen:target[1]?Number(target[1]):null,
  saltMonovalent:numOrInput($('primerSaltMon').value),saltDivalent:numOrInput($('primerSaltDivalent').value),
  dntpConc:numOrInput($('primerDntp').value),dnaConc:numOrInput($('primerDna').value),
  numReturn:Number($('primerNumReturn').value)||10
 };
}
function numOrInput(v){const n=Number(v);return Number.isFinite(n)&&n>0?n:null}
function runPrimerDesign(){
 const seq=cleanSeq($('primerTemplate').value);
 if(!seq){primerErr('请先载入模板或粘贴模板序列。');return}
 const data=collectPrimerData();
 primerLong=true;$('primerStop').hidden=false;
 $('primerResult').innerHTML='<div class="spinner"></div><p class="note">正在本地设计引物…</p>';
 send('primerDesign',data);
}
function specStatusMap(s){
 return {no_off_target_found_within_search_scope:'在所选参考与搜索参数内未发现潜在产物',potential_off_target:'发现潜在产物，需核对',incomplete:'结果不完整'}[s]||s||'—';
}
function renderPrimerDesign(d){
 primerLong=false;$('primerStop').hidden=true;
 primerPairsResult=d;
 const pairs=d.pairs||[];
 const specSelect=document.createElement('div');
 let h='';
 if(d.template)h+='<div class="casSummary">模板：'+esc(d.template.name||'')+'（'+esc(d.template.source||'')+'，'+num(d.template.length||0)+' bp）</div>';
 if(!pairs.length){
  h+='<div class="domainEmpty"><h3>未设计出引物对</h3><p>可按以下顺序逐项放宽约束：产物大小范围 → Tm 区间 → GC 含量 → 目标位置约束 → 引物互补性；一次只松一个条件后重新设计。</p></div>';
  if(d.explanation){h+='<pre class="explainBox">'+esc(typeof d.explanation==='string'?d.explanation:JSON.stringify(d.explanation,null,2))+'</pre>'}
  if((d.warnings||[]).length)h+='<div class="casWarnings">'+d.warnings.map(esc).join('<br>')+'</div>';
 }else{
  h+='<div class="casActions"><label class="check">特异性筛查参考<select id="primerSpecGenome">'+['pt741:毛白杨 741 基因组','gm15:毛白杨 GM15 基因组','ptr:毛果杨 v4.1 基因组','ptr_cds:毛果杨 CDS','ptr_rna:毛果杨 mRNA','cds:741 CDS 库'].map(o=>{const[k,v]=o.split(':');return '<option value="'+k+'">'+esc(v)+'</option>'}).join('')+'</select></label><button class="secondary" id="primerSpecAll" type="button">全部特异性筛查</button><button class="secondary" id="primerCopyAll" type="button">复制全部引物</button><button class="secondary" id="primerExport" type="button">导出 TSV</button></div>';
  h+=pairs.map(p=>renderPrimerPair(p)).join('');
 }
  if((d.notes||[]).length)h+='<div class="note">'+d.notes.map(esc).join('<br>')+'</div>';
  $('primerResult').innerHTML=h;
  if(pairs.length){
   $('primerSpecGenome').value=specGenomeForSource(d.template?.source||$('primerTmplSource').value);
   $('primerSpecAll').onclick=()=>pairs.forEach(p=>runSpecificity(p.index));
   $('primerCopyAll').onclick=()=>send('copy',{text:primerPairsTSV(d)});
   $('primerExport').onclick=()=>save(primerPairsTSV(d),'Primers_'+safeName(d.template?.name||'design')+'.tsv');
   $('primerResult').querySelectorAll('[data-pair]').forEach(el=>{
    const i=Number(el.dataset.pair);
    el.querySelector('[data-spec]').onclick=()=>runSpecificity(i);
    el.querySelectorAll('[data-copy-seq]').forEach(b=>b.onclick=()=>send('copy',{text:b.dataset.copySeq}));
   });
  }
 // fill pair select in vector tab
 const sel=$('primerPairSelect');sel.replaceChildren(new Option('— 不加接头 —',''),...pairs.map(p=>new Option(p.nameF+' / '+p.nameR,String(p.index))));
}
function thermoRow(t){
 if(!t)return '';
 const keys=[['fHairpinTh','F 发夹'],['fSelfAnyTh','F 自互补(任意)'],['fSelfEndTh','F 自互补(末端)'],['fEndStability','F 末端稳定性'],['rHairpinTh','R 发夹'],['rSelfAnyTh','R 自互补(任意)'],['rSelfEndTh','R 自互补(末端)'],['rEndStability','R 末端稳定性'],['pairComplAnyTh','配对互补(任意)'],['pairComplEndTh','配对互补(末端)']];
 return keys.filter(([k])=>t[k]!=null).map(([k,lab])=>'<span class="thermo"><b>'+esc(lab)+'</b>'+fmt3(t[k])+'</span>').join('');
}
function renderPrimerPair(p){
 const t=p.thermo||{};
 let h='<div class="primerCard" data-pair="'+p.index+'">';
 h+='<div class="casCardHead"><h3>'+esc(p.nameF||'F')+' / '+esc(p.nameR||'R')+'</h3><span class="scorePill">产物 '+num(p.productSize||0)+' bp</span></div>';
 h+='<div class="primerSeq"><div><code>5′-'+esc(p.seqF)+'-3′</code><button class="mini" data-copy-seq="'+esc(p.seqF)+'">复制 F</button></div>';
 h+='<div><code>5′-'+esc(p.seqR)+'-3′</code><button class="mini" data-copy-seq="'+esc(p.seqR)+'">复制 R</button></div></div>';
 h+='<div class="casMetrics">';
 h+='<div><span>F 长度 / Tm / GC</span><b>'+num(p.lenF||0)+' nt / '+fmt3(p.tmF)+' / '+fmt3(p.gcF)+'%</b></div>';
 h+='<div><span>R 长度 / Tm / GC</span><b>'+num(p.lenR||0)+' nt / '+fmt3(p.tmR)+' / '+fmt3(p.gcR)+'%</b></div>';
 h+='<div><span>位置 (1-based)</span><b>'+(p.startF!=null?num(p.startF)+'–'+num(p.endF):'—')+' / '+(p.startR!=null?num(p.startR)+'–'+num(p.endR):'—')+'</b></div>';
 h+='<div><span>惩罚 / Tm 差 / Ta 建议</span><b>'+fmt3(p.penalty)+' / '+fmt3(p.tmDiff)+' / '+fmtTa(p.taRecommended)+'</b></div>';
 h+='</div>';
 if(Object.keys(t).length)h+='<div class="thermoWrap">'+thermoRow(t)+'</div>';
 if((p.warnings||[]).length)h+='<div class="casWarnings">'+p.warnings.map(esc).join('<br>')+'</div>';
 h+='<div class="casActions"><button class="secondary" data-spec type="button">特异性筛查</button></div>';
 const spec=primerPairsResult?.spec?.[p.index];
 if(spec)h+='<div class="specBlock">'+renderSpecBlock(spec)+'</div>';
 return h+'</div>';
}
function runSpecificity(index){
 const p=primerPairsResult?.pairs?.find(x=>x.index===index);
 if(!p)return;
 const genome=$('primerSpecGenome')?$('primerSpecGenome').value:specGenomeForSource($('primerTmplSource').value);
 specLong=true;
 const d=collectPrimerData();
 send('primerSpecificity',{pairs:[{index:p.index,nameF:p.nameF,seqF:p.seqF,nameR:p.nameR,seqR:p.seqR}],genome,productMin:d.productMin,productMax:d.productMax,maxMismatch:3,threePrimeBases:3,maxThreePrimeMismatch:1});
}
function renderSpecBlock(data){
 const pair=(data.pairs||[])[0];
 if(!pair)return '<p class="note">无特异性结果。</p>';
 let h='<div class="lookMeta">状态：<b>'+esc(specStatusMap(pair.status))+'</b></div>';
 if(pair.singleHits)h+='<div class="lookMeta">单命中：F '+esc(pair.singleHits.F!=null?pair.singleHits.F:'—')+' · R '+esc(pair.singleHits.R!=null?pair.singleHits.R:'—')+'</div>';
 if(pair.products&&pair.products.length){
  h+='<div class="tableWrap"><table class="dataTable"><thead><tr><th>目标</th><th>位置</th><th>长度</th><th>F 错配</th><th>R 错配</th><th>备注</th></tr></thead><tbody>';
  h+=pair.products.map(x=>{
   const subj=x.chrAlias||x.sseqid||x.subject||'—';
   const st=x.fStart!=null?Math.min(x.fStart,x.rStart):x.start, en=x.rEnd!=null?Math.max(x.fEnd,x.rEnd):x.end;
   const len=x.productLength!=null?x.productLength:x.length;
   const mf=x.mismatchesF!=null?(x.mismatchesF+(x.threePrimeMismatchesF?'（3′ '+x.threePrimeMismatchesF+'）':'')):x.mismatchesF;
   const mr=x.mismatchesR!=null?(x.mismatchesR+(x.threePrimeMismatchesR?'（3′ '+x.threePrimeMismatchesR+'）':'')):x.mismatchesR;
   const note=[x.orientation?'方向 '+x.orientation:'',x.note||''].filter(Boolean).join('；');
   return '<tr><td>'+esc(subj)+'</td><td>'+esc(subj)+' '+esc(st!=null?num(st):'—')+'–'+esc(en!=null?num(en):'—')+'</td><td>'+esc(len!=null?num(len):'—')+'</td><td>'+esc(mf??'—')+'</td><td>'+esc(mr??'—')+'</td><td class="noteCell">'+esc(note)+'</td></tr>';
  }).join('');
  h+='</tbody></table></div>';
 }else h+='<p class="note">未检索到潜在产物。</p>';
 if((pair.warnings||[]).length)h+='<div class="casWarnings">'+pair.warnings.map(esc).join('<br>')+'</div>';
 return h;
}
function renderSpecificity(data){
 specLong=false;
 if(!primerPairsResult)return;
 const pair=(data.pairs||[])[0];
 if(pair){primerPairsResult.spec=primerPairsResult.spec||{};primerPairsResult.spec[pair.index]=data}
 // re-render keeping current selection
 const genome=$('primerSpecGenome')?$('primerSpecGenome').value:specGenomeForSource($('primerTmplSource').value);
 $('primerResult').innerHTML='';renderPrimerDesign(primerPairsResult);
 if($('primerSpecGenome'))$('primerSpecGenome').value=genome;
}
function primerPairsTSV(d){
 const rows=[['name_F','seq_F','len_F','tm_F','gc_F','name_R','seq_R','len_R','tm_R','gc_R','product_size','start_F','end_F','start_R','end_R','penalty','tm_diff','ta_recommended']];
 for(const p of d.pairs||[]){const ta=p.taRecommended&&typeof p.taRecommended==='object'?(p.taRecommended.low+'-'+p.taRecommended.high):p.taRecommended;rows.push([p.nameF,p.seqF,p.lenF,p.tmF,p.gcF,p.nameR,p.seqR,p.lenR,p.tmR,p.gcR,p.productSize,p.startF,p.endF,p.startR,p.endR,p.penalty,p.tmDiff,ta])}
 const cell=x=>String(x??'').replace(/[\t\r\n]/g,' ');
 return rows.map(r=>r.map(cell).join('\t')).join('\r\n');
}
/* ---------- 载体与克隆 ---------- */
function renderVectors(data){
 if(data.reqId!==vectorReq)return;
 primerVectors=data.vectors||[];
 const sel=$('primerVector');
 sel.replaceChildren(...primerVectors.map(v=>new Option(v.name+' · '+num(v.length||0)+' bp'+(v.groupLabel?'（'+v.groupLabel+'）':''),v.id)));
 vectorCache={enzymes:data.enzymes||{},vectors:primerVectors};
}
function runVectorScheme(){
 const insert=cleanSeq($('primerInsert').value);
 if(!insert){toast('请先粘贴插入片段序列。');return}
 const vId=$('primerVector').value;
 const pairIdx=$('primerPairSelect').value;
 const pair=pairIdx!==''?primerPairsResult?.pairs?.find(p=>String(p.index)===pairIdx):null;
 send('vectorScheme',{vectorId:vId,insertSeq:insert,pair:pair?{seqF:pair.seqF,seqR:pair.seqR,nameF:pair.nameF,nameR:pair.nameR}:undefined,reqId:++schemeReq});
}
function renderVectorScheme(data){
 if(data.reqId!==schemeReq)return;
 if(!data.ok){$('primerVectorResult').innerHTML='<div class="casWarnings">'+esc(data.error||'载体分析失败')+'</div>';return}
 const v=data.vector||{},ins=data.insert||{};
 const stops=Array.isArray(ins.stops)?ins.stops:[];
 const terminalPos=ins.endsWithStop&&ins.length&&ins.length%3===0?ins.length-2:null;
 const internalStops=stops.filter(s=>s.pos1!==terminalPos);
 const gc=ins.gcPercent!=null?ins.gcPercent:ins.gc;
 let h='';
 if(v.name)h+='<div class="casSummary">载体：'+esc(v.name)+' · '+num(v.length||0)+' bp'+(v.summary?' · '+esc(v.summary):'')+'</div>';
 const feats=Array.isArray(v.features)?v.features.map(f=>typeof f==='string'?f:(f.name||f.label||'')).filter(Boolean):[];
 if(feats.length)h+='<div class="lookMeta">特征：'+feats.map(esc).join('、')+'</div>';
 h+='<div class="casMetrics">';
 h+='<div><span>插入长度</span><b>'+(ins.length!=null?num(ins.length)+' bp':'—')+'</b></div>';
 h+='<div><span>GC 含量</span><b>'+(gc!=null?fmtPct(gc):'—')+'</b></div>';
 h+='<div><span>内部终止（不含末端终止）</span><b>'+(internalStops.length?internalStops.length+' 处':'否')+'</b></div>';
 h+='<div><span>ATG 起始 / 终止结尾</span><b>'+(ins.startsAtAtg?'是':'否')+' / '+(ins.endsWithStop?'是':'否')+'</b></div>';
 h+='<div><span>3 的倍数</span><b>'+(ins.multipleOf3?'是':'否')+'</b></div></div>';
 if(internalStops.length)h+='<div class="lookMeta">内部终止位点：'+internalStops.map(x=>esc(x.codon+'@'+(x.pos1!=null?num(x.pos1):'?'))).join('、')+'</div>';
 if(ins.notes)h+='<div class="note">'+esc(ins.notes)+'</div>';
 const enzymesArr=Array.isArray(data.enzymes)?data.enzymes:Object.entries(data.enzymes||{}).map(([name,site])=>({name,site:typeof site==='string'?site:(site?.site||''),vectorCuts:site?.vectorCuts,insertCuts:site?.insertCuts,uniqueInVector:site?.uniqueInVector,cutsInsert:site?.cutsInsert}));
 if(enzymesArr.length){
  h+='<h3 style="margin-top:12px">酶切位点</h3><div class="tableWrap"><table class="dataTable"><thead><tr><th>酶</th><th>位点</th><th>载体切点</th><th>插入切点</th><th>载体唯一</th><th>切插入</th></tr></thead><tbody>';
  h+=enzymesArr.map(e=>'<tr><td>'+esc(e.name)+'</td><td><code>'+esc(e.site||'')+'</code></td><td>'+num(e.vectorCuts||0)+'</td><td>'+num(e.insertCuts||0)+'</td><td>'+(e.uniqueInVector?'✓':'—')+'</td><td>'+(e.cutsInsert?'是':'否')+'</td></tr>').join('');
  h+='</tbody></table></div>';
 }
 const candidates=Array.isArray(data.candidates)?data.candidates:[];
 if(candidates.length){
  h+='<h3 style="margin-top:12px">候选酶</h3><div class="tableWrap"><table class="dataTable"><thead><tr><th>酶</th><th>位点</th><th>载体位置</th><th>切插入</th></tr></thead><tbody>';
  h+=candidates.map(c=>'<tr><td>'+esc(c.name)+'</td><td><code>'+esc(c.site||'')+'</code></td><td>'+(c.vectorPos!=null?num(c.vectorPos):'—')+'</td><td>'+num(c.insertCuts||0)+'</td></tr>').join('');
  h+='</tbody></table></div>';
 }
 const pairs=Array.isArray(data.pairs)?data.pairs:[];
 if(pairs.length){
  h+='<h3 style="margin-top:12px">酶配对建议</h3><div class="tableWrap"><table class="dataTable"><thead><tr><th>正向酶</th><th>位点</th><th>载体位置</th><th>反向酶</th><th>位点</th><th>载体位置</th><th>间距</th><th>理由</th></tr></thead><tbody>';
  h+=pairs.map(p=>'<tr><td>'+esc(p.fwd||'—')+'</td><td><code>'+esc(p.fwdSite||'')+'</code></td><td>'+(p.fwdPos!=null?num(p.fwdPos):'—')+'</td><td>'+esc(p.rev||'—')+'</td><td><code>'+esc(p.revSite||'')+'</code></td><td>'+(p.revPos!=null?num(p.revPos):'—')+'</td><td>'+(p.gapBp!=null?num(p.gapBp)+' bp':'—')+'</td><td class="noteCell">'+esc(p.reason||'')+'</td></tr>').join('');
  h+='</tbody></table></div>';
 }
 const tails=data.tails;
 if(tails&&typeof tails==='object'){
  h+='<h3 style="margin-top:12px">带尾引物（接头）</h3><div class="lookMeta">保护碱基：'+esc(tails.protect||'—')+'　正向酶：'+esc(tails.fwdEnzyme||'—')+' '+esc(tails.fwdSite||'')+'　反向酶：'+esc(tails.revEnzyme||'—')+' '+esc(tails.revSite||'')+'</div>';
  h+='<div class="primerSeq"><div><code>'+esc(tails.tailF||'')+'</code><small>F 尾巴</small></div><div><code>'+esc(tails.tailR||'')+'</code><small>R 尾巴</small></div></div>';
  if(tails.fullF||tails.fullR)h+='<div class="primerSeq"><div><code>'+esc(tails.fullF||'')+'</code><small>F 全长</small></div><div><code>'+esc(tails.fullR||'')+'</code><small>R 全长</small></div></div>';
  if(tails.notes)h+='<div class="note">'+(Array.isArray(tails.notes)?tails.notes.map(esc).join('<br>'):esc(tails.notes))+'</div>';
 }
 const notes=Array.isArray(data.notes)?data.notes:(data.notes?[data.notes]:[]);
 if(notes.length)h+='<div class="note">'+notes.map(esc).join('<br>')+'</div>';
 else h+='<div class="note">保护碱基、阅读框与全长序列请回 primer3 重查二聚体 / 发夹；全长引物需再次核对末端稳定性。</div>';
 $('primerVectorResult').innerHTML=h;
}
/* ---------- 引物校验 ---------- */
function runPrimerCheck(){
 const f=$('primerCheckF').value.trim(),r=$('primerCheckR').value.trim();
 if(!f||!r){toast('请填写 F 和 R 引物序列。');return}
 send('primerCheck',{seqF:f,seqR:r,templateSeq:cleanSeq($('primerCheckTmpl').value),
  saltMonovalent:numOrInput($('primerCheckSaltMon').value),saltDivalent:numOrInput($('primerCheckSaltDivalent').value),
  dntpConc:numOrInput($('primerCheckDntp').value),dnaConc:numOrInput($('primerCheckDna').value),reqId:++primerCheckReq});
}
function scalarMetrics(o){
 if(!o)return '<p class="note">无指标。</p>';
 const skip=new Set(['seq','sequence','name']);
 const label={length:'长度 (nt)',tm:'Tm (℃)',gc:'GC (%)',hairpinTh:'发夹 TH (℃)',selfAnyTh:'自互补 any TH (℃)',selfEndTh:'自互补 end TH (℃)',endStability:'3′ 端稳定性 (kcal/mol)',dg:'ΔG (kcal/mol)'};
 const rows=Object.entries(o).filter(([k,v])=>!skip.has(k)&&(typeof v==='number'||typeof v==='string'||typeof v==='boolean'));
 if(!rows.length)return '<p class="note">无指标。</p>';
 return '<div class="thermoWrap">'+rows.map(([k,v])=>'<span class="thermo"><b>'+esc(label[k]||k)+'</b>'+(typeof v==='number'?fmt3(v):esc(v))+'</span>').join('')+'</div>';
}
function renderPrimerCheck(data){
 if(data.reqId!==primerCheckReq)return;
 if(!data.ok){$('primerCheckResult').innerHTML='<div class="casWarnings">'+esc(data.error||'校验失败')+'</div>';return}
 let h='<div class="casActions">说明：dG 单位为 kcal/mol（数值越负越稳定）；3′ 端稳定性优先判读；若引物带 5′ 尾巴，请使用全长序列校验。</div>';
 h+='<div class="geneMetrics"><div><p>F 引物</p><strong style="font-size:13px">'+esc(data.primers?.F?.seq||$('primerCheckF').value.trim())+'</strong></div><div><p>R 引物</p><strong style="font-size:13px">'+esc(data.primers?.R?.seq||$('primerCheckR').value.trim())+'</strong></div></div>';
 const tmpl=data.template;
 if(tmpl&&tmpl.length){
  h+='<div class="lookMeta">模板：'+num(tmpl.length)+' bp';
  if(tmpl.fStart!=null)h+='　F '+num(tmpl.fStart)+'–'+num(tmpl.fEnd);
  if(tmpl.rStart!=null)h+='　R '+num(tmpl.rStart)+'–'+num(tmpl.rEnd);
  if(tmpl.productSize!=null)h+='　产物 '+num(tmpl.productSize)+' bp';
  h+='</div>';
 }else{
  h+='<div class="note">未提供模板：只校验引物自身结构 / 二聚体，未核对模板匹配与产物位置。</div>';
 }
 h+='<div class="lookMeta">F：</div>'+scalarMetrics(data.primers?.F);
 h+='<div class="lookMeta">R：</div>'+scalarMetrics(data.primers?.R);
 if((data.warnings||[]).length)h+='<div class="casWarnings">'+data.warnings.map(esc).join('<br>')+'</div>';
 if((data.notes||[]).length)h+='<div class="note">'+data.notes.map(esc).join('<br>')+'</div>';
 $('primerCheckResult').innerHTML=h;
}
/* ---------- 热图 ---------- */
function openHeat(genes,dataset){
 switchHeatMode('deg');
 if(Array.isArray(genes)&&genes.length)$('heatGenes').value=genes.join('\n');
 if(dataset)$('heatDataset').value=dataset;
 if(!loadedDatasets.length)send('datasets',{reqId:++datasetReq});
 $('heatDialog').showModal();drawHeat();
}
function switchHeatMode(mode){
 $('heatModeDeg').setAttribute('aria-pressed',String(mode==='deg'));
 $('heatModeCustom').setAttribute('aria-pressed',String(mode==='custom'));
 $('heatDegPanel').hidden=mode!=='deg';
 $('heatCustomPanel').hidden=mode!=='custom';
}
function fillDatasets(data){
 if(data.reqId!==datasetReq)return;
 loadedDatasets=data.datasets||[];
 const sel=$('heatDataset');
 sel.replaceChildren(new Option('全部数据集',''),...loadedDatasets.map(d=>new Option(d.dataset+' · '+esc(d.title||''),d.dataset)));
}
function loadHeat(){
 const mode=$('heatModeDeg').getAttribute('aria-pressed')==='true'?'deg':'custom';
 if(mode==='custom'){
  try{const m=parseCustomMatrix($('heatCustomMatrix').value);
   const notes=['自定义矩阵（本地解析）'];
   if(m.stats.paddedRows)notes.push('有 '+m.stats.paddedRows+' 行因尾部缺列在末尾补齐 '+m.stats.paddedCells+' 个缺失值（null），已有列未左移。');
   if(m.stats.missingCells)notes.push('缺失（NA）单元格 '+m.stats.missingCells+' 个。');
   heatState={source:'custom',rowLabels:m.rowLabels,colLabels:m.colLabels,matrix:m.matrix,missing:[],notes,truncated:false};drawHeat()}
  catch(e){$('heatStatus').textContent=e.message}
  return;
 }
 const genes=splitList($('heatGenes').value);
 if(!genes.length){toast('请先输入基因');return}
 send('heatmap',{genes,dataset:$('heatDataset').value||undefined,reqId:++heatReq});
}
function handleHeatmap(data){
 if(data.reqId!==heatReq)return;
 if(!data.ok){$('heatStatus').textContent=data.error||'热图加载失败';return}
 heatState={source:'deg',rowLabels:data.rowLabels||[],colLabels:data.colLabels||[],matrix:(data.rows||[]).map(r=>r.values||[]),
  missing:data.missing||[],notes:data.notes||[],truncated:!!data.truncated};
 drawHeat();
}
// 按分隔符切分并保留空字段；delim: '\t' | ',' | 'space'
function splitPreserved(line,delim){
 if(delim==='\t')return line.split('\t');
 if(delim==='space')return line.trim().split(/\s+/);
 // 逗号模式：基础双引号包裹字段处理（引号内逗号不切分，连续 "" 为转义引号）
 const out=[];let cur='',q=false;
 for(let i=0;i<line.length;i++){const ch=line[i];
  if(ch==='"'){if(q&&line[i+1]==='"'){cur+='"';i++}else q=!q;continue}
  if((ch===','||ch==='，')&&!q){out.push(cur);cur='';continue}
  cur+=ch;
 }
 out.push(cur);return out;
}
function detectDelim(line){
 if(line.includes('\t'))return '\t';
 if(line.includes(',')||line.includes('，'))return ',';
 return 'space';
}
function parseCellValue(x){
 const s=String(x??'').trim().replace(/^"|"$/g,'');
 if(s===''||/^(NA|N\/A|NaN|null|None|-|--)$/i.test(s))return null;
 const n=Number(s);
 return Number.isFinite(n)?n:null;
}
function parseCustomMatrix(text){
 const lines=String(text||'').split(/\r?\n/).filter(l=>l.trim().length>0);
 if(lines.length<2)throw Error('自定义矩阵至少需要表头行和一行数据。');
 const headDelim=detectDelim(lines[0]);
 const headCells=splitPreserved(lines[0],headDelim);
 const colLabels=headCells.slice(1).map(x=>String(x??'').trim());
 const ncol=colLabels.length;
 if(!ncol)throw Error('表头至少需要列名（第一列为行名标题）。');
 const rowLabels=[],matrix=[];
 let missingCells=0,paddedRows=0,paddedCells=0;
 for(let i=0;i<lines.length-1;i++){
  const lineNo=i+2,line=lines[i+1];
  const cells=splitPreserved(line,headDelim);
  const label=String(cells[0]??'').trim();
  let vals=cells.slice(1);
  if(label===''&&vals.every(v=>parseCellValue(v)==null))continue; // 跳过全空行
  if(vals.length>ncol)throw Error('第 '+lineNo+' 行单元格数（'+vals.length+'）超出表头列数（'+ncol+'），请检查分隔符是否与表头一致。');
  if(vals.length<ncol){const pad=ncol-vals.length;paddedRows++;paddedCells+=pad;vals=vals.concat(new Array(pad).fill(''));}
  const row=vals.map(v=>{const n=parseCellValue(v);if(n==null)missingCells++;return n});
  if(row.length!==ncol)throw Error('第 '+(i+1)+' 行列数不一致。');
  rowLabels.push(label);matrix.push(row);
 }
 if(!rowLabels.length)throw Error('未解析到数据行。');
 return {rowLabels,colLabels,matrix,stats:{missingCells,paddedRows,paddedCells}};
}
function mean(a){const v=a.filter(Number.isFinite);if(!v.length)return null;return v.reduce((s,x)=>s+x,0)/v.length}
function std(a){const v=a.filter(Number.isFinite);if(v.length<2)return 0;const m=v.reduce((s,x)=>s+x,0)/v.length;return Math.sqrt(v.reduce((s,x)=>s+(x-m)*(x-m),0)/(v.length-1))}
function transpose(m){const C=m[0]?.length||0;return Array.from({length:C},(_,c)=>m.map(r=>r[c]))}
// 缺失值距离：只对双方均非 null 且有限的维度求平方差，按共同有效维度数归一化；
// 共同有效维度为 0 时返回大的惩罚距离 1e9，避免缺失多的向量距离被人为算小。
function distArr(a,b){
 let s=0,k=0;
 const dim=a.length;
 for(let i=0;i<dim;i++){const x=a[i],y=b[i];
  if(x==null||y==null||!Number.isFinite(x)||!Number.isFinite(y))continue;
  const d=x-y;s+=d*d;k++;
 }
 if(k===0)return 1e9;
 return Math.sqrt((s/k)*dim);
}
// 按簇成员原始向量在各维度忽略 null 求平均，作为质心。
function centroidOf(members,vectors){
 const dim=vectors[0]?.length||0;
 const c=new Array(dim).fill(null);
 for(let d=0;d<dim;d++){
  let s=0,k=0;
  for(const mi of members){const v=vectors[mi][d];if(v!=null&&Number.isFinite(v)){s+=v;k++}}
  if(k>0)c[d]=s/k;
 }
 return c;
}
function clusterOrder(vectors){
 const n=vectors.length;
 if(n<=1)return vectors.map((_,i)=>i);
 let clusters=vectors.map((v,i)=>({members:[i],centroid:v.map(x=>x==null||!Number.isFinite(x)?null:x)}));
 while(clusters.length>1){
  let bi=0,bj=1,best=Infinity;
  for(let i=0;i<clusters.length;i++)for(let j=i+1;j<clusters.length;j++){
   const d=distArr(clusters[i].centroid,clusters[j].centroid);
   if(d<best){best=d;bi=i;bj=j}
  }
  const A=clusters[bi],B=clusters[bj];
  const members=[...A.members,...B.members];
  clusters=clusters.filter((_,k)=>k!==bi&&k!==bj).concat({members,centroid:centroidOf(members,vectors)});
 }
 return clusters[0].members;
}
function normalizeMatrix(matrix,mode){
 const R=matrix.length,C=(matrix[0]?.length||0);
 const zRow=row=>{const vals=row.filter(v=>v!=null&&Number.isFinite(v));const m=vals.length?vals.reduce((s,x)=>s+x,0)/vals.length:0;const sd=std(vals);
  return row.map(v=>v==null||!Number.isFinite(v)?null:(!Number.isFinite(sd)||sd<1e-9?0:(v-m)/sd))};
 if(mode==='raw')return matrix.map(r=>r.slice());
 if(mode==='rowZ')return matrix.map(zRow);
 if(mode==='colZ'){const out=matrix.map(r=>r.slice());for(let c=0;c<C;c++){const vals=matrix.map(r=>r[c]).filter(v=>v!=null&&Number.isFinite(v));const m=vals.length?vals.reduce((s,x)=>s+x,0)/vals.length:0;const sd=std(vals);for(let r=0;r<R;r++){const v=matrix[r][c];out[r][c]=(v==null||!Number.isFinite(v))?null:(!Number.isFinite(sd)||sd<1e-9?0:(v-m)/sd)}}return out}
 return matrix.map(r=>r.slice());
}
function mixColor(c1,c2,t){
 const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
 const A=p(c1),B=p(c2);
 const r=Math.round(A[0]+(B[0]-A[0])*t),g=Math.round(A[1]+(B[1]-A[1])*t),b=Math.round(A[2]+(B[2]-A[2])*t);
 return 'rgb('+r+','+g+','+b+')';
}
function colorFor(v,scale,palette){
 if(v==null||!Number.isFinite(v))return '#d9d9d9';
 // 发散色板按对称范围映射到 [-1,1]，v=0 精确落在中点（白/黑）
 const range=Math.max(-(scale.min||0),scale.max||0,1e-9);
 const x=Math.max(-1,Math.min(1,v/range));
 if(palette==='gbr')return x<=0?mixColor('#0f7a3d','#111111',x+1):mixColor('#111111','#c5392f',x);
 if(palette==='wor'){const t=scale.max>scale.min?Math.max(0,Math.min(1,(v-scale.min)/(scale.max-scale.min))):1;return mixColor('#ffffff','#d6541f',t)}
 return x<=0?mixColor('#2b6cb0','#ffffff',x+1):mixColor('#ffffff','#c5392f',x);
}
function fmtHeatNum(v){return Number.isFinite(v)?(Math.abs(v)>=10?v.toFixed(1):v.toFixed(2)):'—'}
const heatUnits={raw:'原始值',rowZ:'行 Z-score',colZ:'列 Z-score'};
// 在画布右侧绘制数值色标（含缺失图例），导出 PNG 时一并包含。
function drawColorbar(ctx,x,y,w,h,scale,palette,unit){
 const grad=ctx.createLinearGradient(0,y+h,0,y);
 if(palette==='wor'){grad.addColorStop(0,'#ffffff');grad.addColorStop(1,'#d6541f')}
 else if(palette==='gbr'){grad.addColorStop(0,'#0f7a3d');grad.addColorStop(0.5,'#111111');grad.addColorStop(1,'#c5392f')}
 else{grad.addColorStop(0,'#2b6cb0');grad.addColorStop(0.5,'#ffffff');grad.addColorStop(1,'#c5392f')}
 ctx.fillStyle=grad;ctx.fillRect(x,y,w,h);
 ctx.strokeStyle='#c9d4cf';ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);
 ctx.font='10px var(--mono)';ctx.textAlign='left';ctx.textBaseline='middle';
 ctx.fillStyle='#33463f';ctx.fillText(unit,x,y-12);
 const ticks=palette==='wor'?[scale.max,(scale.min+scale.max)/2,scale.min]:[scale.max,0,scale.min];
 const ys=[y,y+h/2,y+h];
 ticks.forEach((t,i)=>{ctx.fillStyle='#33463f';ctx.beginPath();ctx.moveTo(x+w,ys[i]);ctx.lineTo(x+w+3,ys[i]);ctx.stroke();ctx.fillText(fmtHeatNum(t),x+w+6,ys[i])});
 const ly=y+h+18;
 ctx.fillStyle='#d9d9d9';ctx.fillRect(x,ly,14,14);ctx.strokeRect(x,ly,14,14);
 ctx.fillStyle='#33463f';ctx.fillText('缺失 (NA)',x+w+6,ly+7);
}
function drawHeat(){
 const cv=$('heatCanvas'),ctx=cv.getContext('2d');
 const rows=heatState.rowLabels,cols=heatState.colLabels;
 ctx.clearRect(0,0,cv.width,cv.height);
 if(!rows.length||!cols.length){$('heatStatus').textContent='暂无矩阵数据。';return}
 const mode=$('heatNorm').value;
 const norm=normalizeMatrix(heatState.matrix,mode);
 heatState.displayMatrix=norm;heatState.displayMode=mode;
 let rowOrder=rows.map((_,i)=>i),colOrder=cols.map((_,i)=>i);
 if($('heatClusterRow').checked)rowOrder=clusterOrder(norm);
 if($('heatClusterCol').checked)colOrder=clusterOrder(transpose(norm));
 heatState.rowOrder=rowOrder;heatState.colOrder=colOrder;
 // 循环收集有效数值求范围，避免大数组 Math.min(...all) 栈溢出；同时统计缺失单元格
 let min=Infinity,max=-Infinity,missing=0;
 for(const r of norm)for(const v of r){if(v==null||!Number.isFinite(v)){missing++;continue}if(v<min)min=v;if(v>max)max=v}
 if(!Number.isFinite(min)){min=0;max=1}
 const palette=$('heatPalette').value;
 let scale;
 if(palette==='wor'){scale={min,max};if(Math.abs(scale.max-scale.min)<1e-9)scale.max=scale.min+1}
 else{const maxAbs=Math.max(Math.abs(min),Math.abs(max),1e-9);scale={min:-maxAbs,max:maxAbs}}
 // 按文本实测宽度动态计算左侧行标签区宽度（上限 360px），不硬截断
 ctx.font='11px Consolas, monospace';
 let rowLabelW=0;
 for(const r of rows)rowLabelW=Math.max(rowLabelW,ctx.measureText(String(r)).width);
 const labelW=Math.max(70,Math.min(360,rowLabelW+10));
 // 旋转列标签按投影高度计算顶部区高度，完整列标签不被裁掉
 let colLabelH=0;
 for(const c of cols){const w=ctx.measureText(String(c)).width;colLabelH=Math.max(colLabelH,w*Math.SQRT1_2+32)}
 const labelH=Math.max(48,colLabelH+12);
 const wrap=$('heatCanvasWrap'),W=wrap.clientWidth||720;
 const availW=Math.max(120,W-labelW-150); // 右侧留给色标与刻度文字
 const availH=360;
 const cw=Math.max(11,Math.min(48,availW/cols.length)),ch=Math.max(11,Math.min(30,availH/rows.length));
 const cellsW=cw*cols.length,cellsH=ch*rows.length;
 const barX=labelW+cellsW+18,barW=18,barTop=labelH,barH=Math.min(160,Math.max(40,cellsH));
 const canvasW=barX+barW+78,canvasH=Math.max(labelH+cellsH+16,barTop+barH+38);
 const dpr=window.devicePixelRatio||1;
 cv.width=canvasW*dpr;cv.height=canvasH*dpr;cv.style.width=canvasW+'px';cv.style.height=canvasH+'px';
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.font='11px Consolas, monospace';
 // cells
 rowOrder.forEach((ri,ro)=>{
  colOrder.forEach((ci,co)=>{
   const v=norm[ri]?.[ci];
   ctx.fillStyle=colorFor(v,scale,palette);
   ctx.fillRect(labelW+co*cw,labelH+ro*ch,cw-1,ch-1);
   if($('heatShowValues').checked&&cw>=20&&ch>=15){ctx.fillStyle='#222';ctx.fillText(v==null||!Number.isFinite(v)?'':v.toFixed(1),labelW+co*cw+4,labelH+ro*ch+ch/2+4)}
  });
 });
 // row labels（完整绘制，不截断）
 ctx.fillStyle='#33463f';ctx.textAlign='left';ctx.textBaseline='middle';
 rowOrder.forEach((ri,ro)=>{ctx.fillText(String(rows[ri]),4,labelH+ro*ch+ch/2)});
 // col labels rotated（完整绘制，不截断）
 ctx.save();
 colOrder.forEach((ci,co)=>{
  ctx.save();ctx.fillStyle='#33463f';ctx.translate(labelW+co*cw+cw/2,labelH-8);ctx.rotate(-Math.PI/4);ctx.textAlign='left';ctx.textBaseline='bottom';ctx.fillText(String(cols[ci]),0,0);ctx.restore();
 });
 ctx.restore();
 drawColorbar(ctx,barX,barTop,barW,barH,scale,palette,heatUnits[mode]);
 $('heatStatus').textContent=rows.length+' 行 × '+cols.length+' 列 · '+heatUnits[mode]+' 色标范围：'+fmtHeatNum(scale.min)+' ~ '+fmtHeatNum(scale.max)+(palette==='wor'?'（顺序色板）':'（0 居中；灰色=缺失 NA）')+(missing?' · 缺失 '+missing+' 单元格':'')+(heatState.missing.length?' · 未匹配基因 '+heatState.missing.length:'')+(heatState.truncated?' · 列已截断':'');
 $('heatNotes').innerHTML=(heatState.notes||[]).map(n=>'<p class="note">'+esc(n)+'</p>').join('');
}
function heatMatrixTSV(){
 const cols=heatState.colLabels,rows=heatState.rowLabels;
 const ro=heatState.rowOrder||rows.map((_,i)=>i),co=heatState.colOrder||cols.map((_,i)=>i);
 const matrix=heatState.displayMatrix;
 const head=['Gene ('+heatUnits[heatState.displayMode]+')'].concat(co.map(i=>cols[i]));
 const lines=[head.join('\t')];
 ro.forEach(ri=>{lines.push([rows[ri]].concat(co.map(ci=>Number.isFinite(matrix[ri]?.[ci])?matrix[ri][ci]:'')).join('\t'))});
 return lines.join('\r\n');
}
function heatExportPNG(){if(!heatState.displayMatrix||!heatState.rowLabels.length||!heatState.colLabels.length){toast('暂无热图可导出');return}send('saveImage',{dataUrl:$('heatCanvas').toDataURL('image/png'),file:'heatmap_'+heatState.displayMode+'_'+Date.now()+'.png'})}
/* ---------- 基因详情扩展 ---------- */
function renderGeneExtra(g){
 let h='';
 const ann=g.annotation||{},ptr=g.ptrGene||{};
 if(ann.symbol||ann.protein||ann.family||(ann.pfam||[]).length||(ann.interpro||[]).length||ann.goBp||ann.goMf||ann.goCc||ptr.locus){
  h+='<div class="geneMain"><h3>功能注释</h3><div class="annoWrap">'+annoChips(ann)+'</div>';
  if(ptr.locus||ptr.biotype||g.chr){h+='<div class="lookMeta">位点：'+esc(ptr.locus||g.locus||'—')+'　生物类型：'+esc(ptr.biotype||g.biotype||'—')+'　坐标：'+esc(g.chr?g.chr+(g.lo!=null?':'+num(g.lo)+'–'+num(g.hi):''):'—')+'</div>'}
  if(Array.isArray(g.aliases)&&g.aliases.length)h+='<details><summary>别名（'+g.aliases.length+'）</summary><p>'+g.aliases.map(esc).join('、')+'</p></details>';
  h+='</div>';
 }
 if(g.degSummary&&(g.degSummary.total>0||(g.degSummary.datasets||[]).length)){
  h+='<div class="geneMain"><h3>DEG 概览（共 '+num(g.degSummary.total)+' 条）</h3><table class="dataTable"><thead><tr><th>数据集</th><th>总数</th><th>上调</th><th>下调</th></tr></thead><tbody>'+degSummaryRows(g.degSummary)+'</tbody></table>';
  h+='<div class="casBtnRow"><button class="secondary" id="geneHeat" type="button">打开 DEG 热图</button><button class="secondary" id="geneHomolog" type="button">同源分析</button><button class="secondary" id="genePrimer" type="button">引物设计</button></div></div>';
 }
 return h;
}
/* ---------- events ---------- */
$('dna').onclick=()=>{if(protein)mode(false)};$('protein').onclick=()=>{if(!protein)mode(true)};
$('db').onchange=()=>selectDB($('db').value);
$('groupRouteCds').onclick=()=>{if(busy||nucTarget==='cds')return;nucTarget='cds';refreshGroupRoute();mode(protein)};
$('groupRouteGenome').onclick=()=>{if(busy||nucTarget==='genome')return;nucTarget='genome';refreshGroupRoute();mode(protein)};
$('clear').onclick=()=>{fromPotriInput='';fromIncompleteInput='';fill('');$('query').focus()};
$('demo').onclick=()=>{fromPotriInput='';fromIncompleteInput='';fill(examples[+protein])};
$('file').onclick=()=>send('file');
$('help').onclick=()=>{if(!document.querySelector('dialog[open]'))openGuide(false)};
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

/* ---------- v1.4 按钮绑定 ---------- */
$('btnLook').onclick=openGeneLook;
$('btnHomolog').onclick=()=>openHomolog('');
$('btnPrimer').onclick=()=>openPrimer();
$('btnHeat').onclick=()=>openHeat();
$('btnGuideAbout').onclick=()=>{if(!$('aboutDialog').open)$('aboutDialog').showModal()};
$('guideAck').onclick=()=>{introAckReq++;send('introAck',{reqId:introAckReq})};
$('aboutCopyUrl').onclick=()=>send('copy',{text:'https://gmis.swust.edu.cn/TutorIntroduction/TutorInfo.aspx?zjbh=1020190025'});
$('lookRun').onclick=runLookupMany;
$('lookAllHeat').onclick=()=>{if(!lastLookupFound.length){toast('暂无可绘制的已找到基因');return}openHeat(lastLookupFound);$('geneLookDialog').close()};
$('homologRun').onclick=()=>runHomolog({source:'top'});
$('homologStop').onclick=()=>{send('cancel');setHomologBusyUi(false)};
document.querySelectorAll('.homologTopDb').forEach(c=>c.addEventListener('change',()=>{
 document.querySelectorAll('.homologTopDb,.homologResDb').forEach(x=>{if(x.value===c.value)x.checked=c.checked});
}));
document.querySelectorAll('#primerTabs button').forEach(b=>b.onclick=()=>switchPrimerTab(b.dataset.primerTab));
$('primerTmplSource').onchange=()=>{$('primerTmplRow').hidden=$('primerTmplSource').value==='custom'};
$('primerLoadTmpl').onclick=()=>{
 const src=$('primerTmplSource').value,id=$('primerTmplId').value.trim();
 if(src!=='custom'&&!id){toast('请输入模板 ID');return}
 send('template',{source:src,id,reqId:++templateReq});
};
$('primerPreset').onchange=applyPreset;
['primerGeneName','primerPurpose','primerRepeat','primerAlt'].forEach(id=>$(id).oninput=updateNamePreview);
$('primerRun').onclick=runPrimerDesign;
$('primerStop').onclick=()=>{send('cancel');primerLong=false;$('primerStop').hidden=true};
$('primerVectorRun').onclick=runVectorScheme;
$('primerUseTmpl').onclick=()=>{if(lastPrimerTemplate?.seq)$('primerInsert').value=lastPrimerTemplate.seq;else toast('请先在引物设计页载入模板')};
$('primerCheckRun').onclick=runPrimerCheck;
$('heatModeDeg').onclick=()=>switchHeatMode('deg');
$('heatModeCustom').onclick=()=>switchHeatMode('custom');
$('heatLoad').onclick=loadHeat;
$('heatTop50').onclick=()=>{const ds=$('heatDataset').value;if(!ds){toast('请先选择数据集');return}send('topHeatmapGenes',{dataset:ds,limit:50,reqId:++topReq})};
$('heatSampleBtn').onclick=()=>{$('heatCustomMatrix').value='Gene\tC1\tC2\tC3\nGeneA\t1.2\t\t0.8\nGeneB\t-1.1\t0.4\t-0.7\nGeneC\t0.3\t0.9\t-1.2'};
$('heatPng').onclick=heatExportPNG;
$('heatTsv').onclick=()=>{if(!heatState.displayMatrix||!heatState.rowLabels.length||!heatState.colLabels.length){toast('暂无矩阵');return}save(heatMatrixTSV(),'heatmap_matrix_'+heatState.displayMode+'.tsv')};
$('heatCopy').onclick=()=>send('copy',{text:heatMatrixTSV()});
['heatNorm','heatPalette','heatClusterRow','heatClusterCol','heatShowValues'].forEach(id=>$(id).onchange=drawHeat);
$('primerDialog').oncancel=()=>{if(primerLong||specLong){send('cancel');primerLong=false;specLong=false}};
$('homologDialog').oncancel=()=>{if(homologLong){send('cancel');setHomologBusyUi(false)}};
$('query').addEventListener('input',scheduleSuggest);
$('query').addEventListener('blur',()=>setTimeout(hideSuggest,150));
$('query').addEventListener('keydown',e=>{if(e.key==='Escape')hideSuggest()});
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
    db=dbs.find(d=>d.key==='grp_ptr')||dbs[0];nucTarget='cds';
    initialized=true;refreshDBs();mode(false);$('run').disabled=false;
    if(data.introSeen!==true&&!document.querySelector('dialog[open]'))openGuide(true);
    break;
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
    else{view('home');intro();renderLookupFail(data)}
    break;
  case 'domains':renderDomains(data);break;
  case 'cas9check':
    if(data.reqId!==cas9CheckReq)return;
    if(data.ptr&&$('cas9Dialog').open&&cas9Source==='custom'&&cleanSeq($('cas9Seq').value)===cas9CheckedSeq){
      lockCas9Ptr(data.transcript+' · '+data.gene);
    }
    break;
  case 'cas9':handleCas9(data);break;
  case 'suggest':renderSuggestions(data);break;
  case 'lookupMany':
    if(data.reqId!==lookupManyReq)return;
    if(!data.ok&&data.error){$('lookStatus').hidden=false;$('lookStatus').textContent=data.error;break}
    renderLookupMany(data);break;
  case 'introAck':
    if(data.reqId!==introAckReq)break;
    if(!data.ok){toast(data.error||'写入首次使用标记失败');break}
    $('guideAckBar').hidden=true;if($('guide').open)$('guide').close();break;
  case 'template':handleTemplate(data);break;
  case 'vectors':renderVectors(data);break;
  case 'vectorScheme':renderVectorScheme(data);break;
  case 'primerDesign':renderPrimerDesign(data);break;
  case 'primerDesignError':primerErr(data.message||'引物设计失败');break;
  case 'primerSpecificity':renderSpecificity(data);break;
  case 'primerSpecificityError':specLong=false;toast(data.message||'特异性筛查失败');break;
  case 'homolog':renderHomolog(data);break;
  case 'homologError':setHomologBusyUi(false);homologErr(data.message||'同源分析失败');break;
  case 'primerCheck':renderPrimerCheck(data);break;
  case 'heatmap':handleHeatmap(data);break;
  case 'datasets':fillDatasets(data);break;
  case 'topHeatmapGenes':
    if(data.reqId!==topReq)return;
    if(!data.ok){toast(data.error||'未取到 Top 基因');break}
    const top=(data.genes||[]).map(g=>g.label||g.base);
    if(top.length){$('heatGenes').value=top.join('\n');toast('已回填 '+top.length+' 个不同基因（按所有比较组中的最大 |log2FC| 排序）')}
    else toast('该数据集无可排名的基因');
    break;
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
