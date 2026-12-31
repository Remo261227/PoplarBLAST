'use strict';
// PoplarBLAST v1.4.0: primer design / check / in-silico specificity / vector scheme backend.
// Local offline only; this module never writes the user's primer register Excel and never
// contacts the network. Design rules follow rxy-primer-design:
//  - 毛白杨引物禁止直接用毛果杨 v4.1 作模板（模板优先 741/GM15 CDS 或实测序列）;
//  - 命名：首次不编号，同用途重复标 2、3，备选标 2a、2b；本模块只给命名建议;
//  - 三倍体杂合按多拷贝容忍理解；NAC43 不调控 KNAT7。

const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');

const ENGINE_NAME='primer3_core';
const ENGINE_VERSION='2.6.1 (bundled)';
const PRIMER3_TIMEOUT=30000;
// Heuristic thermodynamic flags (°C TH). Thresholds are inspection cues, not hard pass/fail
// lines; they shift with salt / Mg²⁺ / oligo concentration and the annealing temperature.
const TH={tmDiff:2, hairpinTh:47, selfAnyTh:45, selfEndTh:35, complAnyTh:45, complEndTh:35};
const QID_PREFIX='q';
const CUSTOM_ALIAS_DB=['pt741','gm15','ptr'];

// ---------- small helpers ----------

const COMP={A:'T',C:'G',G:'C',T:'A',U:'A',N:'N',R:'Y',Y:'R',S:'S',W:'W',K:'M',M:'K',B:'V',D:'H',H:'D',V:'B'};
function rc(seq){
  let out='';
  const s=String(seq||'').toUpperCase();
  for(let i=s.length-1;i>=0;i--)out+=COMP[s[i]]||'N';
  return out;
}
function cleanDna(v){
  return String(v||'').toUpperCase().replace(/\s/g,'').replace(/^>.*$/gm,'');
}
function isDna(s){return /^[ACGT]+$/.test(s);}
function num(v,def){if(v===null||v===undefined||v==='')return def;const n=Number(v);return Number.isFinite(n)?n:def;}
function round1(v){return Math.round(Number(v)*10)/10;}
function sha256Hex(s){return crypto.createHash('sha256').update(s,'utf8').digest('hex');}
function gcPct(s){if(!s.length)return 0;let n=0;for(const c of s)if(c==='G'||c==='C')n++;return Math.round(1000*n/s.length)/10;}
function maxPolyRun(s){let max=0,cur=0,prev='';for(const c of s){if(c===prev)cur++;else{cur=1;prev=c;}if(cur>max)max=cur;}return max;}
// Keep letters/digits and a few safe separators; '/' stays so knat2/6b keeps its full name.
function sanitizeName(v){
 return String(v||'').trim().replace(/[^A-Za-z0-9_\u4e00-\u9fff./-]/g,'_').replace(/_+/g,'_').replace(/^_+|_+$/g,'').slice(0,60)||'';
}
function expect(ok,msg){if(!ok)throw new Error(msg);}

// ---------- primer3_core runner ----------

function primer3Exe(engine){
  const candidates=[path.join(engine.bin,'primer3_core.exe'),path.join(engine.bin,'primer3_core')];
  return candidates.find(x=>fs.existsSync(x))||candidates[0];
}
function runPrimer3(engine,lines,signal){
  return new Promise((resolve,reject)=>{
    const exe=primer3Exe(engine);
    if(!fs.existsSync(exe))reject(new Error('未找到 primer3_core 可执行文件，请确认引擎目录完整解压。'));
    const proc=spawn(exe,[],{stdio:['pipe','pipe','pipe'],windowsHide:true,env:{...process.env,LC_ALL:'C'}});
    let out='',err='',size=0;
    const cancel=()=>{try{proc.kill();}catch{}};
    const timer=setTimeout(()=>{cancel();reject(new Error('primer3 运行超时（30 s）。'));},PRIMER3_TIMEOUT);
    const done=code=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve({code,out,err});};
    signal?.addEventListener('abort',cancel,{once:true});
    proc.on('error',e=>{clearTimeout(timer);reject(new Error('无法启动 primer3_core：'+e.message));});
    proc.stdout.on('data',b=>{
      size+=b.length;
      if(size>8*1024*1024){cancel();reject(new Error('primer3 输出过大。'));}
      else out+=b.toString('utf8');
    });
    proc.stderr.on('data',b=>{err=(err+b.toString('utf8')).slice(-2000);});
    proc.once('close',done);
    proc.stdin.write(lines.join('\n')+'\n');
    proc.stdin.end();
  });
}
function parseBoulder(text){
  const map={};
  for(const line of String(text||'').split(/\r?\n/)){
    const i=line.indexOf('=');
    if(i<0)continue;
    map[line.slice(0,i)]=line.slice(i+1);
  }
  return map;
}
const bNum=map=>k=>{const v=Number(map[k]);return Number.isFinite(v)?v:null;};

// ---------- shared thermo warnings ----------

function thermoWarnings(seqF,seqR,pair,ctx){
  const w=[];
  const {gcMin,gcMax,maxPolyX,maxEndStability}=ctx;
  if(Math.abs(ctx.tmF-ctx.tmR)>TH.tmDiff)w.push(`两条引物 Tm 差 ${round1(Math.abs(ctx.tmF-ctx.tmR))} ℃，超过 ${TH.tmDiff} ℃，建议重新配平。`);
  const gcF=gcPct(seqF),gcR=gcPct(seqR);
  if(gcF<gcMin||gcF>gcMax)w.push(`正向 GC ${gcF.toFixed(1)}% 超出 ${gcMin}–${gcMax}%。`);
  if(gcR<gcMin||gcR>gcMax)w.push(`反向 GC ${gcR.toFixed(1)}% 超出 ${gcMin}–${gcMax}%。`);
  const pf=maxPolyRun(seqF),pr=maxPolyRun(seqR);
  if(pf>maxPolyX)w.push(`正向连续同碱基 ${pf} 个，超过 maxPolyX=${maxPolyX}。`);
  if(pr>maxPolyX)w.push(`反向连续同碱基 ${pr} 个，超过 maxPolyX=${maxPolyX}。`);
  const t=pair;
  if(t.fHairpinTh>TH.hairpinTh)w.push(`正向发夹 TH ${round1(t.fHairpinTh)} ℃ 偏高（启发式阈值 ${TH.hairpinTh} ℃）。`);
  if(t.rHairpinTh>TH.hairpinTh)w.push(`反向发夹 TH ${round1(t.rHairpinTh)} ℃ 偏高（启发式阈值 ${TH.hairpinTh} ℃）。`);
  if(t.fSelfAnyTh>TH.selfAnyTh)w.push(`正向自二聚 any TH ${round1(t.fSelfAnyTh)} ℃ 偏高（>${TH.selfAnyTh} ℃）。`);
  if(t.rSelfAnyTh>TH.selfAnyTh)w.push(`反向自二聚 any TH ${round1(t.rSelfAnyTh)} ℃ 偏高（>${TH.selfAnyTh} ℃）。`);
  if(t.fSelfEndTh>TH.selfEndTh)w.push(`正向 3′ 端自二聚 end TH ${round1(t.fSelfEndTh)} ℃ 偏高（>${TH.selfEndTh} ℃）。`);
  if(t.rSelfEndTh>TH.selfEndTh)w.push(`反向 3′ 端自二聚 end TH ${round1(t.rSelfEndTh)} ℃ 偏高（>${TH.selfEndTh} ℃）。`);
  if(t.pairComplAnyTh>TH.complAnyTh)w.push(`交叉二聚 any TH ${round1(t.pairComplAnyTh)} ℃ 偏高（>${TH.complAnyTh} ℃）。`);
  if(t.pairComplEndTh>TH.complEndTh)w.push(`交叉二聚 3′ 端 end TH ${round1(t.pairComplEndTh)} ℃ 偏高（>${TH.complEndTh} ℃）。`);
  if(t.fEndStability>maxEndStability)w.push(`正向 3′ 端稳定性 ${round1(t.fEndStability)} 偏高（>${maxEndStability}），可能锚定脱靶位点。`);
  if(t.rEndStability>maxEndStability)w.push(`反向 3′ 端稳定性 ${round1(t.rEndStability)} 偏高（>${maxEndStability}），可能锚定脱靶位点。`);
  return w;
}

