// Berechnungen ohne Lagerbuchungen oder Netzwerkzugriff.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FilamentInsightsCore=api})(globalThis,function(){
  'use strict';
  const positive=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
  const day=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?Date.parse(v+'T00:00:00Z')/86400000:NaN;
  const round=v=>Math.round((v+Number.EPSILON)*100)/100;
  function forecast(spools,jobs,plans,{today,days=30,key=s=>s.id,threshold=()=>150}){
    const end=day(today),period=Math.max(1,Math.min(365,Number(days)||30)),groups=new Map(),start=end-period+1;
    for(const s of spools){
      const id=key(s),unit=s.unit==='ml'?'ml':'g',k=id+'|'+unit;
      if(!groups.has(k))groups.set(k,{key:k,spool:s,unit,stock:0,used:0,planned:0,threshold:0,first:Infinity});
      const g=groups.get(k);g.stock+=positive(s.currentWeight);g.threshold=Math.max(g.threshold,positive(threshold(s)));
    }
    const byId=new Map(spools.map(s=>[s.id,key(s)+'|'+(s.unit==='ml'?'ml':'g')]));
    for(const j of jobs){
      const d=day(j.date),g=groups.get(byId.get(j.spoolId));
      if(!g||!Number.isFinite(d)||d<start||d>end)continue;
      const unit=j.unit==='ml'?'ml':'g';if(unit!==g.unit)continue;
      const q=positive(j.quantity??j.grams);if(q){g.used+=q;g.first=Math.min(g.first,d)}
    }
    for(const p of plans){
      if(p.draft)continue;
      for(const m of (Array.isArray(p.materials)&&p.materials.length?p.materials:[p])){
        const g=groups.get(byId.get(m.spoolId)),unit=(m.unit||p.unit)==='ml'?'ml':'g';
        if(g&&unit===g.unit)g.planned+=positive(m.quantity);
      }
    }
    return [...groups.values()].map(g=>{
      const observed=Number.isFinite(g.first)?Math.max(1,end-g.first+1):0,rate=observed?g.used/observed:0;
      return {...g,stock:round(g.stock),used:round(g.used),planned:round(g.planned),observed,rate,
        daysLeft:rate?Math.max(0,(g.stock-g.threshold)/rate):null,
        afterPlans:round(g.stock-g.planned)};
    });
  }
  function simulate(materials,printer,hours,rate){
    const h=positive(hours),material=materials.reduce((n,m)=>n+positive(m.quantity)*positive(m.price)/(positive(m.nominal)||1000),0);
    const machine=h*positive(printer?.hourlyCost),base=positive(printer?.averageWatts);
    const total=materials.reduce((n,m)=>n+positive(m.quantity),0);
    const watts=total?materials.reduce((n,m)=>{const type=String(m.type||'').toUpperCase().match(/^(PLA|PETG|TPU)\b/)?.[1];
      return n+(positive(printer?.materialWatts?.[type])||base)*positive(m.quantity)},0)/total:base;
    const energy=watts*h/1000*positive(rate);
    return {material:round(material),machine:round(machine),energy:round(energy),total:round(material+machine+energy),watts,
      energyKnown:watts>0&&positive(rate)>0};
  }
  function qualityRows(jobs){
    const map=new Map();
    for(const j of jobs){const id=j.printId||j.id;if(!id)continue;
      if(!map.has(id))map.set(id,{id,name:j.name||'Druckauftrag',date:j.date||'',printer:j.printerLabel||'',result:j.result,quality:j.quality||null});
      const row=map.get(id);if(j.result==='partial'&&row.result!=='failed')row.result='partial';if(j.result==='failed')row.result='failed';if(j.quality)row.quality=j.quality;
    }
    return [...map.values()].sort((a,b)=>b.date.localeCompare(a.date));
  }
  function qrId(text){
    try{
      const raw=String(text||'').trim();if(!raw||raw.length>2048)return '';
      let params;
      if(raw.startsWith('#'))params=new URLSearchParams(raw.slice(1));
      else {const url=new URL(raw);if(!['https:','http:','file:'].includes(url.protocol))return '';params=new URLSearchParams(url.hash.slice(1))}
      const id=params.get('rolle')||'';return /^[a-zA-Z0-9_-]{1,100}$/.test(id)?id:'';
    }catch{return ''}
  }
  function versionLabel(name){return String(name||'').match(/(?:^|[\s_.-])(v(?:ersion)?[\s_.-]*\d+(?:\.\d+)*|rev[\s_.-]*\d+)(?=$|[\s_.-])/i)?.[1]?.replace(/[ _-]/g,'')||''}
  return {positive,day,round,forecast,simulate,qualityRows,qrId,versionLabel};
});
