// Persönliche Ansichten und Werkzeuge. Alle Bestandsänderungen laufen über die App.
(()=>{
  'use strict';
  const app=window.FilamentQuickBridge,core=window.FilamentPersonalCore,journal=window.FilamentJournal;
  if(!app||!core||!journal)return;
  const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID(),clone=core.copy;
  const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)n.setAttribute(k,v===true?'':v)}n.append(...children.filter(x=>x!=null));return n};
  const btn=(text,fn,cls='small-btn')=>el('button',{type:'button',class:cls,onclick:fn,text});
  const date=v=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('de-DE'):'Unbekannt';
  const num=v=>Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:1});
  const euro=v=>Number(v||0).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
  const notice=t=>app.showNotice(t);
  const field=(label,control)=>el('label',{class:'personal-field'},el('span',{text:label}),control);
  const input=(value='',type='text')=>{const n=el('input',{type});n.value=value;return n};
  const select=items=>{const n=el('select');for(const [v,t] of items)n.add(new Option(t,v));return n};
  const dialog=el('dialog',{class:'personal-dialog'});document.body.append(dialog);
  let submitAction=null;
  function modal(title,description,content,action){
    dialog.replaceChildren();const form=el('form',{method:'dialog'});
    form.append(el('header',{},el('h2',{text:title}),el('p',{text:description})),el('div',{class:'personal-body'},content));
    const footer=el('footer',{class:'personal-actions'},btn('Schließen',()=>dialog.close()));
    if(action){const b=el('button',{type:'submit',class:'button primary',text:action[0]});footer.append(b);submitAction=action[1]}else submitAction=null;
    form.append(footer);form.addEventListener('submit',e=>{e.preventDefault();if(submitAction)submitAction()});
    dialog.append(form);if(!dialog.open)dialog.showModal();
  }
  const prefKey='filamentlager-personal-view-v1';
  const cards={
    rolls:'Rollen und Gebinde',stock:'Verfügbarer Bestand',consumed:'Verbrauch laut Verlauf',
    distribution:'Rollen nach Material',weights:'Bestand nach Material',low:'Bald leer',dry:'Trocknung und Silica-Gel'
  };
  const defaultGroups=[['rolls','stock','consumed'],['distribution','weights'],['low','dry']];
  let pref={theme:'dark',density:'detail',order:defaultGroups.map(x=>[...x]),hidden:[]};
  try{const p=JSON.parse(localStorage.getItem(prefKey)||'{}');
    if(['dark','light','contrast'].includes(p.theme))pref.theme=p.theme;
    if(['compact','detail'].includes(p.density))pref.density=p.density;
    if(Array.isArray(p.order))pref.order=defaultGroups.map(g=>[...new Set([...(Array.isArray(p.order[defaultGroups.indexOf(g)])?p.order[defaultGroups.indexOf(g)].filter(x=>g.includes(x)):[]),...g])]);
    if(Array.isArray(p.hidden))pref.hidden=p.hidden.filter(x=>Object.hasOwn(cards,x));
  }catch{}
  function applyPrefs(){
    document.body.dataset.theme=pref.theme;document.body.dataset.density=pref.density;
    const groups=[
      [...document.querySelectorAll('#dashOverview .dashboard-kpi')],
      [...document.querySelectorAll('#dashOverview .dashboard-distribution > article')],
      [...document.querySelectorAll('#dashboardAlerts > article')]
    ];
    groups.forEach((nodes,i)=>nodes.forEach((n,j)=>{
      const key=defaultGroups[i][j];if(!key)return;
      n.style.order=String(pref.order[i].indexOf(key));n.classList.toggle('personal-hidden',pref.hidden.includes(key));
    }));
    document.querySelectorAll('#dashOverview .dashboard-kpis,#dashOverview .dashboard-distribution,#dashboardAlerts').forEach((n,i)=>{
      n.classList.toggle('personal-empty-group',defaultGroups[i].every(k=>pref.hidden.includes(k)));
    });
  }
  function savePrefs(){try{localStorage.setItem(prefKey,JSON.stringify(pref))}catch{notice('Ansicht konnte nicht gespeichert werden')}applyPrefs()}
  function settingsDialog(){
    const draft=clone(pref),theme=select([['dark','Dunkel'],['light','Hell'],['contrast','Hoher Kontrast']]),density=select([['detail','Detailansicht'],['compact','Kompakt']]);
    theme.value=draft.theme;density.value=draft.density;
    const list=el('div',{class:'personal-stack'});
    function render(){
      list.replaceChildren();
      draft.order.forEach((group,i)=>{
        const section=el('div',{class:'personal-choice-group'},el('strong',{text:['Kennzahlen','Materialübersicht','Hinweise'][i]}));
        group.forEach((key,j)=>{
          const check=input('','checkbox');check.checked=!draft.hidden.includes(key);
          check.addEventListener('change',()=>{draft.hidden=check.checked?draft.hidden.filter(x=>x!==key):[...draft.hidden,key]});
          const move=d=>{[group[j],group[j+d]]=[group[j+d],group[j]];render()};
          const up=btn('↑',()=>move(-1)),down=btn('↓',()=>move(1));up.disabled=j===0;down.disabled=j===group.length-1;
          up.setAttribute('aria-label',cards[key]+' nach oben');down.setAttribute('aria-label',cards[key]+' nach unten');
          section.append(el('div',{class:'personal-choice'},el('label',{},check,cards[key]),up,down));
        });list.append(section);
      });
    }render();
    modal('Ansicht anpassen','Die Darstellung wird auf diesem Gerät gespeichert.',el('div',{class:'personal-stack'},
      field('Farbschema',theme),field('Ansichtsdichte',density),el('h3',{text:'Dashboard-Kästen'}),list,
      btn('Standard wiederherstellen',()=>{draft.theme='dark';draft.density='detail';draft.order=clone(defaultGroups);draft.hidden=[];theme.value='dark';density.value='detail';render()})),
      ['Ansicht speichern',()=>{pref={...draft,theme:theme.value,density:density.value};savePrefs();dialog.close();notice('Ansicht gespeichert')}]);
  }
  function toolbar(panel,items){
    const heading=$(panel)?.querySelector(':scope > .panel-heading');if(!heading)return;
    const bar=el('div',{class:'personal-toolbar'},...items.map(([t,f])=>btn(t,f)));
    heading.after(bar);
  }
  const defaults=['Druckplatte vorbereitet','Material und Menge geprüft','Trocknung geprüft','Drucker vorbereitet'];
  function checklist(id,completed=false){
    const state=app.state(),group=completed?state.jobs.filter(j=>(j.printId||j.id)===id):[];
    const plan=completed?group[0]:state.plans.find(p=>p.id===id);if(!plan)return;
    const rows=clone(Array.isArray(plan.checklist)?plan.checklist:defaults.map(text=>({id:uid(),text,done:false})));
    const list=el('div',{class:'personal-stack'}),add=input();add.placeholder='Eigener Prüfschritt';
    function render(){list.replaceChildren();for(const row of rows){
      const check=input('','checkbox');check.checked=!!row.done;check.addEventListener('change',()=>row.done=check.checked);
      list.append(el('div',{class:'personal-choice'},el('label',{},check,row.text),btn('Entfernen',()=>{rows.splice(rows.indexOf(row),1);render()})));
    }}
    function append(){const text=add.value.trim();if(!text)return;rows.push({id:uid(),text,done:false});add.value='';render()}
    render();modal('Druck-Checkliste',plan.name||'Geplanter Druck',el('div',{class:'personal-stack'},list,field('Prüfschritt hinzufügen',add),btn('Hinzufügen',append)),
      ['Checkliste speichern',()=>{if(add.value.trim())append();
        if(completed){group.forEach(j=>j.checklist=clone(rows));app.saveJobs()}
        else{plan.checklist=rows;app.savePlannedJobs()}
        dialog.close();notice('Checkliste gespeichert')}]);
  }
  function weights(){
    const state=app.state(),spools=state.spools.filter(s=>s.materialKind!=='resin');
    const picker=select(spools.map(s=>[s.id,[s.brand,s.type,s.color].join(' · ')+' · '+num(s.currentWeight)+' g'])),body=el('div',{class:'personal-stack'});
    function render(){
      body.replaceChildren();const s=spools.find(x=>x.id===picker.value);if(!s){body.append(el('p',{text:'Keine Filamentrolle vorhanden.'}));return}
      const rows=(Array.isArray(s.weightMeasurements)?s.weightMeasurements:[]).slice().sort((a,b)=>(b.at||'').localeCompare(a.at||''));
      if(rows.length){
        const max=Math.max(1,...rows.map(r=>Number(r.net)||0));
        const chart=el('div',{class:'personal-weight-chart','aria-label':'Gemessenes Nettogewicht'});
        for(const r of rows.slice(0,20).reverse()){const bar=el('span',{title:date(r.date)+' · '+num(r.net)+' g'});bar.style.height=Math.max(3,Number(r.net)/max*100)+'%';chart.append(bar)}
        body.append(chart,...rows.map(r=>el('div',{class:'personal-line'},el('span',{text:date(r.date)}),el('strong',{text:num(r.net)+' g netto'}),el('small',{text:num(r.gross)+' g brutto · '+num(r.tare)+' g leer'}))));
      }else body.append(el('p',{text:'Noch keine Wägung gespeichert. Neue Wägungen erscheinen hier.'}));
      body.append(btn('Rolle wiegen',()=>{dialog.close();app.weigh(s.id)}));
    }
    picker.addEventListener('change',render);render();
    modal('Gewichtsverlauf','Zeigt tatsächlich erfasste Wägungen je Rolle.',el('div',{class:'personal-stack'},field('Filamentrolle',picker),body));
  }
  function compare(){
    const {jobs,spools}=app.state(),rows=core.comparison(jobs,spools).sort((a,b)=>a.label.localeCompare(b.label,'de'));
    const list=el('div',{class:'personal-stack'});
    if(!rows.length)list.append(el('p',{text:'Noch keine erfassten Drucke für einen Vergleich.'}));
    for(const r of rows)list.append(el('article',{class:'personal-line personal-comparison'},el('strong',{text:r.label}),
      el('span',{text:r.success+' erfolgreich · '+r.failed+' fehlgeschlagen · '+r.prints+' Drucke · '+Math.round(100*r.success/r.prints)+' % erfolgreich'}),
      el('small',{text:num(r.quantity)+' '+r.unit+' verbraucht'+(r.costKnown?' · '+euro(r.cost)+' Materialkosten'+(r.knownQuantity<r.quantity?' (teilweise)':''):' · keine Materialkosten gespeichert')}),
      r.knownQuantity>0?el('small',{text:'Erfasster Materialpreis je '+(r.unit==='g'?'kg':'Liter')+' · '+euro(r.cost/r.knownQuantity*1000)}):null));
    modal('Materialvergleich','Aus erfassten Drucken, getrennt nach Hersteller, Typ und Einheit. Kleine Stichproben sind nur begrenzt aussagekräftig.',list);
  }
  function templates(){
    const state=app.state(),all=Array.isArray(state.settings.projectTemplates)?state.settings.projectTemplates:[];
    const source=select(state.projects.map(p=>[p.id,p.name])),name=input(),chosen=select([['','Vorlage auswählen'],...all.map(t=>[t.id,t.name])]),projectName=input(),day=input(new Date().toLocaleDateString('sv-SE'),'date');
    name.placeholder='Name der Vorlage';projectName.placeholder='Name des neuen Projekts';
    const content=el('div',{class:'personal-stack'});
    function openSave(){
      if(!source.value||!name.value.trim())return notice('Projekt und Vorlagenname auswählen');
      const s=app.state(),p=s.projects.find(x=>x.id===source.value);if(!p)return;
      const plans=clone(s.plans.filter(x=>x.projectId===p.id)),prints=new Map();
      for(const j of s.jobs.filter(x=>x.projectId===p.id)){
        const key=j.printId||j.id;if(!prints.has(key))prints.set(key,[]);prints.get(key).push(j);
      }
      for(const group of prints.values()){
        const j=group[0],materials=group.map(x=>({spoolId:x.spoolId,spoolLabel:x.spoolLabel,quantity:Number(x.quantity??x.grams)||0})).filter(x=>x.quantity>0);
        if(!materials.length)continue;
        const unit=j.unit==='ml'?'ml':'g';
        plans.push({name:j.name||'Druckauftrag',spoolId:j.spoolId,spoolLabel:j.spoolLabel,
          quantity:materials.reduce((n,x)=>n+x.quantity,0),unit,printerId:j.printerId||'',printerLabel:j.printerLabel||'',
          durationHours:j.durationHours||0,source:j.source||'',sourceFile:j.sourceFile||'',
          ...(unit==='g'&&group.length>1?{materials}:{}),...(Array.isArray(j.checklist)?{checklist:clone(j.checklist)}:{})});
      }
      const template={id:uid(),name:name.value.trim(),project:{description:p.description||'',budget:p.budget??null,
        billOfMaterials:clone(p.billOfMaterials||[]),extraCosts:clone(p.extraCosts||[])},plans:clone(plans)};
      s.settings.projectTemplates=[...(s.settings.projectTemplates||[]),template];app.saveSettings();notice('Projektvorlage gespeichert');templates();
    }
    function create(){
      const s=app.state(),t=(s.settings.projectTemplates||[]).find(x=>x.id===chosen.value);
      if(!t||!projectName.value.trim()||!day.value)return notice('Vorlage, Namen und Datum angeben');
      const id=uid(),p={id,name:projectName.value.trim(),description:t.project.description,budget:t.project.budget,
        billOfMaterials:(t.project.billOfMaterials||[]).map(x=>({...clone(x),id:uid(),status:'planned'})),
        extraCosts:(t.project.extraCosts||[]).map(x=>({...clone(x),id:uid(),status:'planned'})),status:'active'};
      s.projects.push(p);
      for(const plan of t.plans||[]){const q={...clone(plan),id:uid(),projectId:id,date:day.value,createdAt:new Date().toISOString(),reserveMaterial:false};
        if(Array.isArray(q.checklist))q.checklist=q.checklist.map(x=>({...x,id:uid(),done:false}));
        s.plans.push(q);
      }
      app.saveProjects();app.savePlannedJobs();dialog.close();notice('Projekt aus Vorlage erstellt');
    }
    content.append(el('h3',{text:'Vorlage speichern'}),field('Bestehendes Projekt',source),field('Vorlagenname',name),btn('Vorlage speichern',openSave),
      el('h3',{text:'Projekt aus Vorlage erstellen'}),field('Vorlage',chosen),field('Neuer Projektname',projectName),field('Geplanter Starttag',day),
      el('small',{text:'Geplante und erfasste Drucke werden als neue Planung kopiert, ebenso Zusatzkosten und Stückliste. Alle Drucke erhalten den gewählten Tag. Der Bestand bleibt unverändert.'}),
      btn('Vorlage löschen',()=>{const s=app.state();if(!chosen.value)return;if(!confirm('Diese Vorlage löschen?'))return;s.settings.projectTemplates=(s.settings.projectTemplates||[]).filter(x=>x.id!==chosen.value);app.saveSettings();dialog.close();templates()}));
    modal('Projektvorlagen','Wiederkehrende Projekte vorbereiten.',content,['Projekt erstellen',create]);
  }
  function undoDialog(){
    const entries=journal.entries(),list=el('div',{class:'personal-stack'});
    if(!entries.length)list.append(el('p',{text:'Noch keine rückgängig machbaren Änderungen auf diesem Gerät.'}));
    for(const entry of entries){
      const labels=[...new Set(entry.changes.map(c=>journal.labels[c.key]))].join(' · ');
      list.append(el('div',{class:'personal-line'},el('strong',{text:labels}),el('small',{text:new Date(entry.at).toLocaleString('de-DE')}),
        btn('Rückgängig',()=>{if(!confirm('Diese Änderung rückgängig machen?'))return;const error=journal.undo(entry.id);if(error){notice(error);return}location.reload()})));
    }
    modal('Rückgängig','Die letzten lokalen Änderungen lassen sich zurücknehmen, solange die betroffenen Daten unverändert sind.',list);
  }
  function decorateTabs(){
    const icons={
      'view-tab-printer-profiles':'printer','view-tab-printer-maintenance':'parts','view-tab-material-profiles':'layers',
      'view-tab-jobs-planned':'jobs','view-tab-jobs-completed':'chart','view-tab-jobs-projects':'layers','view-tab-jobs-library':'spool',
      'view-tab-settings-backup':'settings','view-tab-settings-rates':'chart','view-tab-settings-slicer':'printer',
      subtabSpools:'spool',subtabDrying:'drying',subtabShopping:'shopping',
      dashTabOverview:'dashboard',dashTabMaterial:'layers',dashTabConsumption:'chart'
    };
    const paths={drying:'<path d="M5 19h14M7 15c-3-3 3-4 0-8m5 8c-3-3 3-4 0-10m5 10c-3-3 3-4 0-8"/>',
      shopping:'<path d="M3 5h3l3 11h10l2-8H7"/><circle cx="10" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>'};
    const ns='http://www.w3.org/2000/svg';
    const buttons=[...document.querySelectorAll('.workspace-tab,.subtab-button,[data-dashboard-tab],[data-stat-tab]')];
    for(const b of buttons){
      const icon=icons[b.id]||({'overview':'dashboard','material':'layers','consumption':'chart'}[b.dataset.statTab]||'chart');
      const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','personal-tab-icon');svg.setAttribute('aria-hidden','true');
      if(paths[icon])svg.innerHTML=paths[icon];else{const use=document.createElementNS(ns,'use');use.setAttribute('href','#studio-'+icon);svg.append(use)}
      b.prepend(svg);
    }
  }
  toolbar('dashboardPanel',[['Ansicht anpassen',settingsDialog],['Rückgängig',undoDialog]]);
  toolbar('inventoryPanel',[['Gewichtsverlauf',weights]]);
  toolbar('jobsPanel',[['Projektvorlagen',templates],['Rückgängig',undoDialog]]);
  toolbar('statisticsPanel',[['Materialvergleich',compare]]);
  toolbar('settingsPanel',[['Ansicht & Farbschema',settingsDialog],['Rückgängig',undoDialog]]);
  document.addEventListener('click',e=>{const b=e.target.closest('[data-check-plan],[data-check-print]');if(b)checklist(b.dataset.checkPlan||b.dataset.checkPrint,Boolean(b.dataset.checkPrint))});
  decorateTabs();applyPrefs();
  const alerts=$('dashboardAlerts');if(alerts)new MutationObserver(applyPrefs).observe(alerts,{childList:true});
  window.addEventListener('storage',e=>{if(e.key===prefKey)location.reload()});
})();