function translatePrimer3Error(raw){
  let s=String(raw||'').trim();
  if(!s)return '';
  s=s.replace(/Specified left and right primer are identical/gi,'正向与反向引物序列完全相同')
    .replace(/Specified left and right primer are reverse complementary/gi,'正向与反向引物互为反向互补')
    .replace(/Specified left primer not in sequence/gi,'正向引物 F 未在模板中完全匹配')
    .replace(/Specified right primer not in sequence/gi,'反向引物 R 未在模板中完全匹配')
    .replace(/Specified left primer exceeds built-in maximum of 36/gi,'正向引物超过 primer3 内置上限 36 nt')
    .replace(/Specified right primer exceeds built-in maximum of 36/gi,'反向引物超过 primer3 内置上限 36 nt')
    .replace(/Unrecognized base in input sequence/gi,'输入序列含 primer3 不支持的碱基字符')
    .replace(/;/g,'；');
  return s;
}

// ---------- 1) design ----------

async function design(engine,data={},signal){
  data=data||{};
  const template=cleanDna(data.templateSeq);
  expect(isDna(template),'模板序列仅允许 A/T/C/G，不能含 N、简并碱基或空白。');
  expect(template.length>=30&&template.length<=20000,'模板长度需在 30–20,000 bp 之间。');

  const preset=data.preset==='qpcr'?'qpcr':data.preset==='custom'?'custom':'pcr';
  const productMin=num(data.productMin,preset==='qpcr'?70:100);
  const productMax=num(data.productMax,preset==='qpcr'?150:1000);
  const tmMin=num(data.tmMin,58), tmMax=num(data.tmMax,62), optTm=num(data.optTm,60);
  const minSize=num(data.minSize,18), optSize=num(data.optSize,20), maxSize=num(data.maxSize,25);
  const gcMin=num(data.gcMin,40), gcMax=num(data.gcMax,60);
  const maxPolyX=num(data.maxPolyX,4);
  const maxEndStability=num(data.maxEndStability,9);
  const mv=num(data.saltMonovalent,50), dv=num(data.saltDivalent,1.5);
  const dntp=num(data.dntpConc,0.6), dna=num(data.dnaConc,50);
  const numReturn=Math.min(10,Math.max(1,Math.trunc(data.numReturn??5)||1));
  const targetStart=num(data.targetStart,-1), targetLen=num(data.targetLen,0);
  expect(productMin>=1&&productMax>=productMin,'产物长度区间无效。');
  expect(minSize<=optSize&&optSize<=maxSize,'引物长度区间需满足 MIN ≤ OPT ≤ MAX。');
  expect(tmMin<=optTm&&optTm<=tmMax,'Tm 区间需满足 MIN ≤ OPT ≤ MAX。');
  if(targetStart>=0&&targetLen>0)expect(targetStart+targetLen<=template.length,'SEQUENCE_TARGET 超出模板范围（0-based [起点, 长度]）。');

  const lines=[
    'PRIMER_TASK=generic',
    'PRIMER_PICK_LEFT_PRIMER=1',
    'PRIMER_PICK_RIGHT_PRIMER=1',
    'PRIMER_PICK_INTERNAL_OLIGO=0',
    'PRIMER_FIRST_BASE_INDEX=0',
    'PRIMER_EXPLAIN_FLAG=1',
    'PRIMER_THERMODYNAMIC_OLIGO_ALIGNMENT=1',
    'PRIMER_TM_FORMULA=1',
    'PRIMER_SALT_CORRECTIONS=1',
    'PRIMER_MAX_NS_ACCEPTED=0',
    'PRIMER_NUM_RETURN='+numReturn,
    'PRIMER_MIN_SIZE='+minSize,'PRIMER_OPT_SIZE='+optSize,'PRIMER_MAX_SIZE='+maxSize,
    'PRIMER_MIN_TM='+tmMin,'PRIMER_OPT_TM='+optTm,'PRIMER_MAX_TM='+tmMax,
    'PRIMER_PAIR_MAX_DIFF_TM='+TH.tmDiff,
    'PRIMER_MIN_GC='+gcMin,'PRIMER_MAX_GC='+gcMax,
    'PRIMER_MAX_POLY_X='+maxPolyX,
    'PRIMER_MAX_END_STABILITY='+maxEndStability,
    'PRIMER_SALT_MONOVALENT='+mv,'PRIMER_SALT_DIVALENT='+dv,
    'PRIMER_DNTP_CONC='+dntp,'PRIMER_DNA_CONC='+dna,
    'PRIMER_PRODUCT_SIZE_RANGE='+productMin+'-'+productMax,
    'SEQUENCE_ID='+sanitizeName(data.templateName||data.geneName||'template'),
    'SEQUENCE_TEMPLATE='+template
  ];
  if(targetStart>=0&&targetLen>0)lines.push('SEQUENCE_TARGET='+targetStart+','+targetLen);
  lines.push('=');

  const {code,out,err}=await runPrimer3(engine,lines,signal);
  if(code!==0)throw new Error('primer3_core 运行失败（'+(code>>>0)+'）。'+(err?('\n'+err.slice(-800)):''));
  const map=parseBoulder(out);
  const g=bNum(map);
  const pairCount=Math.max(0,Math.trunc(g('PRIMER_PAIR_NUM_RETURNED')||0));

  // naming: base-purpose, repeat 2/3, alternative 2a/2b, multiple candidates a/b/c.
  const base=sanitizeName(data.geneName||data.templateName||'Primer')+'-'+(sanitizeName(data.purpose||'')||'PCR');
  const repeat=Math.max(1,Math.min(3,Math.trunc(Number(data.repeat))||1));
  const altRaw=String(data.alternative??'').trim();
  const altFlag=!!altRaw&&!['无','none','0','false','否'].includes(altRaw.toLowerCase());
  const altIdx=Math.max(0,Math.trunc(Number(data.alternativeIndex))||0);
  const altLetter=['a','b','c','d'][altIdx]||'a';
  const mainSuffix=(repeat>=2?String(repeat):'')+(altFlag?altLetter:'');
  const letters=['a','b','c','d','e','f'];

  const pairs=[];
  for(let i=0;i<pairCount;i++){
    const L=(map['PRIMER_LEFT_'+i]||'').split(',').map(Number);
    const R=(map['PRIMER_RIGHT_'+i]||'').split(',').map(Number);
    expect(L.length===2&&R.length===2,'primer3 坐标输出异常：'+('PRIMER_LEFT_'+i));
    const [ls,ll]=L,[rs,rl]=R;
    const seqF=map['PRIMER_LEFT_'+i+'_SEQUENCE']||'';
    const seqR=map['PRIMER_RIGHT_'+i+'_SEQUENCE']||'';
    const tmF=g('PRIMER_LEFT_'+i+'_TM'), tmR=g('PRIMER_RIGHT_'+i+'_TM');
    const fStart=ls+1, fEnd=ls+ll;                 // 1-based, F 5′→3′ 正链
    const rStart=rs-rl+2, rEnd=rs+1;              // R：rs 为正链 3′ 端 0-based 坐标
    const thermo={
      fHairpinTh:g('PRIMER_LEFT_'+i+'_HAIRPIN_TH'),
      fSelfAnyTh:g('PRIMER_LEFT_'+i+'_SELF_ANY_TH'),
      fSelfEndTh:g('PRIMER_LEFT_'+i+'_SELF_END_TH'),
      fEndStability:g('PRIMER_LEFT_'+i+'_END_STABILITY'),
      rHairpinTh:g('PRIMER_RIGHT_'+i+'_HAIRPIN_TH'),
      rSelfAnyTh:g('PRIMER_RIGHT_'+i+'_SELF_ANY_TH'),
      rSelfEndTh:g('PRIMER_RIGHT_'+i+'_SELF_END_TH'),
      rEndStability:g('PRIMER_RIGHT_'+i+'_END_STABILITY'),
      pairComplAnyTh:g('PRIMER_PAIR_'+i+'_COMPL_ANY_TH'),
      pairComplEndTh:g('PRIMER_PAIR_'+i+'_COMPL_END_TH')
    };
    const warnings=thermoWarnings(seqF,seqR,thermo,{tmF,tmR,gcMin,gcMax,maxPolyX,maxEndStability});
    const lowTm=Math.min(tmF??0,tmR??0);
    const taRecommended={
      low:round1(lowTm-5), high:round1(lowTm-3),
      note:'建议退火温度取两条引物较低 Tm 以下 3–5 ℃，需梯度 PCR 实测确定；预测 Tm 不是退火温度。'
    };
    const cand=pairCount>1?(altFlag?'-'+letters[i]:letters[i]):'';
    pairs.push({
      index:i,
      nameF:base+mainSuffix+cand+'-F',
      nameR:base+mainSuffix+cand+'-R',
      seqF,seqR,lenF:ll,lenR:rl,
      tmF,tmR,gcF:gcPct(seqF),gcR:gcPct(seqR),
      productSize:g('PRIMER_PAIR_'+i+'_PRODUCT_SIZE'),
      startF:fStart,endF:fEnd,startR:rStart,endR:rEnd,
      penalty:g('PRIMER_PAIR_'+i+'_PENALTY'),
      tmDiff:round1(Math.abs((tmF??0)-(tmR??0))),
      taRecommended,thermo,warnings
    });
  }

  const explanation=pairCount===0?{
    left:map.PRIMER_LEFT_EXPLAIN||null,
    right:map.PRIMER_RIGHT_EXPLAIN||null,
    pair:map.PRIMER_PAIR_EXPLAIN||null,
    error:map.PRIMER_ERROR||null,
    warning:map.PRIMER_WARNING||null
  }:null;

  const warnings=[];
  const notes=[];
  const source=String(data.templateSource||'').toLowerCase();
  if(/ptr|potri/.test(source)){
    warnings.push('模板来源标注为毛果杨 v4.1（ptr/Potri）：按课题硬规则，毛白杨引物不能直接用毛果杨序列作模板，请改用 741/GM15 CDS 或实测序列。');
  }
  notes.push('命名规则（rxy-primer-design）：首次设计不编号；同用途第 2、3 套分别标 2、3；备选标 2a、2b。本模块只给命名建议，不写入用户引物登记 Excel。');
  notes.push('Tm/GC/长度达标不等于特异：候选仅为给定模板上的罚分排序结果，下单前必须再做特异性筛查（specificity）。');
  notes.push('启发式阈值：发夹 TH>'+TH.hairpinTh+' ℃、自二聚 any>'+TH.selfAnyTh+' ℃、自二聚 end>'+TH.selfEndTh+' ℃、交叉二聚 any>'+TH.complAnyTh+' ℃、end>'+TH.complEndTh+' ℃ 提示注意；阈值随盐浓度、Mg²⁺、引物浓度与退火温度变化，不是硬性合格线。');
  if(preset==='qpcr')notes.push('qPCR 产物建议 70–150 bp；如配 TaqMan 探针：探针 Tm 比引物高 8–10 ℃，探针 5′ 端不能是 G（优选 C 丰富链），本模块默认不设计探针。');
  notes.push('三倍体杂合材料按多拷贝容忍理解：特异性筛查中查到 2 个相近位点不直接判定为不特异。');

  return {
    ok:true,
    template:{name:String(data.templateName||'').slice(0,80)||null,source:String(data.templateSource||'').slice(0,80)||null,length:template.length,sha256:sha256Hex(template)},
    settings:{preset,productMin,productMax,tmMin,tmMax,optTm,minSize,optSize,maxSize,gcMin,gcMax,maxPolyX,maxEndStability,saltMonovalent:mv,saltDivalent:dv,dntpConc:dntp,dnaConc:dna,numReturn,targetStart:targetStart>=0?targetStart:null,targetLen:targetLen>0?targetLen:null},
    pairs,explanation,warnings,notes,
    namingNote:'命名规则（rxy-primer-design）：首次设计不编号；同用途第 2、3 套分别标 2、3；备选标 2a、2b；多个候选自动加 a/b/c。本模块只给命名建议，不写入用户引物登记 Excel。',
    engine:{name:ENGINE_NAME,version:ENGINE_VERSION}
  };
}

