// Statistikansicht aus dem vorhandenen Druckverlauf. Lagerdaten bleiben unverändert.
window.createStatisticsUI = function (ctx) {
  const { getJobs, jobType, jobUnit, jobQuantity, jobSpoolLabel, amount, money, esc, localToday, renderPrinters }=ctx;
  const el=id=>document.getElementById(id);
  const tabs=[...document.querySelectorAll('[data-stat-tab]')];
  const period=el('statsPeriod');
  const known=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))&&Number(n)>=0;
  const number=n=>known(n)?Number(n):0;
  const percent=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1})+' %';
  const printKey=(j,i)=>j.printId||j.id||'row:'+i;
  let activeTab='overview';
  function activate(tab,focus=false) {
    if(!tabs.some(t=>t.dataset.statTab===tab)) return;
    activeTab=tab;
    for(const t of tabs) {
      const selected=t.dataset.statTab===tab;
      t.setAttribute('aria-selected',String(selected)); t.tabIndex=selected?0:-1;
      el(t.getAttribute('aria-controls')).hidden=!selected;
      if(selected&&focus)t.focus();
    }
  }
  for(const [i,t] of tabs.entries()) {
    t.addEventListener('click',()=>activate(t.dataset.statTab));
    t.addEventListener('keydown',e=>{
      let next;
      if(e.key==='ArrowRight')next=(i+1)%tabs.length;
      else if(e.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;
      else if(e.key==='Home')next=0;
      else if(e.key==='End')next=tabs.length-1;
      else return;
      e.preventDefault();activate(tabs[next].dataset.statTab,true);
    });
  }
  el('statsTabs').addEventListener('click',e=>{
    const b=e.target.closest('[data-open-stats-tab]');
    if(b) activate(b.dataset.openStatsTab,true);
  });
  el('statsOverview').addEventListener('click',e=>{
    const b=e.target.closest('[data-open-stats-tab]');
    if(b) activate(b.dataset.openStatsTab,true);
  });
  function selectJobs() {
    const all=getJobs(), days=Number(period.value);
    if(!days)return {jobs:all,undated:0};
    const today=localToday(), end=Date.parse(today+'T00:00:00Z'), start=end-(days-1)*86400000;
    let undated=0;
    const jobs=all.filter(j=>{
      const date=String(j.date||'').slice(0,10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) {undated++;return false;}
      const time=Date.parse(date+'T00:00:00Z');
      if(!Number.isFinite(time)){undated++;return false;}
      return time>=start&&time<=end;
    });
    return {jobs,undated};
  }
  function group(jobs) {
    const types=new Map(), spools=new Map(), quantities=new Map(), prints=new Map();
    let total=0,material=0,machine=0,electricity=0,post=0,unallocated=0,missingCost=0,inconsistent=false;
    const components={material:false,machine:false,electricity:false,post:false};
    jobs.forEach((j,i)=>{
      const unit=jobUnit(j), q=jobQuantity(j), key=printKey(j,i);
      const previous=prints.get(key);
      prints.set(key,previous==='failed'||j.result==='failed'?'failed':previous==='partial'||j.result==='partial'?'partial':'success');
      quantities.set(unit,(quantities.get(unit)||0)+q);
      const type=jobType(j), typeKey=type+'|'+unit, label=jobSpoolLabel(j);
      const spoolKey=(j.spoolId||label)+'|'+unit;
      const add=(map,k,name)=>{
        const row=map.get(k)||{label:name,unit,quantity:0,cost:0,missing:0,prints:new Set()};
        row.quantity+=q;row.prints.add(key);
        if(known(j.cost))row.cost+=Number(j.cost);else row.missing++;
        map.set(k,row);
      };
      add(types,typeKey,type);add(spools,spoolKey,label);
      const m=number(j.materialCost), p=number(j.machineCost), e=number(j.electricityCost);
      components.material ||= known(j.materialCost);
      components.machine ||= known(j.machineCost);
      components.electricity ||= known(j.electricityCost);
      const a=number(j.advanced?.postCost);components.post ||= known(j.advanced?.postCost);
      const hasComponents=known(j.materialCost)||known(j.machineCost)||known(j.electricityCost);
      const cost=known(j.cost)?Number(j.cost):(hasComponents?m+p+e:0);
      if(!known(j.cost))missingCost++;
      total+=cost;material+=m;machine+=p;electricity+=e;post+=a;
      if(cost+0.02<m+p+e+a)inconsistent=true;
      unallocated+=Math.max(0,cost-m-p-e-a);
    });
    return {types:[...types.values()],spools:[...spools.values()],quantities,prints,
      failed:[...prints.values()].filter(v=>v==='failed').length,partial:[...prints.values()].filter(v=>v==='partial').length,total,material,machine,electricity,post,unallocated,missingCost,inconsistent,components};
  }
  const units=['g','ml'];
  const empty=message=>'<div class="stats-empty">'+esc(message)+'</div>';
  function materialRows(rows,limit=Infinity) {
    return units.map(unit=>{
      const all=rows.filter(r=>r.unit===unit).sort((a,b)=>b.quantity-a.quantity||a.label.localeCompare(b.label,'de'));
      if(!all.length)return '';
      const total=all.reduce((s,r)=>s+r.quantity,0);
      return '<div class="stats-unit-group"><h4>'+(unit==='g'?'Masse · Gramm':'Volumen · Milliliter')+'</h4>'+
        all.slice(0,limit).map(r=>{
          const share=total?Math.min(100,100*r.quantity/total):0;
          return '<div class="stats-material-row"><div class="stats-row-head"><strong>'+esc(r.label)+'</strong><b>'+amount(r.quantity,unit)+'</b></div>'+
            '<div class="stats-track" aria-hidden="true"><span style="width:'+share+'%"></span></div>'+
            (limit===Infinity?'<small>'+percent(share)+' · '+r.prints.size+' '+(r.prints.size===1?'Auftrag':'Aufträge')+
              ' · '+(r.missing?'Kosten unvollständig':money(r.cost)+' Gesamtkosten')+'</small>':'')+'</div>';
        }).join('')+(all.length>limit?'<small class="stats-more-note">Weitere '+(all.length-limit)+' Materialarten</small>':'')+'</div>';
    }).join('')||empty('Noch keine Materialverbräuche im gewählten Zeitraum.');
  }
  function costBreakdown(d) {
    if(!d.prints.size)return empty('Noch keine Kosten im gewählten Zeitraum.');
    const parts=[['Material',d.material,'material'],['Maschine',d.machine,'machine'],
      ['Strom',d.electricity,'energy'],['Nacharbeit',d.post,'post'],['Nicht aufgeteilt',d.unallocated,'unknown']];
    const bar=!d.inconsistent&&d.total>0?'<div class="stats-cost-bar" aria-hidden="true">'+parts.map(([,v,c])=>
      '<span class="'+c+'" style="width:'+Math.min(100,100*v/d.total)+'%"></span>').join('')+'</div>':'';
    return bar+'<div class="stats-cost-list">'+parts.filter((p,i)=>i<3||p[1]>0).map(([label,v,c])=>
      '<div><span><i class="stats-dot '+c+'"></i>'+label+'</span><strong>'+((c!=='unknown'&&!d.components[c==='energy'?'electricity':c])?'—':money(v))+'</strong></div>').join('')+'</div>'+
      (d.inconsistent?'<p class="stats-note">Einige Kostenanteile übersteigen die erfassten Gesamtkosten.</p>':'')+
      (d.missingCost?'<p class="stats-note">Bei '+d.missingCost+' Materialeinträgen fehlen Gesamtkosten. Die Summe ist unvollständig.</p>':'');
  }
  function render() {
    const {jobs,undated}=selectJobs(), d=group(jobs), n=d.prints.size;
    const wasteEl=el('statsWaste');
    if(wasteEl) {
      const waste=FilamentProjectWorkflow.wasteSummary(jobs);
      wasteEl.innerHTML=jobs.some(j=>j.waste) ? units.map(unit=>{
        const row=waste[unit], total=FilamentProjectWorkflow.wasteTotal(row);
        return total?'<div class="stats-unit-group"><h4>'+(unit==='g'?'Masse · Gramm':'Volumen · Milliliter')+'</h4>'+
          FilamentProjectWorkflow.wasteFields.map(([key,label])=>'<div class="stats-spool-row"><span>'+esc(label)+'</span><b>'+amount(row[key],unit)+'</b></div>').join('')+
          '<div class="stats-spool-row"><strong>Summe</strong><b>'+amount(total,unit)+'</b></div></div>':'';
      }).join('')||empty('Keine Verluste im gewählten Zeitraum eingetragen.') : empty('Noch keine Verlustanteile im Druckverlauf erfasst.');
      wasteEl.innerHTML+='<p class="stats-note">Verlustanteile sind im Materialverbrauch enthalten.</p>';
    }
    el('statsPeriodNote').textContent=undated?(undated===1?'Ein Materialeintrag ohne Datum ist':undated+' Materialeinträge ohne Datum sind')+' im gewählten Zeitraum nicht enthalten.':'';
    el('statsPeriodNote').hidden=!undated;
    const quantities=units.filter(u=>d.quantities.has(u)).map(u=>amount(d.quantities.get(u),u)).join(' · ')||'0 g';
    const kpi=(title,value,sub='')=>'<div class="stats-kpi"><span>'+title+'</span><strong>'+value+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
    el('statsKpis').innerHTML=kpi('Druckaufträge',n,'Mehrfarbdrucke zählen einmal')+
      kpi('Materialverbrauch',quantities)+kpi('Druckkosten',d.missingCost&&!d.total?'—':money(d.total),d.missingCost?'Unvollständige Angaben':'Material, Maschine und Strom')+
      kpi('Fehldrucke',d.failed,n?percent(100*d.failed/n)+' der Drucke · '+d.partial+' teilweise gedruckt':'Noch keine Drucke');
    el('statsCostBreakdown').innerHTML=costBreakdown(d);
    el('statsTopMaterials').innerHTML=materialRows(d.types,4);
    el('statsByType').innerHTML=materialRows(d.types);
    el('statsBySpool').innerHTML=d.spools.length?units.map(unit=>{
      const rows=d.spools.filter(r=>r.unit===unit).sort((a,b)=>b.quantity-a.quantity||a.label.localeCompare(b.label,'de'));
      return rows.length?'<div class="stats-unit-group"><h4>'+(unit==='g'?'Masse · Gramm':'Volumen · Milliliter')+'</h4>'+rows.map(r=>
        '<div class="stats-spool-row"><div><strong>'+esc(r.label)+'</strong><small>'+r.prints.size+' '+(r.prints.size===1?'Auftrag':'Aufträge')+
        ' · '+(r.missing?'Kosten unvollständig':money(r.cost)+' Gesamtkosten')+'</small></div><b>'+amount(r.quantity,r.unit)+'</b></div>').join('')+'</div>':'';
    }).join(''):empty('Noch keine Lagerposten im Druckverlauf.');
    renderPrinters(jobs);
  }
  period.addEventListener('change',render);
  activate(activeTab);
  return {render};
};
