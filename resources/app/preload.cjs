'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const commands=new Set(['ready','file','add','search','searchPair','extract','save','saveImage','copy','show','cancel','test','runtime','lookup','domains','cas9check','cas9',
 'suggest','lookupMany','extractRegion','template','primerDesign','primerSpecificity','primerCheck','vectors','vectorScheme','homolog','heatmap','datasets','topHeatmapGenes','introAck']);
contextBridge.exposeInMainWorld('poplar',{
  send(op,data){if(commands.has(op))ipcRenderer.send('poplar:action',op,data)},
  listen(handler){ipcRenderer.on('poplar:response',(_,msg)=>handler(msg))}
});