// ---------- 2) check ----------

async function check(engine,data={},signal){
  data=data||{};
  const seqF=cleanDna(data.seqF);
  const seqR=data.seqR?cleanDna(data.seqR):null;
  expect(isDna(seqF)&&seqF.length>=10&&seqF.length<=36,'正向引物需为 10–36 nt 的 ACGT 序列（primer3 内置上限 36 nt）。');
  if(seqR)expect(isDna(seqR)&&seqR.length>=10&&seqR.length<=36,'反向引物需为 10–36 nt 的 ACGT 序列（primer3 内置上限 36 nt）。');
  const templateRaw=cleanDna(data.templateSeq);
  const hasTemplate=!!templateRaw;
  if(hasTemplate){
    expect(/^[ACGTN]+$/.test(templateRaw),'模板序列仅允许 A/T/C/G/N，不能含其他简并碱基、数字或符号。');
    expect(templateRaw.length>=20&&templateRaw.length<=20000,'模板长度需在 20–20,000 bp 之间。');
  }
  const mv=num(data.saltMonovalent,50), dv=num(data.saltDivalent,1.5);
  const dntp=num(data.dntpConc,0.6), dna=num(data.dnaConc,50);

  const lines=[
    'PRIMER_TASK=check_primers',
    'PRIMER_TM_FORMULA=1',
    'PRIMER_SALT_CORRECTIONS=1',
    'PRIMER_THERMODYNAMIC_OLIGO_ALIGNMENT=1',
    'PRIMER_SALT_MONOVALENT='+mv,'PRIMER_SALT_DIVALENT='+dv,
    'PRIMER_DNTP_CONC='+dntp,'PRIMER_DNA_CONC='+dna,
    // 放宽 primer3 的“是否返回结果”阈值；真正的判读仍由 thermoWarnings 按统一阈值给出。
    'PRIMER_MIN_SIZE=1','PRIMER_OPT_SIZE=20','PRIMER_MAX_SIZE=36',
    'PRIMER_MIN_TM=0','PRIMER_OPT_TM=60','PRIMER_MAX_TM=100',
    'PRIMER_MIN_GC=0','PRIMER_MAX_GC=100',
    'PRIMER_MAX_POLY_X=100',
    'PRIMER_MAX_END_STABILITY=100',
    'PRIMER_MAX_HAIRPIN_TH=100',
    'PRIMER_MAX_SELF_ANY_TH=100',
    'PRIMER_MAX_SELF_END_TH=100',
    'PRIMER_PAIR_MAX_COMPL_ANY_TH=100',
    'PRIMER_PAIR_MAX_COMPL_END_TH=100',
    'PRIMER_PAIR_MAX_DIFF_TM=100',
    'SEQUENCE_PRIMER='+seqF
  ];
  if(seqR)lines.push('SEQUENCE_PRIMER_REVCOMP='+seqR);
  if(hasTemplate)lines.push('SEQUENCE_TEMPLATE='+templateRaw);
  lines.push('=');

  const {code,out,err}=await runPrimer3(engine,lines,signal);
  const map=parseBoulder(out);
  const g=bNum(map);
  const rawError=map.PRIMER_ERROR||'';
  const rawWarning=map.PRIMER_WARNING||'';
  const errorText=translatePrimer3Error(rawError);
  if(code!==0&&!errorText){
    if(hasTemplate&&/start \+ 1 > 0|Specified left primer not in sequence|Specified right primer not in sequence/i.test(err||'')){
      return {
        ok:false,error:'两条引物未能按 F=左、R=右的方向在模板上形成有效产物；请检查引物方向，或确认 F/R 是否确实来自该模板。',
        primer3Error:err||('exit '+code),primers:{F:null,R:null},pair:null,
        template:{length:templateRaw.length,match:null},warnings:[],
        notes:['primer3 在模板上找不到符合方向的引物对。反向引物 R 按 5′→3′ 原样输入；模板上应为其反向互补序列。'],
        engine:{name:ENGINE_NAME,version:ENGINE_VERSION}
      };
    }
    throw new Error('primer3_core 校验失败（'+(code>>>0)+'）。'+(err?('\n'+err.slice(-800)):''));
  }
  if(errorText){
    return {
      ok:false,error:errorText,primer3Error:rawError,
      primers:{F:null,R:null},pair:null,
      template:hasTemplate?{length:templateRaw.length,match:null}:null,
      warnings:rawWarning?[rawWarning]:[],
      notes:[
        '模板匹配失败时不会返回 Tm/二聚体指标；请先确认引物与模板的序列方向。',
        '反向引物 R 按 5′→3′ 原样输入；模板上与之完全匹配的是 R 的反向互补序列。'
      ],
      engine:{name:ENGINE_NAME,version:ENGINE_VERSION}
    };
  }
  const oligo=side=>{
    const seq=map['PRIMER_'+side+'_0_SEQUENCE'];
    if(!seq)return null;
    return {
      seq,length:seq.length,tm:g('PRIMER_'+side+'_0_TM'),gc:gcPct(seq),
      hairpinTh:g('PRIMER_'+side+'_0_HAIRPIN_TH'),
      selfAnyTh:g('PRIMER_'+side+'_0_SELF_ANY_TH'),
      selfEndTh:g('PRIMER_'+side+'_0_SELF_END_TH'),
      endStability:g('PRIMER_'+side+'_0_END_STABILITY')
    };
  };
  const F=oligo('LEFT'),R=oligo('RIGHT');
  if(!F)return {
    ok:false,error:'primer3 未返回正向引物指标；请检查序列长度（10–36 nt）与字符（仅 ACGT）。',
    primers:{F:null,R},pair:null,template:hasTemplate?{length:templateRaw.length,match:null}:null,
    warnings:rawWarning?[rawWarning]:[],
    notes:['未返回指标通常表示引物不满足 primer3 的输入约束，而不是“没有风险”。'],
    engine:{name:ENGINE_NAME,version:ENGINE_VERSION}
  };
  if(seqR&&!R)return {
    ok:false,error:'primer3 未返回反向引物指标；请检查序列长度（10–36 nt）与字符（仅 ACGT）。',
    primers:{F,R:null},pair:null,template:hasTemplate?{length:templateRaw.length,match:null}:null,
    warnings:rawWarning?[rawWarning]:[],
    notes:['未返回指标通常表示引物不满足 primer3 的输入约束，而不是“没有风险”。'],
    engine:{name:ENGINE_NAME,version:ENGINE_VERSION}
  };
  const templateInfo=hasTemplate?{length:templateRaw.length,match:null}:null;
  if(hasTemplate&&F){
    const L=(map.PRIMER_LEFT_0||'').split(',').map(Number);
    if(L.length===2&&Number.isFinite(L[0])&&Number.isFinite(L[1])){
      templateInfo.fStart=L[0]+1;templateInfo.fEnd=L[0]+L[1];
    }
    if(seqR&&R){
      const Rt=(map.PRIMER_RIGHT_0||'').split(',').map(Number);
      if(Rt.length===2&&Number.isFinite(Rt[0])&&Number.isFinite(Rt[1])){
        templateInfo.rStart=Rt[0]-Rt[1]+2;templateInfo.rEnd=Rt[0]+1;
      }
    }
    const pairCount=Math.max(0,Math.trunc(g('PRIMER_PAIR_NUM_RETURNED')||0));
    const psize=g('PRIMER_PAIR_0_PRODUCT_SIZE');
    if(pairCount>0&&psize!=null)templateInfo.productSize=psize;
    else if(pairCount>0&&templateInfo.fStart!=null&&templateInfo.rEnd!=null)templateInfo.productSize=templateInfo.rEnd-templateInfo.fStart+1;
    templateInfo.match=templateInfo.fStart!=null;
  }
  const pair=seqR?{
    complAnyTh:g('PRIMER_PAIR_0_COMPL_ANY_TH'),
    complEndTh:g('PRIMER_PAIR_0_COMPL_END_TH'),
    ...(templateInfo&&templateInfo.productSize!=null?{productSize:templateInfo.productSize}:{})
  }:null;

  const warnings=[];
  if(rawWarning)warnings.push('primer3 提示：'+rawWarning);
  if(F&&R){
    const thermo={
      fHairpinTh:F.hairpinTh,rHairpinTh:R.hairpinTh,fSelfAnyTh:F.selfAnyTh,rSelfAnyTh:R.selfAnyTh,
      fSelfEndTh:F.selfEndTh,rSelfEndTh:R.selfEndTh,pairComplAnyTh:pair.complAnyTh,pairComplEndTh:pair.complEndTh,
      fEndStability:F.endStability,rEndStability:R.endStability
    };
    warnings.push(...thermoWarnings(F.seq,R.seq,thermo,{tmF:F.tm,tmR:R.tm,gcMin:40,gcMax:60,maxPolyX:4,maxEndStability:9}));
  }
  if(hasTemplate&&seqR&&templateInfo&&templateInfo.productSize==null){
    warnings.push('两条引物均在模板中找到，但未形成有效产物；请检查 F/R 方向、相对位置或模板是否完整。');
  }
  const notes=[
    '热力学结果基于给定盐浓度、Mg²⁺、dNTP 与引物浓度；换反应体系需重算。',
    '带 5′ 尾巴（酶切位点/Gibson 臂等）的引物必须用全长（含尾巴）序列重查二聚体与发夹。',
    '本步骤只做引物自身结构校验，不做基因组特异性判断；下单前仍需跑 specificity。'
  ];
  if(!seqR)notes.push('未提供反向引物，仅校验正向引物自身结构。');
  if(hasTemplate)notes.push('位置为 1-based；R 的匹配区按模板正链显示，实际 R 引物为其反向互补（按 5′→3′ 原样输入）。');
  else notes.push('未提供模板：只校验引物自身结构/二聚体，未核对模板匹配与产物位置。');

  return {ok:true,primers:{F,R},pair,template:templateInfo,warnings,notes,engine:{name:ENGINE_NAME,version:ENGINE_VERSION}};
}

