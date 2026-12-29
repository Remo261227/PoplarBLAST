'use strict';
const {app,BrowserWindow,dialog,clipboard,ipcMain,shell,Menu,screen}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {Blast,needRuntime}=require('./engine.cjs');
const {diagnose}=require('./diagnostic.cjs');
const html=path.join(__dirname,'ui','index.html');
const title='PoplarBLAST 杨树 BLAST';
const version=require('./package.json').version;
const publicRuntime='https://learn.microsoft.com/zh-cn/cpp/windows/latest-supported-vc-redist?view=msvc-170';
const dataRoot=path.resolve(__dirname,'..');
function libraryDir(){
 return path.join(process.env.LOCALAPPDATA||app.getPath('userData'),'PoplarBLAST','Databases');
}
function settingsFile(){
 if(process.env.POPLARBLAST_SETTINGS_PATH)return process.env.POPLARBLAST_SETTINGS_PATH;
 return path.join(process.env.LOCALAPPDATA||app.getPath('userData'),'PoplarBLAST','settings.json');
}
function readSettings(){
 try{const x=JSON.parse(fs.readFileSync(settingsFile(),'utf8'));return x&&typeof x==='object'?x:{}}catch{return {}}
}
function writeSettings(patch){
 const file=settingsFile(),dir=path.dirname(file);
 fs.mkdirSync(dir,{recursive:true});
 const next={...readSettings(),...patch};
 const tmp=file+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(next,null,2),'utf8');
 fs.renameSync(tmp,file);
 return next;
}
function runtimeReady(engine){
 if(process.platform!=='win32')return true;
 const sys=path.join(process.env.SystemRoot||'C:\\Windows','System32');
 return ['msvcp140.dll','vcruntime140.dll','vcruntime140_1.dll'].every(lib=>[sys,engine.bin].some(dir=>fs.existsSync(path.join(dir,lib))));
}
function launch(engine){
 const size=screen.getPrimaryDisplay().workAreaSize;
 const win=new BrowserWindow({
   title:title+' '+version,width:Math.min(1340,size.width-24),height:Math.min(890,size.height-20),
   minWidth:Math.min(890,size.width),minHeight:Math.min(620,size.height),
   backgroundColor:'#f4f7f4',show:false,autoHideMenuBar:true,
   icon:path.join(__dirname,process.platform==='win32'?'leaf.ico':'leaf.png'),
   webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,
    sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,
    spellcheck:false,devTools:false,partition:'poplar-local'}
 });
 Menu.setApplicationMenu(null);
 const wc=win.webContents;
 wc.setWindowOpenHandler(()=>({action:'deny'}));
 wc.on('will-navigate',event=>event.preventDefault());
 wc.session.setPermissionRequestHandler((_,__,cb)=>cb(false));
 wc.session.setPermissionCheckHandler(()=>false);
 wc.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,cb)=>cb({cancel:true}));
 const post=(event,data={})=>{if(!wc.isDestroyed())wc.send('poplar:response',{...data,event})};
 const showFile=async(db)=>{
   const opts={title:db?'选择参考 FASTA 文件':'选择查询序列',properties:['openFile','dontAddToRecent'],
     filters:[{name:db?'FASTA 或 GZIP':'FASTA 或 UTF-8 文本',extensions:['fa','fasta','fna','faa','fas','ffn','pep','txt',...(db?['gz']:[])]},{name:'所有文件',extensions:['*']}]};
   const {canceled,filePaths}=await dialog.showOpenDialog(win,opts);
   return canceled?null:filePaths[0];
 };
 let job=null,regionJob=null;
 const run=async(event,fn,quiet=false)=>{
  if(job)throw new Error('请等当前任务完成。');
  const ticket=job=new AbortController();
  if(!quiet&&event!=='testEnd')post('busy',{kind:event});
  try{
   const value=await fn(ticket.signal);
   post(event,value);
  }finally{if(job===ticket)job=null}
 };
 const quickOps=new Set(['ready','suggest','lookup','lookupMany','domains','cas9check','template','primerCheck','vectors','vectorScheme','heatmap','datasets','topHeatmapGenes','introAck','runtime','save','saveImage','copy','show']);
  const handle=async(op,d)=>{
   if(op==='cancel'){job?.abort();return}
   if(op==='extractRegion'){
    if(!runtimeReady(engine))throw new Error(needRuntime+' 点击「自检」查看下载入口。');
    if(regionJob)throw new Error('请等当前区段提取完成。');
    regionJob=new AbortController();
    try{post(op,{reqId:d.reqId,...await engine.extractRegion(d,regionJob.signal)})}
    finally{regionJob=null}
    return;
   }
   if(job&&!quickOps.has(op))return;
   switch(op){
    case 'ready':
      post('ready',{appVersion:version,blastVersion:'2.17.0+',databases:engine.list(),introSeen:readSettings().introSeen===true});
      try{engine.check()}catch(e){post('error',{message:e.message});return}
      if(!runtimeReady(engine))post('error',{message:needRuntime+' 请点右上角「自检」查看下载入口。'});
      return;
    case 'introAck':{
      try{writeSettings({introSeen:true,introSeenAt:new Date().toISOString()});post('introAck',{reqId:d.reqId,ok:true})}
      catch(e){post('introAck',{reqId:d.reqId,ok:false,error:'写入首次使用标记失败：'+e.message})}
      return;
    }
    case 'suggest':
      post('suggest',{reqId:d.reqId,...engine.suggest(d.raw)});return;
    case 'lookup':
      post('lookup',{reqId:d.reqId,...engine.lookup(d.query)});return;
    case 'lookupMany':
      post('lookupMany',{reqId:d.reqId,...engine.lookupMany(d.queries)});return;
    case 'domains':
      post('domains',{reqId:d.reqId,...engine.domains(d)});return;
    case 'cas9check':
      post('cas9check',{reqId:d.reqId,...engine.cas9Check(d.seq)});return;
    case 'template':
      post('template',{reqId:d.reqId,...await engine.template(d)});return;
    case 'primerCheck':
      post('primerCheck',{reqId:d.reqId,...await engine.primerCheck(d)});return;
    case 'vectors':
      post('vectors',{reqId:d.reqId,...await engine.vectors()});return;
    case 'vectorScheme':
      post('vectorScheme',{reqId:d.reqId,...await engine.vectorScheme(d)});return;
    case 'heatmap':
      post('heatmap',{reqId:d.reqId,...engine.heatmap(d)});return;
    case 'datasets':
      post('datasets',{reqId:d.reqId,...engine.datasets()});return;
    case 'topHeatmapGenes':
      post('topHeatmapGenes',{reqId:d.reqId,...engine.topHeatmapGenes(d)});return;
    case 'runtime':
      await shell.openExternal(publicRuntime);return;
    case 'test':
      if(!runtimeReady(engine)){post('testEnd',{message:needRuntime,ok:false,runtime:true});return}
      await run('testEnd',signal=>diagnose(engine,signal,message=>post('testStep',{message})));return;
    case 'file':{
      const file=await showFile(false);
      if(!file)return;
      const info=await fs.promises.stat(file);
      if(info.size>3145728)throw new Error('请导入 3 MB 以内的查询文本，大型参考文件请用「添加库」。');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await fs.promises.readFile(file));
      post('file',{text,file:path.basename(file)});return;
    }
    case 'save':{
      if(typeof d.text!=='string'||typeof d.file!=='string'||!/\.(tsv|fna|faa)$/i.test(d.file))return;
      const name=path.basename(d.file).replace(/[<>:"|?*\x00-\x1f]/g,'_');
      const {canceled,filePath}=await dialog.showSaveDialog(win,{title:'保存比对结果',defaultPath:name,filters:[{name:'导出文件',extensions:[path.extname(name).slice(1)]}]});
      if(canceled||!filePath)return;
      await fs.promises.writeFile(filePath,d.text,'utf8');
      post('toast',{message:'已保存 '+path.basename(filePath)});return;
    }
    case 'saveImage':{
      if(typeof d.dataUrl!=='string'||typeof d.file!=='string')return;
      const m=d.dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
      if(!m)return;
      const name=path.basename(d.file).replace(/[<>:"|?*\x00-\x1f]/g,'_');
      const {canceled,filePath}=await dialog.showSaveDialog(win,{title:'保存热图 PNG',defaultPath:name.endsWith('.png')?name:name+'.png',filters:[{name:'PNG 图片',extensions:['png']}]});
      if(canceled||!filePath)return;
      const buf=Buffer.from(m[1],'base64');
      if(buf.length>30*1024*1024)throw new Error('图片过大，请减小热图尺寸。');
      await fs.promises.writeFile(filePath,buf);
      post('toast',{message:'已保存 '+path.basename(filePath)});return;
    }
    case 'copy':if(typeof d.text==='string'){clipboard.writeText(d.text);post('toast',{message:'已复制到剪贴板'})}return;
    case 'show':if(engine.list().some(db=>db.key===d.key))shell.showItemInFolder(engine.target(d.key).dir);return;
   }
   if(!runtimeReady(engine))throw new Error(needRuntime+' 点击「自检」查看下载入口。');
   if(op==='search')await run('results',signal=>engine.search(d,signal));
   if(op==='searchPair')await run('pair',signal=>engine.searchPair(d,signal));
   if(op==='cas9')await run('cas9',signal=>engine.cas9(d,signal));
   if(op==='extract')await run('sequence',signal=>engine.extract(d,signal));
   if(op==='primerDesign')await run('primerDesign',signal=>engine.primerDesign(d,signal),true);
   if(op==='primerSpecificity')await run('primerSpecificity',signal=>engine.primerSpecificity(d,signal),true);
   if(op==='homolog')await run('homolog',signal=>engine.homolog(d,signal),true);
   if(op==='add'){
    const file=await showFile(true);
    if(file)await run('added',signal=>engine.add(file,d.prot===true,d.name,signal));
   }
 };
 const responseOps=new Set(['suggest','lookup','lookupMany','extractRegion','template','primerCheck','vectors','vectorScheme','heatmap','datasets','topHeatmapGenes','introAck']);
 const longOps=new Set(['primerDesign','primerSpecificity','homolog']);
 const receive=(event,op,data)=>{
   if(event.sender!==wc||event.senderFrame!==wc.mainFrame||event.senderFrame.url!==pathToFileURL(html).href)return;
   handle(op,data||{}).catch(e=>{
    const message=e.message||String(e);
    if(responseOps.has(op))post(op,{reqId:data?.reqId,ok:false,error:message});
    else if(longOps.has(op))post(op+'Error',{message,ok:false,runtime:!!e.runtime});
    else post(op==='test'?'testEnd':'error',{message,ok:false,runtime:!!e.runtime});
   });
 };
 ipcMain.on('poplar:action',receive);
 win.on('closed',()=>{job?.abort();regionJob?.abort();ipcMain.removeListener('poplar:action',receive)});
 win.once('ready-to-show',()=>win.show());
 wc.on('did-fail-load',(_,code,reason)=>{dialog.showErrorBox(title,'页面加载失败。请完整解压软件。\n'+code+' '+reason)});
 win.loadFile(html);
 return win;
}
function start(){
 app.setName(title);
 if(process.platform==='win32')app.setAppUserModelId('PoplarBLAST.Desktop');
 app.whenReady().then(()=>{
   const engine=new Blast({bin:path.join(dataRoot,'engine'),refs:path.join(dataRoot,'db'),library:libraryDir()});
   launch(engine);
 }).catch(e=>{dialog.showErrorBox(title,e.message);app.quit()});
 app.on('window-all-closed',()=>app.quit());
}

module.exports={launch,start};
