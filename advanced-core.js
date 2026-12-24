(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FilamentAdvancedCore=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const num=v=>Math.max(0,Number(v)||0), round=v=>Math.round((v+Number.EPSILON)*10)/10;
  const cents=v=>Math.round((v+Number.EPSILON)*100)/100;
  const causes={adhesion:'Haftung am Druckbett',warping:'Warping / Verzug',support:'Stützstrukturen',layer:'Schichthaftung',extrusion:'Extrusion / Verstopfung',stringing:'Stringing',dimension:'Maßabweichung',power:'Strom / Abbruch',resin:'Resin / Belichtung',other:'Sonstiges'};
  function allocate(demands,spools,key){
    const wanted=new Map(),used=new Map(),missing=[];
    for(const d of demands){const q=round(num(d.quantity));if(q>0)wanted.set(d.spoolId,round((wanted.get(d.spoolId)||0)+q))}
    const byId=new Map(spools.map(s=>[s.id,s]));
    const free=s=>Math.max(0,round(num(s.currentWeight)-(used.get(s.id)||0)));
    const take=(s,q)=>{const n=Math.min(free(s),q);if(n>0)used.set(s.id,round((used.get(s.id)||0)+n));return round(q-n)};
    const rest=[];
    for(const [id,q] of wanted){const s=byId.get(id);if(!s){missing.push({spoolId:id,quantity:q});continue}const left=take(s,q);if(left>0)rest.push([s,left])}
    const opened=s=>s.opened===true||(s.opened==null&&Boolean(s.openedAt));
    for(const [s,q] of rest){let left=q;const others=spools.filter(x=>x.id!==s.id&&key(x)===key(s)).sort((a,b)=>Number(opened(b))-Number(opened(a))||String(a.purchaseDate||'9999').localeCompare(String(b.purchaseDate||'9999'))||String(a.id).localeCompare(String(b.id)));
      for(const other of others){left=take(other,left);if(!left)break}if(left>0)missing.push({spoolId:s.id,quantity:left})}
    return {allocations:[...used].map(([spoolId,quantity])=>({spoolId,quantity})),missing};
  }
  function details(raw={}){
    const pieces=Math.max(1,Math.floor(num(raw.pieces)||1)),postMinutes=num(raw.postMinutes),hourlyRate=num(raw.hourlyRate);
    const measurements=(Array.isArray(raw.measurements)?raw.measurements:[]).filter(m=>m&&String(m.name||'').trim()&&m.nominal!==''&&m.actual!==''&&Number.isFinite(Number(m.nominal))&&Number.isFinite(Number(m.actual))).map(m=>({name:String(m.name).trim().slice(0,80),nominal:Number(m.nominal),actual:Number(m.actual),tolerance:num(m.tolerance)}));
    return {pieces,postMinutes,hourlyRate,postCost:cents(postMinutes*hourlyRate/60),causes:[...new Set((Array.isArray(raw.causes)?raw.causes:[]).filter(c=>Object.hasOwn(causes,c)))],measurements};
  }
  function groupDetails(group,raw,baseline){const d=details(raw);for(const j of group){delete j.advanced;delete j.planBaseline}
    if(group.length){group[0].advanced=d;group[0].cost=(Number(group[0].cost)||0)+d.postCost;if(baseline)group[0].planBaseline=baseline}
    return d;
  }
  function groupSummary(group){const first=group[0]||{},d=details(first.advanced),units={};let cost=0,known=true;
    for(const j of group){const unit=j.unit==='ml'?'ml':'g';units[unit]=round((units[unit]||0)+num(j.quantity??j.grams));if(j.cost==null||!Number.isFinite(Number(j.cost)))known=false;else cost+=Number(j.cost)}
    return {details:d,units,cost:known?cost:null,perPiece:known?cost/d.pieces:null,durationHours:num(first.durationHours),baseline:first.planBaseline||null};
  }
  function delta(actual,planned){if(actual==null||planned==null||!Number.isFinite(Number(actual))||!Number.isFinite(Number(planned)))return null;return Number(actual)-Number(planned)}
  function measurement(m){const deviation=Number(m.actual)-Number(m.nominal);return {...m,deviation,within:Math.abs(deviation)<=num(m.tolerance)+1e-9}}
  return {num,round,cents,causes,allocate,details,groupDetails,groupSummary,delta,measurement};
});