// ---------- 3) specificity ----------

function resolveReferenceDir(engine,key){
  try{return engine.target(key).dir;}catch{}
  const p=path.join(engine.refs,key);
  if(fs.existsSync(p))return p;
  throw new Error('找不到参考库：'+key);
}

// Pure pairing of F/R BLAST hits (no engine/IO), exposed via _internal for unit tests.
// 硬规则：F 与 R 必须落在同一条参考序列（sseqid 严格相等，不能用 chrAlias 代替）；
// 方向与左右位置关系需互补且非倒置；产物 sseqid/chrAlias 取共同参考序列。
function pairSpecificityHits(hF,hR,productMin,productMax){
  const products=[];
  const seen=new Set();
  const push=(f,r,orientation)=>{
    if(f.sseqid!==r.sseqid)return; // 跨参考序列的命中禁止拼成扩增产物
    let len,key;
    if(orientation==='F/R'){
      // intended: F plus, R minus, F 位点在 R 位点左侧
      len=r.end-f.start+1;
      key=[f.sseqid,f.start,f.end,r.start,r.end,orientation].join('|');
    }else{
      // reversed: F minus, R plus, R 位点在 F 位点左侧
      len=f.end-r.start+1;
      key=[f.sseqid,r.start,r.end,f.start,f.end,orientation].join('|');
    }
    if(len<productMin||len>productMax)return;
    if(seen.has(key))return;seen.add(key);
    products.push({
      sseqid:f.sseqid,chrAlias:f.chrAlias,orientation,
      fStart:f.start,fEnd:f.end,rStart:r.start,rEnd:r.end,productLength:len,
      mismatchesF:f.mismatches,threePrimeMismatchesF:f.threePrimeMismatches,
      mismatchesR:r.mismatches,threePrimeMismatchesR:r.threePrimeMismatches
    });
  };
  for(const f of hF){
    for(const r of hR){
      if(f.sseqid!==r.sseqid)continue;
      if(f.strand==='plus'&&r.strand==='minus'&&f.start<r.end)push(f,r,'F/R');
      else if(f.strand==='minus'&&r.strand==='plus'&&r.start<f.end)push(f,r,'R/F');
    }
  }
  products.sort((a,b)=>a.productLength-b.productLength);
  return products;
}

