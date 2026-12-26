'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const commands=new Set(['ready','file','add','search','extract','save','copy','show','cancel','test','runtime']);
contextBridge.exposeInMainWorld('poplar',{
  send(op,data){if(commands.has(op))ipcRenderer.send('poplar:action',op,data)},
  listen(handler){ipcRenderer.on('poplar:response',(_,msg)=>handler(msg))}
});
