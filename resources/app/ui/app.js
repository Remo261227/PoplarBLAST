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
  info:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v6M12 7h.01'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const dbs=[
 {key:'pt741',name:'毛白杨 741 · 基因组',title:'三倍体毛白杨 741',kind:'参考基因组',acc:'GWHBJCQ00000000',metrics:[['组装长度','1.507','Gb'],['染色体','57','条'],['注释基因','91,397','个']],caption:'19 个同源组，每组 3 条染色体。比对还包含 16,287 条未锚定序列。'},
 {key:'gm15',name:'毛白杨 GM15 · PTv2 基因组',title:'毛白杨 GM15 · PTv2',kind:'参考基因组',acc:'GCA_018804465.1',metrics:[['组装长度','739.8','Mb'],['染色体','38','条'],['注释基因','60,139','个']],caption:'19 个同源组，每组 2 条染色体。比对还包含 2,367 条未锚定序列。'},
 {key:'ptr',name:'毛果杨 v4.1 · 基因组',title:'毛果杨 v4.1 · Nisqually-1',kind:'参考基因组',acc:'GCA_000002775.4',metrics:[['组装长度','392.2','Mb'],['染色体','19','条'],['注释基因','34,699','个']],caption:'19 条染色体，另含 27 条未锚定 scaffold。'},
 {key:'cds',name:'毛白杨 741 · CDS',title:'毛白杨 741 · CDS',kind:'编码序列库',acc:'GWHBJCQ00000000',metrics:[['总长度','139.3','Mb'],['编码序列','101,227','条'],['最长序列','26,949','bp']]},
 {key:'pep',name:'毛白杨 741 · 蛋白质',title:'毛白杨 741 · 蛋白质',kind:'蛋白质库',acc:'GWHBJCQ00000000',prot:true,metrics:[['总长度','46.3','M aa'],['蛋白序列','101,227','条'],['最长序列','8,982','aa']]}
];
const examples=[
  '>741_cds_fragment GWHTBJCQ000002 406-645\nTCTTGCTATTTGTCTTTGAATCAGATCACCCCATTCATAAGATTCAGCCATCTAACTGCCAATCAGGCTATCTTGGAAGCCATACAAGTAGGGCAGCAAGCCATTCACATCATAGATTTTGATATTATGCATGGGGTGCAATGGCCTCCATTGATGCAAGCTTTGGCCGACCGATCTAACAACACTCTTCATCCTCCTCCTATGCTTCGGATCACAGGGACTGGTCATGATTTGAGCATC',
  '>741_protein_fragment GWHPBJCQ000002 136-215\nSCYLSLNQITPFIRFSHLTANQAILEAIQVGQQAIHIIDFDIMHGVQWPPLMQALADRSNNTLHPPPMLRITGTGHDLSI'
];
let blastVersion='', protein=false, db=dbs[0],busy='',initialized=false,active=null,previous=null,rows=[],filtered=[],page=0,index=0,timer,startTime,toastTime,extracting;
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
function view(name){for(const id of ['home','busy','results']) $(id).hidden=id!==name}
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
 html+='<div class="hint">'+icon('info')+'<div><h3>'+program().toUpperCase()+' · '+(protein?'蛋白质':'核酸')+'查询</h3><p>'+$('method').textContent+'。'+(db.acc?'可先点击「载入示例」，再按「开始比对」查看示例命中。':'请粘贴或导入要查询的序列。')+'</p></div></div></div>';
 el.innerHTML=html;
 if($('showDB'))$('showDB').onclick=()=>send('show',{key});
 el.querySelectorAll('[data-group]').forEach(g=>{
  g.onmouseenter=()=>{$('chromNote').textContent=data.filter(c=>c[0]===+g.dataset.group).map(c=>c[3]+'   '+num(c[2])+' bp').join('　·　')};
  g.onmouseleave=()=>{$('chromNote').textContent=db.caption};
 });
 view('home');
}
function refreshDBs(){
 $('db').replaceChildren(...dbs.map(d=>new Option(d.name,d.key)));
 $('db').value=db.key;
 $('dbstat').textContent=dbs.length+' 个本地库';
}
function mode(p){
 if(busy)return;
 const isSample=examples.includes($('query').value);
 protein=p;
 if(isSample)$('query').value=examples[+p];
 $('dna').setAttribute('aria-pressed',String(!p));
 $('protein').setAttribute('aria-pressed',String(p));
 $('query').placeholder=p?'粘贴氨基酸单字母序列或 FASTA\n可一次查询多条蛋白质序列':'粘贴 DNA、RNA 或 FASTA\n可一次查询多条核酸序列';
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
   if(bad)throw Error('第 '+(i+1)+' 条序列含无效字符「'+[...new Set(bad)].slice(0,8).join(' ')+'」。'+(!protein&&/[EFILPQZOJX*]/.test(r.seq)?'如为氨基酸，请选择「蛋白质」。':'请移除行号、缺口或其他符号。'));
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
 if(!$('results').hidden&&previous){$('revision').hidden=$('query').value===previous.input;}
 message();let recs=[],warning='';
 const text=$('query').value;
 try{recs=parse(text)}catch(e){warning=e.message}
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
function run(){
 if(busy||!initialized||document.querySelector('dialog[open]'))return;
 try{
  const queries=parse($('query').value),opts=options(queries);
  if(!queries.length){$('query').focus();throw Error('请先粘贴序列、导入文件或载入示例。')}
  const minimum=({blastn:11,'blastn-short':7,megablast:28,blastp:3,'blastp-short':2,tblastn:3,blastx:9})[opts.task];
  if(queries.some(r=>r.seq.length<minimum))throw Error('当前模式的查询序列至少需要 '+minimum+(protein?' aa。':' nt。'));
  if(!(opts.evalue>0&&opts.evalue<=1e6)||!Number.isInteger(opts.targets)||opts.targets<1||opts.targets>500||!Number.isInteger(opts.hsps)||opts.hsps<1||opts.hsps>100){
   $('params').open=true;throw Error('请检查参数。E 值须大于 0 且不超过 1e6，目标数为 1–500，片段数为 1–100。');
  }
  message();
  active={queries,db,input:$('query').value,...opts};
  setBusy('results');
  send('search',{key:db.key,...opts,sequences:queries.map(q=>q.seq)});
 }catch(err){message(err.message)}
}
function setBusy(kind){
 if(busy===kind)return;
 busy=kind;clearInterval(timer);
 for(const id of ['dna','protein','db','demo','file','add','test','query','task','ev','targets','hsps','filter','run','clear'])$(id).disabled=!!kind;
 $('clear').disabled=!!kind||!$('query').value;
 $('run').hidden=!!kind;$('stop').hidden=!kind;$('stop').disabled=false;
 for(const id of ['getseq','whole','backHit','nextHit','closeDetail'])$(id).disabled=!!kind;
 if(kind){
  startTime=performance.now();
  if(kind==='sequence'){$('getseq').textContent='提取中…';return}
  $('busyTitle').textContent=kind==='added'?'正在建立本地索引':'正在运行 '+program().toUpperCase();
  const elapsed=()=>$('timer').textContent='已用时 '+((performance.now()-startTime)/1000).toFixed(1)+' 秒';
  elapsed();timer=setInterval(elapsed,200);view('busy');
 }else{
  $('getseq').textContent='提取序列';$('backHit').disabled=index<=0;$('nextHit').disabled=index>=filtered.length-1;
 }
}
function unpack(v){
 const [q,id,pid,len,a,b,c,d,ev,score,qlen,slen,qf,sf,mis,gaps,qs,ss,title,label,spans]=v;
 const get=k=>title.match(new RegExp('(?:^|\\s)'+k+'=(\\S+)'))?.[1]||'';
 const gene=spans?.map(s=>s[0]).join(', ')||get('OriGeneID');
 const acc=spans?.map(s=>s[1]).join(', ')||get('Gene');
 const qi=Number(q.slice(1))-1;
 const chr=label||get('OriSeqID');
 const cov=(Math.abs(+b-+a)+1)*100/+qlen;
 return {qi,id,pid:+pid,len:+len,a:+a,b:+b,c:+c,d:+d,ev,expect:+ev,score:+score,qlen:+qlen,slen:+slen,qf:+qf,sf:+sf,mis:+mis,gaps:+gaps,qs,ss,title:title.trim(),chr,gene,acc,cover:cov,spans,transcript:get('OriID'),name:previous.queries[qi].name};
}
function results(data){
 const elapsed=((performance.now()-startTime)/1000).toFixed(2);
 previous={...active,threads:data.threads};
 $('revision').hidden=true;
 rows=data.rows.map(unpack);
 $('desc').textContent=[previous.db.name,previous.task.toUpperCase(),'E ≤ '+previous.evalue,previous.queries.length+' 条查询',elapsed+' 秒'].join('  ·  ');
 $('warnings').hidden=!data.warning;$('warnings').open=false;
 $('warnings').querySelector('pre').textContent=data.warning||'';
 $('qFilter').replaceChildren(new Option('全部查询','all'),...previous.queries.map((q,i)=>new Option((i+1)+' · '+q.name,String(i))));
 $('qFilter').hidden=previous.queries.length===1;
 $('search').value='';$('sort').value='score';
 $('targetHead').textContent=previous.queries.length>1?'目标 / 基因 / 查询':'目标 / 基因';
 $('coordHead').textContent='命中位置 ('+(previous.db.prot?'aa':'bp')+')';
 view('results');filter();
}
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
  const genomic=!!r.spans;
  const label=(genomic?r.chr:r.id)||r.id;
  const sub=(previous.queries.length>1?'Q'+(r.qi+1)+' · ':'')+(r.gene||((genomic||r.chr)?(genomic?r.id:r.chr):''));
  const strand=previous.db.prot?'':(r.c>r.d?'<span class="strand neg">−</span>':'<span class="strand">+</span>');
  return '<tr data-row="'+(base+j)+'" tabindex="0" title="查看 '+esc(r.id)+' 的比对详情"><td><b>'+esc(label)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</td><td>'+num(r.c)+'–'+num(r.d)+' '+strand+'</td><td>'+pct(r.pid)+'</td><td>'+pct(r.cover)+'<div class="meter"><div style="width:'+Math.min(100,r.cover)+'%"></div></div></td><td>'+esc(r.ev)+'</td><td>'+r.score+'</td><td>'+icon('right')+'</td></tr>';
 }).join('');
 $('tableArea').scrollTop=0;
 $('empty').hidden=!!n;
 const noFilterHits=rows.length&&termActive();
 $('empty').innerHTML=noFilterHits?'<h3>没有符合筛选条件的片段</h3><p>可清除搜索词，或切换到全部查询。</p>':'<h3>未找到符合条件的片段</h3><p>请核对序列类型和参考库，或在比对参数中放宽 E 值上限。</p>';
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
function safeName(s){return s.replace(/[^a-zA-Z0-9_.\-\u4e00-\u9fff]/g,'_').slice(0,80)}
function exportTSV(){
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
 db=dbs.find(d=>d.key===key);refreshDBs();mode(protein);
}
$('dna').onclick=()=>{if(protein)mode(false)};$('protein').onclick=()=>{if(!protein)mode(true)};
$('db').onchange=()=>selectDB($('db').value);
$('clear').onclick=()=>{fill('');$('query').focus()};
$('demo').onclick=()=>fill(examples[+protein]);
$('file').onclick=()=>send('file');
$('help').onclick=()=>{if(!document.querySelector('dialog[open]'))$('guide').showModal()};
$('add').onclick=()=>{$('dbname').value='';$('addDB').showModal()};
$('build').onclick=()=>{$('addDB').close();send('add',{prot:$('dbType').value==='aa',name:$('dbname').value})};
$('params').ontoggle=()=>{if($('params').open)$('params').scrollIntoView({block:'nearest'})};
for(const k of ['query','ev','task'])$(k).oninput=inspect;
$('stop').onclick=()=>{send('cancel');$('stop').disabled=true};
$('run').onclick=run;
$('return').onclick=()=>{message();intro()};
$('export').onclick=exportTSV;
$('qFilter').onchange=filter;$('search').oninput=filter;$('sort').onchange=filter;
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
$('rows').onclick=e=>{const tr=e.target.closest('[data-row]');if(tr)showHit(+tr.dataset.row)};
$('rows').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.click()}};
$('backHit').onclick=()=>showHit(index-1);
$('nextHit').onclick=()=>showHit(index+1);
$('closeDetail').onclick=()=>$('detail').close();
$('detail').oncancel=e=>{if(busy)e.preventDefault()};
$('getseq').onclick=()=>extract(false);
$('whole').onclick=()=>extract(true);
$('copyRaw').onclick=()=>send('copy',{text:$('raw').value});
$('copyAln').onclick=()=>send('copy',{text:$('align').textContent});
$('saveRaw').onclick=()=>save($('raw').value,safeName(extracting.id)+'_'+extracting.lo+'-'+extracting.hi+(previous.db.prot?'.faa':'.fna'));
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
    dbs.push(...data.databases);initialized=true;refreshDBs();mode(false);$('run').disabled=false;break;
  case 'choose':if(!busy&&!document.querySelector('dialog[open]'))$('file').click();break;
  case 'help':$('help').click();break;
  case 'file':fill(data.text);toast('已载入 '+data.file);break;
  case 'start':run();break;
  case 'busy':setBusy(data.kind);break;
  case 'results':setBusy('');results(data);break;
  case 'added':
    setBusy('');dbs.push(data.db);selectDB(data.db.key);
    if(data.warning)message(data.warning);else toast('已建立本地数据库');break;
  case 'sequence':setBusy('');resultSeq(data.sequence);break;
  case 'error':
    setBusy('');if(kind==='results'||kind==='added')intro();message(data.message);break;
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
