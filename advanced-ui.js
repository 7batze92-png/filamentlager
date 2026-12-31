(function(){
  'use strict';
  const C=window.FilamentAdvancedCore,B=window.FilamentQuickBridge,$=id=>document.getElementById(id);
  if(!C||!B)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(n,d=1)=>Number(n||0).toLocaleString('de-DE',{maximumFractionDigits:d});
  const money=n=>n==null?'unbekannt':Number(n).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
  const duration=h=>{const m=Math.round((Number(h)||0)*60);return Math.floor(m/60)+' h '+m%60+' min'};
  const signed=(n,unit)=>n==null?'–':(n>0?'+':'')+fmt(n,2)+' '+unit;
  function row(prefix,m={}){
    const div=document.createElement('div');div.className='adv-measure';
    div.innerHTML='<label>Merkmal<input data-m="name" maxlength="80" placeholder="z. B. Bohrung"></label><label>Soll (mm)<input data-m="nominal" type="number" step="any"></label><label>Ist (mm)<input data-m="actual" type="number" step="any"></label><label>Toleranz ± (mm)<input data-m="tolerance" type="number" min="0" step="any" placeholder="0"></label><button type="button" class="small-btn" data-remove-measure>Entfernen</button>';
    div.querySelectorAll('[data-m]').forEach(i=>i.value=m[i.dataset.m]??'');
    div.querySelector('[data-remove-measure]').onclick=()=>div.remove();return div;
  }
  function section(kind){
    const form=$(kind+'Form'),box=document.createElement('details');box.className='field full adv-section';box.id=kind+'Advanced';
    box.innerHTML='<summary>Stückkosten und Nacharbeit'+(kind==='job'?' · Qualität und Maße':'')+'</summary>'+
      '<div class="adv-grid"><label>Stückzahl<input id="'+kind+'AdvPieces" type="number" min="1" max="1000000" step="1" value="1"></label>'+
      '<label>Nacharbeit (Minuten)<input id="'+kind+'AdvMinutes" type="number" min="0" step="0.1" placeholder="0"></label>'+
      '<label>Stundensatz Nacharbeit (€)<input id="'+kind+'AdvRate" type="number" min="0" step="0.01" placeholder="0"></label></div>'+
      '<p class="hint">Nacharbeit wird einmal pro Auftrag berechnet. Stückkosten beziehen sich auf die angegebene Stückzahl.</p>'+
      '<div class="adv-preview" id="'+kind+'AdvPreview"></div>'+
      (kind==='job'?'<fieldset class="adv-causes"><legend>Fehlerursachen (optional)</legend>'+Object.entries(C.causes).map(([k,v])=>'<label><input type="checkbox" value="'+k+'"> '+esc(v)+'</label>').join('')+'</fieldset>'+
      '<div class="adv-measures"><strong>Maßprüfung</strong><p class="hint">Soll- und Istmaß sowie die zulässige Abweichung eintragen.</p><div id="jobAdvMeasures"></div><button type="button" class="small-btn" id="advAddMeasure">+ Maß hinzufügen</button></div>':'');
    form.querySelector('.modal-actions').before(box);
    box.addEventListener('input',()=>preview(kind));
    if(kind==='job')$('advAddMeasure').onclick=()=>$('jobAdvMeasures').append(row(kind));
    form.addEventListener('submit',e=>{
      if(kind!=='job')return;
      for(const line of $('jobAdvMeasures').children){
        const fields=[...line.querySelectorAll('[data-m]')],has=fields.some(f=>f.value!=='');
        fields.forEach(f=>f.setCustomValidity(''));
        if(has){for(const key of ['name','nominal','actual']){const f=line.querySelector('[data-m="'+key+'"]');if(!f.value.trim()){f.setCustomValidity('Bitte Merkmal, Soll- und Istmaß vollständig angeben.');box.open=true;e.preventDefault();e.stopImmediatePropagation();f.reportValidity();return}}}
      }
    },true);
    box.addEventListener('input',e=>{if(e.target.setCustomValidity)e.target.setCustomValidity('')});
  }
  function read(kind){
    const box=$(kind+'Advanced');if(!box)return C.details();
    return C.details({pieces:$(kind+'AdvPieces').value,postMinutes:$(kind+'AdvMinutes').value,hourlyRate:$(kind+'AdvRate').value,
      causes:kind==='job'?[...box.querySelectorAll('.adv-causes input:checked')].map(i=>i.value):[],
      measurements:kind==='job'?[...$('jobAdvMeasures').children].map(line=>Object.fromEntries([...line.querySelectorAll('[data-m]')].map(i=>[i.dataset.m,i.value]))):[]});
  }
  function fill(kind,d){
    const box=$(kind+'Advanced');if(!box)return;
    d=C.details(d||{});$(kind+'AdvPieces').value=d.pieces;$(kind+'AdvMinutes').value=d.postMinutes||'';$(kind+'AdvRate').value=d.hourlyRate||'';
    if(kind==='job'){
      box.querySelectorAll('.adv-causes input').forEach(i=>i.checked=d.causes.includes(i.value));
      $('jobAdvMeasures').replaceChildren(...d.measurements.map(m=>row(kind,m)));
      $('advUseRolls').checked=false;
    }
    box.open=Boolean(d.postMinutes||d.causes.length||d.measurements.length||d.pieces!==1);
    preview(kind);if(kind==='job')renderAllocation();
  }
  function saveGroup(group,kind,baseline){return C.groupDetails(group,read(kind),baseline)}
  function inputs(kind){
    const rows=[...$(kind==='job'?'gcodeRows':'planGcodeRows').querySelectorAll('.gcode-row')];
    if(rows.length)return rows.map(r=>({spoolId:r.querySelector('[data-gcode-spool]')?.value,quantity:Number(r.querySelector('[data-gcode-grams]')?.value)||0,unit:'g'})).filter(r=>r.spoolId&&r.quantity>0);
    return [{spoolId:$(kind==='job'?'jobSpool':'planSpool').value,quantity:Number($(kind==='job'?'jobWeight':'planAmount').value)||0,unit:$(kind==='job'?'jobUnit':'planUnit').value||'g'}];
  }
  function preview(kind){
    const target=$(kind+'AdvPreview');if(!target)return;
    const d=read(kind);let text='Nacharbeit '+money(d.postCost);
    const list=inputs(kind).filter(x=>x.spoolId&&x.quantity>0);
    if(list.length&&B.estimate){
      const h=Math.max(0,Number($(kind+'DurationHours').value)||0)+Math.max(0,Number($(kind+'DurationMinutes').value)||0)/60;
      const estimate=B.estimate({materials:list,unit:list[0].unit,printerId:$(kind==='job'?'jobPrinter':'planPrinter').value,durationHours:h,advanced:d});
      if(estimate.cost!=null)text+=' · '+money(estimate.cost)+' gesamt · '+money(estimate.cost/d.pieces)+' je Auftragsstück';
    }
    if(kind==='job'&&!$('jobEditHint').hidden){
      const id=$('jobEditor').dataset.advancedPrintId,group=id?B.state().jobs.filter(j=>(j.printId||j.id)===id):[];
      if(group.length){const total=C.groupSummary(group).cost;if(total!=null)text+=' · '+money((total-(group[0].advanced?.postCost||0)+d.postCost)/d.pieces)+' je Auftragsstück'}
    }
    target.textContent=text;
  }
  function useAllocation(){return Boolean($('advUseRolls')?.checked)}
  function renderAllocation(){
    const box=$('advAllocation');if(!box)return;
    if(!$('jobEditHint').hidden){box.hidden=true;return}
    const demands=inputs('job').filter(d=>d.spoolId&&d.quantity>0),state=B.state();
    const result=C.allocate(demands,state.spools,B.productKey);
    const preferred=new Map();for(const d of demands)preferred.set(d.spoolId,(preferred.get(d.spoolId)||0)+d.quantity);
    const shortage=[...preferred].some(([id,q])=>q>(Number(state.spools.find(s=>s.id===id)?.currentWeight)||0)+.0001);
    box.hidden=!shortage;
    if(!shortage){$('advUseRolls').checked=false;return}
    const lines=result.allocations.map(a=>{const s=state.spools.find(x=>x.id===a.spoolId);return esc([s?.brand,s&&B.materialName(s),s?.color].filter(Boolean).join(' · '))+' · '+fmt(a.quantity)+' '+(s?.unit==='ml'?'ml':'g')});
    $('advAllocationText').innerHTML=result.missing.length?'<strong>Auch die weiteren passenden Rollen reichen nicht aus.</strong>':
      '<strong>Vorgeschlagene Aufteilung</strong><ul>'+lines.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
    $('advUseRolls').disabled=Boolean(result.missing.length);
    if(result.missing.length)$('advUseRolls').checked=false;
  }
  function groupCards(){
    const list=$('recentJobs');if(!list)return;
    const jobs=B.state().jobs;
    list.querySelectorAll('[data-print-id]').forEach(card=>{
      card.querySelector('.adv-card-detail')?.remove();
      const group=jobs.filter(j=>(j.printId||j.id)===card.dataset.printId);if(!group.length)return;
      const s=C.groupSummary(group),d=s.details,baseline=s.baseline;
      if(!group[0].advanced&&!baseline)return;
      const details=document.createElement('details');details.className='adv-card-detail';
      let body='<p>'+fmt(d.pieces,0)+' Stück · '+money(s.perPiece)+' je Auftragsstück · Nacharbeit '+fmt(d.postMinutes)+' min ('+money(d.postCost)+')</p>';
      if(baseline){
        const diff=(a,b,u)=>signed(C.delta(a,b),u);
        body+='<div class="adv-comparison"><strong>Soll / Ist</strong><div>Dauer · '+duration(baseline.durationHours)+' / '+duration(s.durationHours)+' · '+diff(s.durationHours*60,baseline.durationHours*60,'min')+'</div>';
        for(const unit of new Set([...Object.keys(baseline.units||{}),...Object.keys(s.units)])){
          const p=baseline.units?.[unit]||0,a=s.units[unit]||0;body+='<div>Material · '+fmt(p)+' / '+fmt(a)+' '+unit+' · '+diff(a,p,unit)+'</div>';
        }
        body+='<div>Kosten · '+money(baseline.cost)+' / '+money(s.cost)+' · '+diff(s.cost,baseline.cost,'€')+'</div></div>';
      }
      if(d.causes.length)body+='<p>Fehlerursachen · '+d.causes.map(k=>esc(C.causes[k])).join(', ')+'</p>';
      if(d.measurements.length)body+='<ul>'+d.measurements.map(m=>{const x=C.measurement(m);return '<li>'+esc(m.name)+' · '+fmt(m.nominal,3)+' / '+fmt(m.actual,3)+' mm · '+signed(x.deviation,'mm')+' · '+(x.within?'im Bereich':'außerhalb')+'</li>'}).join('')+'</ul>';
      details.innerHTML='<summary>Druckauswertung</summary>'+body;card.append(details);
    });
  }
  function stats(){
    const target=$('advStats');if(!target)return;
    const groups=new Map();for(const j of B.state().jobs){const id=j.printId||j.id;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(j)}
    const counts=new Map(),measurements=[],comparisons=[];let failed=0,pieces=0,cost=0,known=0;
    for(const group of groups.values()){
      const first=group[0],s=C.groupSummary(group),d=s.details;
      if(first.result==='failed'||first.result==='partial'){failed++;for(const c of d.causes)counts.set(c,(counts.get(c)||0)+1)}
      if(first.advanced){pieces+=d.pieces;if(s.cost!=null){cost+=s.cost;known++}}
      for(const m of d.measurements)measurements.push({...C.measurement(m),print:first.name});
      if(s.baseline)comparisons.push({name:first.name,s});
    }
    const causes=[...counts].sort((a,b)=>b[1]-a[1]);
    target.innerHTML='<summary>Planvergleich und Qualität · gesamter Verlauf</summary><div class="adv-stat-body"><div class="adv-stat-tiles"><div><b>'+comparisons.length+'</b>Planvergleiche</div><div><b>'+failed+'</b>Nicht vollständig gedruckt</div><div><b>'+measurements.length+'</b>Maßprüfungen</div></div>'+
      '<h4>Fehlerursachen</h4>'+(causes.length?'<ul>'+causes.map(([k,n])=>'<li>'+esc(C.causes[k])+' <b>'+n+'</b></li>').join('')+'</ul>':'<p>Keine Fehlerursachen erfasst.</p>')+
      '<h4>Stückkosten</h4><p>'+(known&&pieces?money(cost/pieces)+' je Auftragsstück über erfasste Aufträge':'Noch keine vollständigen Stückkosten vorhanden.')+'</p>'+
      '<h4>Maßprüfungen</h4>'+(measurements.length?'<ul>'+measurements.map(m=>'<li>'+esc(m.print)+' · '+esc(m.name)+' · '+signed(m.deviation,'mm')+' · '+(m.within?'im Bereich':'außerhalb')+'</li>').join('')+'</ul>':'<p>Keine Maße erfasst.</p>')+
      '<h4>Planvergleich</h4>'+(comparisons.length?'<ul>'+comparisons.map(({name,s})=>'<li>'+esc(name)+' · Dauer '+signed(C.delta(s.durationHours*60,s.baseline.durationHours*60),'min')+' · Kosten '+signed(C.delta(s.cost,s.baseline.cost),'€')+'</li>').join('')+'</ul>':'<p>Beim Übernehmen eines geplanten Drucks erscheint hier der Vergleich.</p>')+'</div>';
  }
  section('job');section('plan');
  const alloc=document.createElement('div');alloc.id='advAllocation';alloc.className='field full adv-allocation';alloc.hidden=true;
  alloc.innerHTML='<div id="advAllocationText"></div><label><input type="checkbox" id="advUseRolls"> Verbrauch auf diese Rollen verteilen</label><small>Die Buchung erfolgt erst beim Erfassen des Drucks.</small>';
  $('jobSpoolField').after(alloc);
  const stat=document.createElement('details');stat.id='advStats';stat.className='adv-stat';$('statisticsPanel').append(stat);
  window.FilamentAdvanced={fill,read,saveGroup,useAllocation};
  for(const kind of ['job','plan']){
    $(kind+'Form').addEventListener('input',()=>{preview(kind);if(kind==='job')renderAllocation()});
    $(kind+'Form').addEventListener('change',()=>{preview(kind);if(kind==='job')renderAllocation()});
    $(kind+'Form').addEventListener('click',()=>{if(kind==='job')setTimeout(renderAllocation,0)});
  }
  new MutationObserver(renderAllocation).observe($('gcodeRows'),{childList:true,subtree:true});
  const recent=$('recentJobs');if(recent)new MutationObserver(groupCards).observe(recent,{childList:true});
  window.addEventListener('filament-workbench-change',()=>setTimeout(()=>{groupCards();stats()},0));
  groupCards();stats();
})();