// Count substitutions and gap bases. The tail is in primer coordinates, not
// alignment columns; an insertion at/within its boundary also disrupts it.
function primerAlignmentMismatches(qseq,sseq,primerLength,threePrimeBases){
  const tailStart=Math.max(1,primerLength-threePrimeBases+1);
  let qpos=0,mm=0,mm3=0;
  for(let k=0;k<qseq.length;k++){
    const qb=qseq[k],sb=sseq[k];
    if(qb!=='-')qpos++;
    if(qb===sb)continue;
    mm++;
    if((qb==='-'?qpos+1:qpos)>=tailStart)mm3++;
  }
  return {mm,mm3};
}

async function specificity(engine,data={},signal){
  data=data||{};
  try{
    const pairs=Array.isArray(data.pairs)?data.pairs:[];
    expect(pairs.length>=1,'至少需要一对引物做特异性筛查。');
    const genome=data.genome||'pt741';
    const productMin=num(data.productMin,40), productMax=num(data.productMax,2000);
    const maxMismatch=num(data.maxMismatch,2);
    const threePrimeBases=num(data.threePrimeBases,5);
    const maxThreePrimeMismatch=num(data.maxThreePrimeMismatch,0);
    expect(productMin>=1&&productMax>=productMin,'产物长度区间无效。');
    expect(threePrimeBases>=1,'3′ 端窗口至少 1 bp。');
    expect(maxThreePrimeMismatch<=threePrimeBases,'3′ 端错配上限不能超过窗口长度。');

    const dir=resolveReferenceDir(engine,genome);
    // unique primers: F and R sequences are both BLAST queries
    const primers=[];
    const bySeq=new Map();
    const addQ=seq=>{
      if(!bySeq.has(seq)){bySeq.set(seq,[]);primers.push(seq);}
    };
    const cleanPairs=pairs.map((p,pi)=>({
      index:pi,nameF:p.nameF||('F'+(pi+1)),nameR:p.nameR||('R'+(pi+1)),
      seqF:cleanDna(p.seqF),seqR:cleanDna(p.seqR)
    }));
    for(const p of cleanPairs){
      expect(isDna(p.seqF)&&p.seqF.length>=7,'正向引物序列无效（ACGT，≥7 nt）。');
      expect(isDna(p.seqR)&&p.seqR.length>=7,'反向引物序列无效（ACGT，≥7 nt）。');
      addQ(p.seqF);addQ(p.seqR);
    }
    const fasta=primers.map((s,i)=>'>'+QID_PREFIX+i+'\n'+s).join('\n')+'\n';
    const fmt='6 qseqid sseqid pident length mismatch gapopen qstart qend sstart send evalue bitscore sstrand qseq sseq';
    const args=['-db','ref','-query','-','-task','blastn-short','-word_size','7','-evalue','1000',
      '-max_target_seqs','1000','-max_hsps','5','-dust','no','-outfmt',fmt];

    let aliasStmt=null,sql=null;
    if(CUSTOM_ALIAS_DB.includes(genome)){
      try{
        sql=new DatabaseSync(path.join(engine.refs,'genes.sqlite'),{readOnly:true});
        aliasStmt=sql.prepare('SELECT alias FROM contig WHERE id=?');
      }catch{aliasStmt=null;}
    }
    let out='';
    try{
      const res=await engine.execute('blastn',args,dir,{signal,text:fasta,maxBytes:32*1024*1024});
      out=res.out;
    }finally{}

    const hitsBySeq=new Map(primers.map(s=>[s,[]]));
    const issues=[];
    for(const line of String(out||'').split(/\r?\n/)){
      if(!line.trim())continue;
      const c=line.split('\t');
      if(c.length<15)continue;
      const qi=Number((c[0]||'').slice(QID_PREFIX.length));
      const primer=primers[qi];
      if(!primer)continue;
      const sseqid=c[1];
      const pident=Number(c[2]),alen=Number(c[3]);
      const qstart=Number(c[6]),qend=Number(c[7]);
      const sstart=Number(c[8]),send=Number(c[9]);
      const strand=c[12]==='minus'?'minus':'plus';
      const qseq=(c[13]||'').toUpperCase(),sseq=(c[14]||'').toUpperCase();
      // Keep full-length HSPs only; clipped alignments are not accepted as binding sites.
      if(qstart!==1||qend!==primer.length){
        issues.push('部分覆盖的 HSP 已剔除：'+c[0]+' '+sseqid+'（'+qstart+'-'+qend+'/'+primer.length+'）。');
        continue;
      }
      const {mm,mm3}=primerAlignmentMismatches(qseq,sseq,primer.length,threePrimeBases);
      if(mm>maxMismatch||mm3>maxThreePrimeMismatch)continue;
      const start=Math.min(sstart,send),end=Math.max(sstart,send);
      const alias=aliasStmt?.get(sseqid)?.alias||sseqid;
      hitsBySeq.get(primer).push({
        sseqid,chrAlias:alias,strand,start,end,mismatches:mm,threePrimeMismatches:mm3,pident,alen
      });
    }
    sql?.close();

    const resultPairs=cleanPairs.map(p=>{
      const hF=hitsBySeq.get(p.seqF)||[],hR=hitsBySeq.get(p.seqR)||[];
      const products=pairSpecificityHits(hF,hR,productMin,productMax);
      return {
        index:p.index,nameF:p.nameF,nameR:p.nameR,
        status:products.length?'potential_off_target':'no_off_target_found_within_search_scope',
        singleHits:{F:hF.length,R:hR.length},products,warnings:[]
      };
    });

    const notes=[
      '本结果为本地 in-silico 筛查，不是湿实验验证；普通 BLAST 单引物相似性结果不能作为特异性结论。',
      '“未找到产物”仅代表在所选参考库、给定错配/3′ 端窗口与产物长度范围内未发现；不代表基因组中不存在相似位点。',
      '三倍体杂合材料按多拷贝容忍理解；请结合预期目的产物坐标核对每个候选产物。',
      'BLAST 为启发式发现：仅复核了返回 HSP 的全长比对，未返回的相似位点不会被发现。错配计入替换和缺口碱基，3′ 窗口按引物位置计算。'
    ];
    return {
      ok:true,
      reference:{key:genome,name:genome},
      params:{productMin,productMax,maxMismatch,threePrimeBases,maxThreePrimeMismatch},
      pairs:resultPairs,issues,notes,
      engine:{name:'blastn-short',version:'bundled BLAST+'}
    };
  }catch(e){
    return {ok:false,error:e.message||String(e),pairs:[],notes:['特异性筛查未完成：'+(e.message||e)]};
  }
}

