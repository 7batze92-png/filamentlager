// Lokale Rückgängig-Historie für ausdrücklich erfasste Änderungen.
(function(){
  'use strict';
  const core=window.FilamentPersonalCore,store='filamentlager-undo-v1';
  const labels={
    'filamentlager-v1':'Materialbestand','filamentlager-jobs-v1':'Druckverlauf',
    'filamentlager-planned-jobs-v1':'Geplante Drucke','filamentlager-projects-v1':'Projekte',
    'filamentlager-printers-v1':'Drucker','filamentlager-settings-v1':'Einstellungen',
    'filamentlager-drying-v1':'Trocknungen','filamentlager-shopping-v1':'Einkaufsliste',
    'filamentlager-price-offers-v1':'Preisangebote'
  };
  const read=k=>{try{return JSON.parse(localStorage.getItem(k))??undefined}catch{return undefined}};
  let history=read(store);if(!Array.isArray(history))history=[];
  let pending=new Map(),timer,available=true,ready=document.readyState!=='loading';
  document.addEventListener('DOMContentLoaded',()=>{ready=true},{once:true});
  function flush(){
    clearTimeout(timer);
    const changes=[];
    for(const [key,p] of pending){
      const before=p.before===undefined&&Array.isArray(p.after)?[]:p.before;
      const change=core.diff(before,p.after);
      if(change)changes.push({key,change});
    }
    pending.clear();
    if(!changes.length)return;
    history.unshift({id:crypto.randomUUID(),at:new Date().toISOString(),changes});
    history=history.slice(0,20);
    while(history.length&&JSON.stringify(history).length>180000)history.pop();
    try{localStorage.setItem(store,JSON.stringify(history));available=true}catch{
      available=false;try{localStorage.removeItem(store)}catch{}
    }
    window.dispatchEvent(new Event('filament-journal-change'));
  }
  function write(key,value){
    const before=read(key);
    localStorage.setItem(key,JSON.stringify(value));
    if(!ready||!Object.hasOwn(labels,key)||core.equal(before,value))return;
    if(!pending.has(key))pending.set(key,{before,after:core.copy(value)});
    else pending.get(key).after=core.copy(value);
    clearTimeout(timer);timer=setTimeout(flush,0);
  }
  function undo(id){
    flush();const entry=history.find(x=>x.id===id);
    if(!entry)return 'Änderung nicht mehr vorhanden.';
    const writes=[];
    for(const item of entry.changes){
      if(!Object.hasOwn(labels,item.key))return 'Unbekannter Datensatz.';
      const result=core.reverse(read(item.key),item.change);
      if(!result)return 'Die betroffenen Daten wurden inzwischen verändert. Rückgängig ist dafür nicht mehr sicher.';
      writes.push({key:item.key,old:localStorage.getItem(item.key),value:result.value});
    }
    try{
      for(const w of writes)w.value===undefined?localStorage.removeItem(w.key):localStorage.setItem(w.key,JSON.stringify(w.value));
      const next=history.filter(x=>x.id!==id);localStorage.setItem(store,JSON.stringify(next));history=next;
    }catch{
      for(const w of writes){try{w.old===null?localStorage.removeItem(w.key):localStorage.setItem(w.key,w.old)}catch{}}
      return 'Rückgängig konnte nicht gespeichert werden.';
    }
    return '';
  }
  window.addEventListener('storage',e=>{
    if(e.key!==store)return;
    try{const next=JSON.parse(e.newValue||'[]');if(Array.isArray(next))history=next}catch{}
  });
  window.FilamentJournal={write,flush,undo,labels,entries:()=>{flush();return core.copy(history)},available:()=>available};
})();
