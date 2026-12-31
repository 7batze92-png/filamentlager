// Kleine, testbare Hilfsfunktionen für persönliche Werkzeuge.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FilamentPersonalCore=api})(globalThis,function(){
  'use strict';
  const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
  const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v)??'undefined';
  const equal=(a,b)=>canonical(a)===canonical(b);
  const keyed=a=>Array.isArray(a)&&a.every(x=>x&&typeof x==='object'&&typeof x.id==='string'&&x.id)&&new Set(a.map(x=>x.id)).size===a.length;
  function diff(before,after){
    if(equal(before,after))return null;
    if(keyed(before)&&keyed(after)){
      const b=new Map(before.map((x,i)=>[x.id,{value:x,index:i}])),a=new Map(after.map((x,i)=>[x.id,{value:x,index:i}]));
      const oldOrder=[...b.keys()].filter(id=>a.has(id)),newOrder=[...a.keys()].filter(id=>b.has(id));
      if(!equal(oldOrder,newOrder))return {type:'value',before:copy(before),after:copy(after)};
      return {type:'records',changes:[...new Set([...b.keys(),...a.keys()])].filter(id=>!equal(b.get(id)?.value,a.get(id)?.value)).map(id=>({id,before:b.get(id),after:a.get(id)}))};
    }
    return {type:'value',before:copy(before),after:copy(after)};
  }
  function reverse(current,change){
    if(change.type==='value')return equal(current,change.after)?{value:copy(change.before)}:null;
    if(!keyed(current))return null;
    const result=copy(current);
    for(const c of change.changes){
      const index=result.findIndex(x=>x.id===c.id);
      if(!equal(index<0?undefined:result[index],c.after?.value))return null;
      if(index>=0)result.splice(index,1);
    }
    for(const c of [...change.changes].filter(x=>x.before).sort((a,b)=>a.before.index-b.before.index)){
      result.splice(Math.min(c.before.index,result.length),0,copy(c.before.value));
    }
    return {value:result};
  }
  function comparison(jobs,spools){
    const groups=new Map();
    for(const job of jobs){
      const spool=spools.find(s=>s.id===job.spoolId);
      const label=spool?[spool.brand,spool.type].filter(Boolean).join(' · '):(job.spoolLabel||'Unbekanntes Material');
      const unit=job.unit==='ml'?'ml':'g',key=label+'|'+unit;
      if(!groups.has(key))groups.set(key,{label,unit,prints:new Set(),failed:new Set(),partial:new Set(),quantity:0,cost:0,costKnown:false,knownQuantity:0});
      const g=groups.get(key),id=job.printId||job.id;if(!id)continue;
      g.prints.add(id);if(job.result==='failed')g.failed.add(id);if(job.result==='partial')g.partial.add(id);
      g.quantity+=Math.max(0,Number(job.quantity??job.grams)||0);
      const cost=job.materialCost??(job.cost!=null?Math.max(0,Number(job.cost)-(Number(job.machineCost)||0)-(Number(job.electricityCost)||0)):null);
      if(cost!=null&&Number.isFinite(Number(cost))){g.cost+=Number(cost);g.costKnown=true;g.knownQuantity+=Math.max(0,Number(job.quantity??job.grams)||0)}
    }
    return [...groups.values()].map(g=>({...g,prints:g.prints.size,failed:g.failed.size,partial:g.partial.size,success:g.prints.size-g.failed.size-g.partial.size}));
  }
  return {copy,equal,diff,reverse,comparison};
});
