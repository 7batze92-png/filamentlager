(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FilamentOutcomeCore=api})(globalThis,function(){
  'use strict';
  const processes={success:'Vollständig gedruckt',partial:'Teilweise gedruckt',failed:'Druck fehlgeschlagen'};
  const integer=v=>v===null||v===undefined||v===''?null:Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
  function assess(total,usable,conditional){
    total=integer(total);usable=integer(usable);conditional=integer(conditional);
    if(!total||usable===null||conditional===null||usable+conditional>total)return null;
    return {total,usable,conditional,unusable:total-usable-conditional};
  }
  function mode(a){
    if(!a)return 'unknown';
    const v=assess(a.total,a.usable,a.conditional);if(!v)return 'unknown';
    if(v.usable===v.total)return 'all';
    if(v.conditional===v.total)return 'conditional';
    if(!v.usable&&!v.conditional)return 'none';
    return 'mixed';
  }
  function summarize(jobs){
    const groups=new Map();
    for(const j of jobs){const id=j.printId||j.id;if(!id)continue;if(!groups.has(id))groups.set(id,j)}
    const result={success:0,partial:0,failed:0,unrated:0,usable:0,conditional:0,unusable:0,assessed:0};
    for(const j of groups.values()){
      if(Object.hasOwn(processes,j.result))result[j.result]++;else result.unrated++;
      const a=j.outcome&&assess(j.outcome.total,j.outcome.usable,j.outcome.conditional);
      if(a){result.assessed++;result.usable+=a.usable;result.conditional+=a.conditional;result.unusable+=a.unusable}
    }
    return result;
  }
  return {processes,assess,mode,summarize};
});
