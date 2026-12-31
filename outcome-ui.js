(function(){
  'use strict';
  const C=window.FilamentOutcomeCore,B=window.FilamentQuickBridge,$=id=>document.getElementById(id);
  if(!C||!B)return;
  const form=$('jobForm'),pieces=$('jobAdvPieces'),box=document.createElement('section');
  box.id='jobOutcome';box.className='field full outcome-box';
  box.innerHTML='<h3>Nutzbarkeit der Bauteile</h3><div id="outcomePieces"></div>'+
    '<label for="jobOutcomeMode">Ergebnis der Teile</label><select id="jobOutcomeMode">'+
    '<option value="unknown">Noch nicht bewertet</option><option value="all">Alle voll brauchbar</option>'+
    '<option value="conditional">Alle bedingt brauchbar</option><option value="none">Kein Teil brauchbar</option>'+
    '<option value="mixed">Stückzahlen einzeln angeben</option></select>'+
    '<div id="outcomeCounts" class="outcome-counts" hidden><label>Voll brauchbar<input id="jobOutcomeUsable" type="number" min="0" step="1" value="0"></label>'+
    '<label>Bedingt brauchbar<input id="jobOutcomeConditional" type="number" min="0" step="1" value="0"></label></div>'+
    '<p class="hint" id="outcomeHint"></p><label for="jobOutcomeNote">Grund / Nutzbarkeitsnotiz (optional)</label><textarea id="jobOutcomeNote" maxlength="1000" placeholder="z. B. Passform, Stabilität oder Funktion"></textarea>';
  $('jobResult').closest('.field').after(box);
  if(pieces){const label=pieces.closest('label');label.querySelector('input').setAttribute('aria-label','Geplante Stückzahl im Auftrag');label.firstChild.textContent='Stückzahl im Auftrag';$('outcomePieces').append(label)}
  function refresh(){
    const mode=$('jobOutcomeMode').value,total=Number($('jobAdvPieces').value)||0;
    $('outcomeCounts').hidden=mode!=='mixed';$('jobOutcomeUsable').disabled=mode!=='mixed';$('jobOutcomeConditional').disabled=mode!=='mixed';
    const usable=mode==='all'?total:mode==='mixed'?Number($('jobOutcomeUsable').value):0;
    const conditional=mode==='conditional'?total:mode==='mixed'?Number($('jobOutcomeConditional').value):0;
    const a=mode==='unknown'?null:C.assess(total,usable,conditional);
    $('outcomeHint').textContent=mode==='unknown'?'Optional. Du kannst die Nutzbarkeit später ergänzen.':
      a?a.usable+' voll brauchbar · '+a.conditional+' bedingt brauchbar · '+a.unusable+' unbrauchbar / nicht fertig':
      'Die bewerteten Stückzahlen dürfen die Auftragsstückzahl nicht überschreiten.';
    $('jobOutcomeUsable').setCustomValidity('');$('jobOutcomeConditional').setCustomValidity('');
  }
  function read(){
    const mode=$('jobOutcomeMode').value,total=Number($('jobAdvPieces').value);
    if(mode==='unknown')return null;
    return C.assess(total,mode==='all'?total:mode==='mixed'?Number($('jobOutcomeUsable').value):0,
      mode==='conditional'?total:mode==='mixed'?Number($('jobOutcomeConditional').value):0);
  }
  function fill(outcome){
    $('jobOutcomeMode').value=C.mode(outcome);$('jobOutcomeNote').value=outcome?.note||'';
    $('jobOutcomeUsable').value=outcome?.usable??0;
    $('jobOutcomeConditional').value=outcome?.conditional??0;refresh();
  }
  box.addEventListener('input',refresh);box.addEventListener('change',refresh);
  $('jobAdvPieces').addEventListener('input',refresh);
  form.addEventListener('submit',e=>{
    if($('jobOutcomeMode').value!=='unknown'&&!read()){
      e.preventDefault();e.stopImmediatePropagation();
      const f=$('jobOutcomeUsable');f.setCustomValidity('Bitte gültige Stückzahlen angeben. Ihre Summe darf die Auftragsstückzahl nicht überschreiten.');
      f.reportValidity();f.setCustomValidity('');
    }
  },true);
  function saveGroup(group){const a=read(),note=$('jobOutcomeNote').value.trim();for(const j of group)delete j.outcome;if(group.length&&(a||note))group[0].outcome={...(a||{}),...(note?{note}:{})}}
  function renderStats(){
    const target=$('outcomeStats');if(!target)return;
    const n=C.summarize(B.state().jobs);
    target.innerHTML='<summary>Druckverlauf und Nutzbarkeit · gesamter Verlauf</summary>'+
      '<div class="outcome-stats-grid"><div><b>'+n.success+'</b>Vollständig gedruckt</div><div><b>'+n.partial+'</b>Teilweise gedruckt</div><div><b>'+n.failed+'</b>Fehlgeschlagen</div></div>'+
      '<h4>Nutzbarkeit der bewerteten Teile</h4><div class="outcome-stats-grid"><div><b>'+n.usable+'</b>Voll brauchbar</div><div><b>'+n.conditional+'</b>Bedingt brauchbar</div><div><b>'+n.unusable+'</b>Unbrauchbar / nicht fertig</div></div>'+
      '<p class="hint">'+n.assessed+' Aufträge mit Nutzbarkeitsbewertung. Ältere unbewertete Aufträge werden nicht als brauchbar oder unbrauchbar gezählt.</p>';
  }
  const stat=document.createElement('details');stat.id='outcomeStats';stat.className='adv-stat';$('statisticsPanel').append(stat);
  document.addEventListener('click',e=>{const b=e.target.closest('[data-outcome-print]');if(!b)return;B.openPrint(b.dataset.outcomePrint);$('jobOutcomeMode').focus();box.scrollIntoView({block:'nearest'})});
  window.FilamentOutcome={fill,read,saveGroup};fill(null);renderStats();
  window.addEventListener('filament-workbench-change',()=>setTimeout(renderStats,0));
})();