// ---------- 4) vectors ----------

function readVectors(engine){
  const p=path.join(engine.refs,'vectors.json');
  expect(fs.existsSync(p),'未找到 vectors.json，请确认数据库目录完整。');
  return JSON.parse(fs.readFileSync(p,'utf8'));
}
function cutsOn(seq,site,circular){
  const out=[];
  if(!seq||!site)return out;
  const rcSite=rc(site),L=site.length;
  const scan=circular?seq+seq.slice(0,L-1):seq;
  const variants=[['+',site]];
  // Palindromic sites are their own reverse complement; scanning the minus strand
  // would double-count the same position.
  if(rcSite!==site)variants.push(['-',rcSite]);
  for(const [strand,siteStr] of variants){
    let p=scan.indexOf(siteStr);
    while(p>=0){
      out.push({pos1:p+1,wrap:circular&&p+L>seq.length,strand});
      p=scan.indexOf(siteStr,p+1);
    }
  }
  out.sort((a,b)=>a.pos1-b.pos1);
  return out;
}

async function vectorList(engine,data={}){
  data=data||{};
  const j=readVectors(engine);
  const includeSeq=!!data.includeSeq;
  const vectors=(j.vectors||[]).map(v=>({
    id:v.id,name:v.name,length:v.length,group:v.group,groupLabel:v.groupLabel,
    subtype:v.subtype,subtypeLabel:v.subtypeLabel,summary:v.summary,
    uniqueCount:v.uniqueCount,enzymeTotal:v.enzymeTotal,
    ...(includeSeq?{seq:v.seq}:{})
  }));
  return {ok:true,enzymes:j.enzymes||{},vectors,count:vectors.length};
}

