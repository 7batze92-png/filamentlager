// Einkaufsempfehlungen ohne Buchungen oder Bestellungen.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FilamentProCore=api})(globalThis,function(){
  'use strict';
  const pos=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
  const round=v=>Math.round(v*10)/10;
  function recommend(spools,jobs,plans,shopping,options){
    const {today,key,threshold,forecast,horizon=30,history=30}=options;
    const end=forecast.day(today)+horizon,byId=new Map(spools.map(s=>[s.id,s]));
    const groups=forecast.forecast(spools,jobs,[],{today,days:history,key,threshold});
    const demand=new Map(),incoming=new Map();
    for(const p of plans){
      if(p.draft||p.date&&forecast.day(p.date)>end)continue;
      for(const m of Array.isArray(p.materials)&&p.materials.length?p.materials:[p]){
        const s=byId.get(m.spoolId||p.spoolId);if(!s)continue;
        const unit=(m.unit||p.unit||s.unit)==='ml'?'ml':'g';if(unit!==(s.unit==='ml'?'ml':'g'))continue;
        const k=key(s)+'|'+unit;demand.set(k,(demand.get(k)||0)+pos(m.quantity??p.quantity));
      }
    }
    for(const e of shopping){
      if(!e.productKey||e.hidden&&!e.ordered)continue;
      const g=groups.find(x=>key(x.spool)===e.productKey);if(!g)continue;
      const unit=e.material?.unit||g.unit;if(unit!==g.unit)continue;
      const size=pos(e.material?.nominalWeight)||pos(g.spool.nominalWeight)||1000;
      incoming.set(g.key,(incoming.get(g.key)||0)+Math.max(1,Math.floor(pos(e.packages)||1))*size);
    }
    return groups.map(g=>{
      const nominal=pos(g.spool.nominalWeight)||1000,planned=demand.get(g.key)||0,ordered=incoming.get(g.key)||0;
      const predicted=g.rate*horizon,need=Math.max(planned,predicted);
      const target=g.stock<=g.threshold?Math.max(nominal,g.threshold+need):g.threshold+need;
      const missing=Math.max(0,target-g.stock-ordered),packages=Math.min(999,Math.ceil((missing-0.000001)/nominal));
      return {...g,productKey:key(g.spool),nominal,planned:round(planned),incoming:round(ordered),
        predicted:round(predicted),target:round(target),missing:round(missing),packages:Math.max(0,packages)};
    }).filter(g=>g.packages>0).sort((a,b)=>(a.stock-a.threshold)-(b.stock-b.threshold)||b.packages-a.packages);
  }
  return {recommend};
});
