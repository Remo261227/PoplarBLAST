'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const commands=new Set(['ready','file','add','search','searchPair','extract','save','copy','show','cancel','test','runtime','lookup','domains','cas9check','cas9']);
contextBridge.exposeInMainWorld('poplar',{
  send(op,data){if(commands.has(op))ipcRenderer.send('poplar:action',op,data)},
  listen(handler){ipcRenderer.on('poplar:response',(_,msg)=>handler(msg))}
});