// 环状载体上按转录方向计算 A→B 的前向间距；负链 A→B 的坐标方向相反。
function circularForward(posA,posB,strand,length){
  if(!(length>0))return null;
  const raw=strand==='-'?posA-posB:posB-posA;
  return((raw%length)+length)%length;
}
function circularShort(posA,posB,length){
  const d=Math.abs(posA-posB);
  return length>0?Math.min(d,length-d):d;
}
// 从已筛选候选酶中选有效酶对，口径与 pairs 完全一致：载体唯一切点、插入片段无切点、
// 两酶不同名、按转录方向的间距 ≤maxGap。requested 可显式指定 {fwd|fwdEnzyme, rev|revEnzyme}。
// 返回 {pair:{fwd,rev}, orientationReversed, reason}；pair=null 表示未选出有效酶对。
function selectEnzymePair(candidates,validPairs,requested,maxGap=3000,ctx={}){
  const byName=new Map(candidates.map(e=>[e.name,e]));
  const pos=e=>e.vectorSites[0].pos1;
  const L=Number(ctx.length)||0,strand=ctx.strand==='-'?'-':'+';
  const fwdGap=(A,B)=>L>0?circularForward(pos(A),pos(B),strand,L):Math.abs(pos(B)-pos(A));
  const hasReq=requested&&(requested.fwd||requested.fwdEnzyme||requested.rev||requested.revEnzyme);
  if(hasReq){
    const fwdName=requested.fwd||requested.fwdEnzyme;
    const revName=requested.rev||requested.revEnzyme;
    const A=byName.get(fwdName),B=byName.get(revName);
    if(!A||!B)return{pair:null,orientationReversed:false,reason:`指定酶对 ${fwdName}/${revName} 未通过筛选（需载体唯一切点且插入片段无切点）。`};
    if(A.name===B.name)return{pair:null,orientationReversed:false,reason:'指定的两个酶同名，不能组成酶对。'};
    const gapAB=fwdGap(A,B),gapBA=fwdGap(B,A);
    if(gapAB>0&&gapAB<=maxGap)return{pair:{fwd:A,rev:B},orientationReversed:false,reason:null};
    if(gapBA>0&&gapBA<=maxGap)return{pair:{fwd:B,rev:A},orientationReversed:true,reason:null};
    const gap=gapAB>0?Math.min(gapAB,gapBA>0?gapBA:gapAB):gapBA;
    return{pair:null,orientationReversed:false,reason:`指定酶对 ${A.name}/${B.name} 在转录方向上的间距 ${gap} bp，超过 ${maxGap} bp 上限（或两个切点重合）。`};
  }
  if(validPairs.length===0)return{pair:null,orientationReversed:false,reason:null};
  const d=validPairs[0];
  const A=candidates.find(e=>e.name===d.fwd),B=candidates.find(e=>e.name===d.rev);
  if(!A||!B)return{pair:null,orientationReversed:false,reason:'默认酶对记录与候选酶列表不一致，无法生成加尾建议。'};
  return{pair:{fwd:A,rev:B},orientationReversed:false,reason:null};
}

