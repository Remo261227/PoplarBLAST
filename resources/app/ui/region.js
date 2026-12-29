'use strict';
(() => {
 const get=id=>document.getElementById('region'+id);
 const form=get('Form'), status=get('Status'), result=get('Result');
 let serial=0, pending=null, current=null;
 const clear=()=>{current=null;result.hidden=true;get('Fasta').value='';status.textContent=''};
 const refresh=()=>{
  const entries=chromosomes[get('Ref').value]||[];
  get('Chromosomes').replaceChildren(...entries.map(([, , ,name,id])=>{
   const item=document.createElement('option');item.value=name;item.label=id;return item;
  }));
  get('Id').placeholder=entries.length?`${entries[0][3]} 或 ${entries[0][4]}`:'';
 };
 refresh();
 get('Ref').addEventListener('change',()=>{get('Id').value='';refresh()});
 form.addEventListener('input',clear);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(pending!==null)return;
  clear();
  const key=get('Ref').value, rawId=get('Id').value.trim();
  const match=(chromosomes[key]||[]).find(([, , ,name,id])=>[name,id].some(value=>value.toLowerCase()===rawId.toLowerCase()));
  const lo=Number(get('Start').value), hi=Number(get('End').value);
  if(lo>hi){status.textContent='起点不得大于终点；提取负链时请选择负链，不要交换坐标。';return}
  pending=++serial;
  for(const control of form.elements)control.disabled=true;
  status.textContent='正在提取…';
  window.poplar.send('extractRegion',{reqId:pending,key,id:match?.[4]||rawId,lo,hi,strand:get('Strand').value});
 });
 window.poplar.listen(data=>{
  if(data.event!=='extractRegion'||pending===null||data.reqId!==pending)return;
  pending=null;
  for(const control of form.elements)control.disabled=false;
  if(!data.ok){status.textContent=data.error||'提取失败。';return}
  current=data;
  const truncated=data.fasta.length>10000;
  get('Fasta').value=truncated?data.fasta.slice(0,10000)+'\n…（完整序列可复制或保存）':data.fasta;
  status.textContent=`${data.reference} · ${data.id}:${data.lo}–${data.hi} (${data.strand}) · ${data.bp.toLocaleString()} bp${truncated?'（仅显示预览）':''}`;
  result.hidden=false;
 });
 get('Copy').onclick=()=>{if(current)window.poplar.send('copy',{text:current.fasta})};
 get('Save').onclick=()=>{
  if(!current)return;
  const {key,id,lo,hi,strand,fasta}=current;
  const safeId=id.replace(/[^a-z0-9_.-]/gi,'_').slice(0,80);
  window.poplar.send('save',{text:fasta,file:`${key}_${safeId}_${lo}-${hi}_${strand==='-'?'minus':'plus'}.fna`});
 };
})();
