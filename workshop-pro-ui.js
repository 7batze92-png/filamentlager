// Werkstatt Pro ergänzt die vorhandenen Ansichten und lässt Lagerbuchungen unverändert.
(()=>{
  'use strict';
  const app=window.FilamentQuickBridge,core=window.FilamentProCore,insights=window.FilamentInsightsCore;
  if(!app||!core||!insights)return;
  const $=id=>document.getElementById(id);
  const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
  const number=v=>Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:1});
  const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  const nav=$('mainNavigation');
  function gauges(){
    const {spools,jobs,settings}=app.state(),products=new Map(),prints=new Map();
    for(const s of spools){
      const key=app.productKey(s),g=products.get(key)||{stock:0,limit:0};
      g.stock+=Math.max(0,Number(s.currentWeight)||0);
      g.limit=Math.max(g.limit,Number(app.isResin(s)?(s.unit==='ml'?settings.thresholdResinMl:settings.thresholdResinG):settings.thresholdFilament)||0);
      products.set(key,g);
    }
    for(const j of jobs){const key=j.printId||j.id;if(key)prints.set(key,prints.get(key)||j.result==='failed')}
    const opened=spools.filter(s=>window.FilamentRollStock.state(s)==='opened').length;
    const low=[...products.values()].filter(p=>p.stock<=p.limit).length;
    const failed=[...prints.values()].filter(Boolean).length;
    const values=[[opened,spools.length,'offen','Angebrochene Rollen und Gebinde'],
      [low,products.size,'niedrig','Materialarten am Mindestbestand'],
      [prints.size-failed,prints.size,'Erfolg','Erfolgreiche Drucke laut Verlauf']];
    document.querySelectorAll('#dashOverview .dashboard-kpi').forEach((card,i)=>{
      if(!values[i])return;
      const [n,total,caption,description]=values[i],icon=card.querySelector('.kpi-icon');if(!icon)return;
      const percent=total?Math.round(100*n/total):0;
      icon.classList.add('pro-gauge');icon.style.setProperty('--pro-percent',percent+'%');
      icon.removeAttribute('aria-hidden');icon.setAttribute('role','img');
      icon.setAttribute('aria-label',description+': '+n+' von '+total);
      icon.title=description+': '+n+' von '+total;
      icon.replaceChildren(el('b','',total?percent+'%':'—'),el('small','',caption));
    });
  }
  if(nav){
    const toggle=el('button','pro-nav-toggle');toggle.type='button';
    const glyph=el('span','pro-nav-glyph','‹'),label=el('span','pro-nav-label','Seitenleiste einklappen');
    glyph.setAttribute('aria-hidden','true');toggle.append(glyph,label);
    let compact=false;try{compact=localStorage.getItem('filamentlager-pro-nav-v1')==='compact'}catch{}
    function setCompact(){
      nav.dataset.proCompact=String(compact);toggle.setAttribute('aria-expanded',String(!compact));
      const title=compact?'Seitenleiste ausklappen':'Seitenleiste einklappen';
      toggle.title=title;toggle.setAttribute('aria-label',title);glyph.textContent=compact?'›':'‹';label.textContent=title;
    }
    toggle.addEventListener('click',()=>{compact=!compact;setCompact();try{localStorage.setItem('filamentlager-pro-nav-v1',compact?'compact':'full')}catch{}});
    for(const tab of nav.querySelectorAll('.tab-button')){
      const name=tab.querySelector('b')?.textContent;if(name){tab.title=name;tab.setAttribute('aria-label',name)}
    }
    nav.prepend(toggle);setCompact();
  }
  const spoolArt='<svg viewBox="0 0 64 48" aria-hidden="true"><defs><linearGradient id="proThread" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset=".42" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".48"/></linearGradient></defs><path class="pro-spool-back" d="M47 4c9 0 14 9 14 20s-5 20-14 20l-4-3V7z"/><path class="pro-thread" d="M16 9l31-5c8 2 12 10 12 20s-4 18-12 20l-31-5z"/><path fill="url(#proThread)" d="M16 9l31-5c8 2 12 10 12 20s-4 18-12 20l-31-5z"/><g class="pro-thread-lines"><path d="M23 13l26-5M24 18l29-5M25 23l30-4M25 28l30-3M24 33l29-3M23 38l26-4"/></g><ellipse class="pro-flange" cx="16" cy="24" rx="13" ry="20"/><ellipse class="pro-hub" cx="16" cy="24" rx="6" ry="10"/><ellipse fill="#18242b" stroke="#b6c4ca" cx="16" cy="24" rx="2.5" ry="4.5"/></svg>';
  const bottleArt='<svg viewBox="0 0 64 48" aria-hidden="true"><path class="pro-flange" d="M23 3h18v8l5 5v25q0 4-5 4H23q-5 0-5-4V16l5-5z"/><path class="pro-thread" d="M20 21h24v17H20z"/><path class="pro-hub" d="M23 3h18v7H23z"/></svg>';
  let artId=0;
  function enhanceCards(){
    const grid=$('grid');if(!grid)return;
    const {spools}=app.state(),byKey=new Map();
    for(const s of spools){const k=app.productKey(s);if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(s)}
    for(const card of grid.querySelectorAll('.card')){
      const id=card.querySelector('[data-favorite-spool]')?.dataset.favoriteSpool,s=spools.find(x=>x.id===id);
      if(!s||card.querySelector('.pro-fill'))continue;
      const rolls=byKey.get(app.productKey(s))||[s],stock=rolls.reduce((n,r)=>n+Math.max(0,Number(r.currentWeight)||0),0);
      const nominal=rolls.reduce((n,r)=>n+(Number(r.nominalWeight)||1000),0),pct=Math.min(100,Math.max(0,stock/nominal*100));
      const swatch=card.querySelector('.swatch');if(swatch){swatch.classList.add('pro-swatch');swatch.innerHTML=app.isResin(s)?bottleArt:spoolArt.replaceAll('proThread','proThread'+(++artId))}
      const bar=el('span','pro-fill');bar.setAttribute('role','img');bar.setAttribute('aria-label','Füllstand '+number(pct)+' Prozent');
      const fill=el('i');fill.style.width=pct+'%';bar.append(fill);
      card.querySelector('.remain')?.append(bar);
    }
  }
  const grid=$('grid');if(grid){new MutationObserver(enhanceCards).observe(grid,{childList:true});enhanceCards()}
  const shopping=$('shoppingPanel');if(!shopping)return;
  const box=el('section','pro-recommendations');box.setAttribute('aria-label','Einkaufsvorschläge');
  const head=el('div','pro-rec-head'),titles=el('div');titles.append(el('span','pro-eyebrow','Bedarfsplanung'),el('h3','','Einkaufsvorschläge'));
  const select=el('select');select.setAttribute('aria-label','Planungszeitraum');
  for(const days of [14,30,60,90]){const opt=el('option','',days+' Tage');opt.value=String(days);select.append(opt)}select.value='30';
  head.append(titles,select);const note=el('p','pro-rec-note','Berücksichtigt Mindestbestand, geplante Drucke und den bisherigen Verbrauch. Bereits gelistete Packungen werden angerechnet.');
  const list=el('div','pro-rec-list');box.append(head,note,list);shopping.querySelector(':scope > .panel-heading')?.after(box);
  function render(){
    const s=app.state(),bridge=window.FilamentShoppingBridge;if(!bridge)return;
    const rows=core.recommend(s.spools,s.jobs,s.plans,bridge.entries(),{today:today(),key:app.productKey,forecast:insights,horizon:Number(select.value),
      threshold:x=>x.materialKind==='resin'?(x.unit==='ml'?s.settings.thresholdResinMl:s.settings.thresholdResinG):s.settings.thresholdFilament});
    list.replaceChildren();
    if(!rows.length){list.append(el('p','pro-rec-empty','Für diesen Zeitraum ist kein zusätzlicher Einkauf vorgeschlagen.'));return}
    for(const r of rows){
      const card=el('article','pro-rec-card'),s=r.spool,title=el('div','pro-rec-title');
      title.append(el('strong','',[s.brand,app.materialName(s),s.color||'Ohne Farbe'].join(' · ')),
        el('span','pro-rec-tag',r.stock<=r.threshold?'Mindestbestand erreicht':'Bedarf erwartet'));
      const detail=el('p','pro-rec-note','Lager '+number(r.stock)+' '+r.unit+' · geplant '+number(r.planned)+' '+r.unit+
        ' · Prognose '+number(r.predicted)+' '+r.unit+' · auf Liste '+number(r.incoming)+' '+r.unit);
      const controls=el('div','pro-rec-controls'),lab=el('label','','Packungen'),qty=el('input');qty.type='number';qty.min='1';qty.max='999';qty.step='1';qty.value=String(r.packages);lab.append(qty);
      const add=el('button','button primary','Auf Einkaufsliste');add.type='button';
      add.addEventListener('click',()=>{if(!qty.reportValidity())return;if(bridge.addSuggested(r.productKey,Number(qty.value)))render()});
      controls.append(lab,el('small','','Je '+number(r.nominal)+' '+r.unit+' · Fehlmenge '+number(r.missing)+' '+r.unit),add);
      card.append(title,detail);
      if(r.observed>0&&r.observed<7)card.append(el('small','pro-rec-note','Kurzer Verbrauchsverlauf. Die Prognose ist entsprechend unsicher.'));
      card.append(controls);list.append(card);
    }
  }
  let queued=false;
  function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;render()})}
  select.addEventListener('change',render);
  window.addEventListener('filament-shopping-change',schedule);
  window.addEventListener('filament-workbench-change',()=>{schedule();gauges()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){schedule();gauges()}});
  $('subtabShopping')?.addEventListener('click',schedule);
  $('shoppingList')?.addEventListener('change',schedule);
  render();gauges();
})();