async function vectorScheme(engine,data={}){
  data=data||{};
  const j=readVectors(engine);
  const v=(j.vectors||[]).find(x=>x.id===data.vectorId||x.name===data.vectorId);
  expect(v,'未找到载体：'+data.vectorId);

  const insertRaw=cleanDna(data.insertSeq);
  const insert={seq:insertRaw||null,length:insertRaw.length,gcPercent:0,stops:[],startsAtAtg:false,endsWithStop:false,multipleOf3:null};
  if(insertRaw){
    expect(isDna(insertRaw),'插入片段仅允许 A/T/C/G。');
    insert.gcPercent=gcPct(insertRaw);
    const codons=[];
    for(let i=0;i+3<=insertRaw.length;i+=3)codons.push({codon:insertRaw.slice(i,i+3),pos1:i+1});
    insert.stops=codons.filter(x=>['TAA','TAG','TGA'].includes(x.codon));
    insert.startsAtAtg=insertRaw.startsWith('ATG');
    insert.endsWithStop=['TAA','TAG','TGA'].includes(insertRaw.slice(-3));
    insert.multipleOf3=insertRaw.length%3===0;
  }

  const enzymeRows=Object.entries(j.enzymes||{}).map(([name,cfg])=>{
    const site=String(cfg.site||'').toUpperCase();
    const vectorCuts=cutsOn(v.seq,site,true);
    const insertCuts=cutsOn(insertRaw,site,false);
    return {
      name,site,vectorCuts:vectorCuts.length,insertCuts:insertCuts.length,
      vectorSites:vectorCuts,insertSites:insertCuts,
      uniqueInVector:vectorCuts.length===1,cutsInsert:insertCuts.length
    };
  });
  const candidates=enzymeRows.filter(e=>e.uniqueInVector&&e.insertCuts===0);
  const L=Number(v.length)||String(v.seq||'').length;
  const strand=v.cassette?.strand==='-'?'-':'+';
  const maxPairs=Math.max(1,Math.trunc(data.maxPairs??20)||20);
  const candSorted=candidates.slice().sort((a,b)=>a.vectorSites[0].pos1-b.vectorSites[0].pos1);
  const preferredOut=[],preferredKeys=new Set();
  for(const spec of (v.cassette?.preferredPairs||[])){
    if(preferredOut.length>=maxPairs)break;
    const parts=String(spec).split('+').map(x=>x.trim()).filter(Boolean);
    if(parts.length!==2||parts[0]===parts[1])continue;
    const A=candSorted.find(e=>e.name===parts[0]),B=candSorted.find(e=>e.name===parts[1]);
    if(!A||!B)continue;
    const gap=circularForward(A.vectorSites[0].pos1,B.vectorSites[0].pos1,strand,L);
    if(!(gap>0&&gap<=3000))continue;
    const unorderedKey=[A.name,B.name].sort().join('|');
    if(preferredKeys.has(unorderedKey))continue;
    preferredKeys.add(unorderedKey);
    preferredOut.push({fwd:A,rev:B,gap,isPreferred:true});
  }
  const genericPairs=[];
  for(let i=0;i<candSorted.length;i++){
    for(let k=i+1;k<candSorted.length;k++){
      const A=candSorted[i],B=candSorted[k];
      const pa=A.vectorSites[0].pos1,pb=B.vectorSites[0].pos1;
      const plus=pb-pa;
      if(!(plus>0))continue;
      const minus=L-plus;
      let fwd,rev,gap;
      if(plus<=minus){
        gap=plus;
        if(strand==='-'){fwd=B;rev=A;}else{fwd=A;rev=B;}
      }else{
        gap=minus;
        if(strand==='-'){fwd=A;rev=B;}else{fwd=B;rev=A;}
      }
      if(!(gap>0&&gap<=3000))continue;
      const unorderedKey=[A.name,B.name].sort().join('|');
      if(preferredKeys.has(unorderedKey))continue;
      genericPairs.push({fwd,rev,gap,isPreferred:false});
    }
  }
  genericPairs.sort((a,b)=>a.gap-b.gap
    ||a.fwd.vectorSites[0].pos1-b.fwd.vectorSites[0].pos1
    ||a.rev.vectorSites[0].pos1-b.rev.vectorSites[0].pos1
    ||a.fwd.name.localeCompare(b.fwd.name)
    ||a.rev.name.localeCompare(b.rev.name));
  const pairs=[];
  for(const p of preferredOut.concat(genericPairs)){
    if(pairs.length>=maxPairs)break;
    pairs.push({
      fwd:p.fwd.name,fwdSite:p.fwd.site,fwdPos:p.fwd.vectorSites[0].pos1,
      rev:p.rev.name,revSite:p.rev.site,revPos:p.rev.vectorSites[0].pos1,
      gapBp:p.gap,
      reason:p.isPreferred
        ?'图谱标注偏好配对；两个酶在载体上各有唯一切点、插入片段无切点，按转录方向间距 ≤3000 bp；已优先排列并作为默认配对。'
        :'两个酶在载体上各有唯一切点、插入片段无切点，按环状最短弧间距 ≤3000 bp；方向已按转录方向标注，需按 MCS/图谱核对。'
    });
  }

  let tails=null;
  const tailNotes=[];
  const pairIn=data.pair||null;
  if(pairIn&&pairIn.seqF){
    const {pair:reqPair,orientationReversed:reqRev,reason}=selectEnzymePair(candidates,pairs,data.enzymePair,3000,{length:L,strand});
    let chosen=reqPair, reversed=reqRev, fbReason=reason;
    if(!chosen){
      if(pairs.length===0){
        // 没有任何有效酶对：tails 必须为 null，绝不硬取 candSorted[0]/[1] 凑一对。
        tailNotes.push('未找到满足载体唯一切点、插入片段无切点且间距 ≤3000 bp 的有效酶对，未生成自动加尾建议。');
      }else{
        // 指定酶对无效：回退到默认第一个有效酶对，并写明原因。
        const def=selectEnzymePair(candidates,pairs,null,3000,{length:L,strand});
        chosen=def.pair; reversed=def.orientationReversed;
        tailNotes.push((fbReason||'指定酶对未通过筛选。')+' 已回退到默认第一个有效酶对 '+chosen.fwd.name+'/'+chosen.rev.name+'。');
      }
    }
    if(chosen){
      const seqF=cleanDna(pairIn.seqF),seqR=cleanDna(pairIn.seqR||'');
      const protect=String(data.protect||'CG').toUpperCase();
      tails={
        protect,fwdEnzyme:chosen.fwd.name,fwdSite:chosen.fwd.site,revEnzyme:chosen.rev.name,revSite:chosen.rev.site,
        tailF:protect+chosen.fwd.site,tailR:protect+chosen.rev.site,
        fullF:(protect+chosen.fwd.site)+seqF,fullR:seqR?(protect+chosen.rev.site)+seqR:null,
        ...(reversed?{orientationReversed:true,note:'指定酶对的 fwd/rev 与载体转录方向顺序相反，已按转录方向重排；连接方向请按 MCS/图谱核对。'}:{}),
        notes:[
          '尾巴按合成方向给出：反向引物不再反向互补整条序列。',
          '带尾引物必须用全长（含尾巴）序列重新查二聚体/发夹。',
          '连接方向（正/反插入）、阅读框、MCS 顺序及保护碱基均需人工按载体图谱核对；本结果为代码逻辑推断，不代表已完成湿实验验证。',
          ...tailNotes
        ]
      };
    }
  }

  const notes=[
    '载体按环状分子扫描：序列首尾拼接后查找位点；跨原点的切点已标 wrap。',
    '插入片段按线性双链扫描，正反链均计入；切点位置为 1-based。',
    '终止密码子/起始密码子扫描仅对 CDS 有意义；非编码插入片段请忽略 insert.stops 等字段。',
    '候选酶 = 载体上恰好 1 个切点且插入片段 0 个切点；普通配对按环状最短弧间距 ≤3000 bp 排序，超出范围仅返回单酶列表。'
  ];
  if(v.cassette?.preferredPairs?.length)notes.push('图谱标注偏好配对：'+v.cassette.preferredPairs.join('、')+'；通过筛选的偏好对已优先排列并作为默认配对，未通过筛选的偏好对已忽略；自动配对结果仍需按 MCS 顺序与方向核对。');
  if(pairIn&&pairIn.seqF&&tails===null){
    notes.push(...tailNotes);
  }

  return {
    ok:true,
    vector:{id:v.id,name:v.name,length:v.length,groupLabel:v.groupLabel,subtypeLabel:v.subtypeLabel,summary:v.summary,features:v.features||[],sites:v.sites||[],cassette:v.cassette||null},
    insert,
    enzymes:enzymeRows.map(({name,site,vectorCuts,insertCuts,uniqueInVector,cutsInsert})=>({name,site,vectorCuts,insertCuts,uniqueInVector,cutsInsert})),
    candidates:candSorted.map(e=>({name:e.name,site:e.site,vectorPos:e.vectorSites[0].pos1,insertCuts:e.insertCuts})),
    pairs,tails,notes
  };
}

module.exports={design,check,specificity,vectorList,vectorScheme,
  _internal:{pairSpecificityHits,selectEnzymePair}};
