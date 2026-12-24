// Simulation, Prognose, Qualität, Dateiversionen, QR-Scan und Dashboard-Widgets.
(()=>{
  'use strict';
  const app=window.FilamentQuickBridge,c=window.FilamentInsightsCore;
  if(!app||!c)return;
  const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID(),num=v=>Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:1}),
    money=v=>Number(v||0).toLocaleString('de-DE',{style:'currency',currency:'EUR'}),today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){
    if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);
    else if(v!==false&&v!=null)n.setAttribute(k,v===true?'':v);
  }n.append(...children.filter(x=>x!=null));return n};
  const btn=(text,fn,cls='small-btn')=>el('button',{type:'button',class:cls,text,onclick:fn});
  const field=(text,node)=>el('label',{class:'insight-field'},el('span',{text}),node);
  const input=(value='',type='text',attrs={})=>{const n=el('input',{type,...attrs});n.value=value;return n};
  const select=(options,value='')=>{const n=el('select');for(const [id,label] of options)n.add(new Option(label,id));if(value)n.value=value;return n};
  const stack=(...nodes)=>el('div',{class:'insight-stack'},...nodes);
  const dialog=el('dialog',{class:'personal-dialog insight-dialog'});document.body.append(dialog);
  let onSave=null,cleanup=()=>{};
  function modal(title,description,body,save){
    cleanup();cleanup=()=>{};onSave=save?.[1]||null;dialog.replaceChildren();
    const form=el('form',{method:'dialog'},el('header',{},el('h2',{text:title}),el('p',{text:description})),
      el('div',{class:'personal-body'},body));
    const footer=el('footer',{class:'personal-actions'},btn('Schließen',()=>dialog.close()));
    if(save)footer.append(el('button',{type:'submit',class:'button primary',text:save[0]}));
    form.append(footer);form.addEventListener('submit',e=>{e.preventDefault();onSave?.()});
    dialog.append(form);if(!dialog.open)dialog.showModal();
  }
  dialog.addEventListener('close',()=>{cleanup();cleanup=()=>{}});
  const notify=t=>app.showNotice(t);
  const label=s=>[s.brand,s.type,s.color].filter(Boolean).join(' · ');
  const spoolOptions=s=>s.map(x=>[x.id,label(x)+' · '+num(x.currentWeight)+' '+(x.unit==='ml'?'ml':'g')]);
  function toolbar(panel,items){
    const head=$(panel)?.querySelector(':scope > .panel-heading');if(!head)return;
    head.after(el('div',{class:'personal-toolbar insight-toolbar'},...items.map(([t,f])=>btn(t,f))));
  }
  function simulate(){
    const {spools,printers,settings}=app.state(),body=stack();
    if(!spools.length){modal('Drucksimulation','Kosten vorab vergleichen.',el('p',{text:'Füge zuerst Material zum Lager hinzu.'}));return}
    const grid=el('div',{class:'insight-scenarios'}),scenarios=[];
    function scenario(title){
      const card=el('section',{class:'insight-card'},el('h3',{text:title})),rows=stack(),printer=select([['','Kein Drucker'],...printers.map(p=>[p.id,p.brand+' '+p.model])]),
        hours=input('0','number',{min:0,step:1}),minutes=input('0','number',{min:0,max:59,step:1}),result=el('div',{class:'insight-result','aria-live':'polite'});
      const items=[];
      function update(){
        const materials=items.map(r=>{const s=spools.find(x=>x.id===r.spool.value);return {quantity:Number(r.qty.value)||0,price:s?.price,nominal:s?.nominalWeight,type:s?.type,s}});
        const p=printers.find(x=>x.id===printer.value),h=(Number(hours.value)||0)+(Number(minutes.value)||0)/60;
        const v=c.simulate(materials,p,h,settings.electricityRate);
        const demand=new Map();for(const m of materials)if(m.s)demand.set(m.s.id,(demand.get(m.s.id)||0)+m.quantity);
        const short=[...demand].filter(([id,q])=>q>Number(spools.find(s=>s.id===id)?.currentWeight||0));
        result.replaceChildren(el('strong',{text:'Gesamt '+money(v.total)}),
          el('small',{text:'Material '+money(v.material)+' · Maschine '+money(v.machine)+' · Strom '+(v.energyKnown?money(v.energy):'nicht erfasst')}),
          ...(short.length?[el('p',{class:'insight-warning',text:'Mindestens eine Rolle hat zu wenig Bestand.'})]:[]));
      }
      function add(){
        const spool=select(spoolOptions(spools)),qty=input('','number',{min:0,step:0.1,placeholder:'Menge'}),unit=el('small');
        const row=el('div',{class:'insight-material-row'},field('Material',spool),field('Menge',qty),unit);
        const item={spool,qty};items.push(item);
        function changed(){unit.textContent=spools.find(s=>s.id===spool.value)?.unit==='ml'?'ml':'g';update()}
        row.append(btn('Entfernen',()=>{items.splice(items.indexOf(item),1);row.remove();update()}));
        spool.addEventListener('change',changed);qty.addEventListener('input',update);rows.append(row);changed();
      }
      card.append(rows,btn('Material hinzufügen',add),field('Drucker',printer),
        el('div',{class:'insight-inline'},field('Stunden',hours),field('Minuten',minutes)),result);
      printer.addEventListener('change',update);hours.addEventListener('input',update);minutes.addEventListener('input',update);
      add();grid.append(card);scenarios.push({card,printer,hours,minutes});
    }
    scenario('Variante A');scenario('Variante B');
    body.append(grid,el('small',{text:'Preise beruhen auf den gespeicherten Material-, Maschinen- und Stromwerten. Fehlende Werte sind in der Summe nicht enthalten. Es wird nichts gebucht.'}));
    modal('Drucksimulation','Vergleiche zwei Varianten mit beliebig vielen Materialien.',body);
  }
  function forecastRows(days=30){
    const s=app.state();return c.forecast(s.spools,s.jobs,s.plans,{today:today(),days,key:app.productKey,
      threshold:x=>x.materialKind==='resin'?(x.unit==='ml'?s.settings.thresholdResinMl:s.settings.thresholdResinG):s.settings.thresholdFilament});
  }
  function forecast(){
    const period=select([['30','30 Tage'],['60','60 Tage'],['90','90 Tage'],['180','180 Tage']],'30'),list=stack();
    function render(){
      const rows=forecastRows(Number(period.value)).sort((a,b)=>(a.daysLeft??Infinity)-(b.daysLeft??Infinity)||label(a.spool).localeCompare(label(b.spool),'de'));
      list.replaceChildren();if(!rows.length)list.append(el('p',{text:'Noch kein Material im Lager.'}));
      for(const r of rows)list.append(el('article',{class:'insight-card'},
        el('strong',{text:label(r.spool)}),el('p',{text:'Bestand '+num(r.stock)+' '+r.unit+' · geplant '+num(r.planned)+' '+r.unit}),
        el('p',{text:r.stock<=r.threshold?'Mindestbestand erreicht.':r.daysLeft===null?'Keine Verbrauchsdaten im Zeitraum.':r.daysLeft<1?'Mindestbestand bald erreicht.':
          'Mindestbestand voraussichtlich in '+Math.ceil(r.daysLeft)+' Tagen.'}),
        el('small',{text:r.observed?num(r.used)+' '+r.unit+' in '+r.observed+' Beobachtungstagen · Ø '+num(r.rate)+' '+r.unit+'/Tag':'Für eine Prognose zuerst Drucke erfassen.'}),
        r.observed&&r.observed<7?el('small',{text:'Kurzer Beobachtungszeitraum. Prognose besonders unsicher.'}):null,
        r.planned>0?el('small',{text:'Nach allen geplanten Drucken rechnerisch '+num(r.afterPlans)+' '+r.unit+'.'}):null));
    }
    period.addEventListener('change',render);render();
    modal('Verbrauchsprognose','Schätzung bis zum Mindestbestand aus erfassten Verbräuchen. Planmengen werden separat gezeigt.',stack(field('Beobachtungszeitraum',period),list));
  }
  const issues=['Haftung','Schichtversatz','Stringing','Oberfläche','Maßhaltigkeit','Stützen','Sonstiges'];
  function saveQuality(id,value){
    const group=app.state().jobs.filter(j=>(j.printId||j.id)===id);if(!group.length)return false;
    const previous=group.map(j=>j.quality);
    for(const j of group){if(value)j.quality=value;else delete j.quality}
    try{app.saveJobs();renderWidgets();return true}
    catch{
      group.forEach((j,i)=>{if(previous[i]===undefined)delete j.quality;else j.quality=previous[i]});
      notify('Bewertung konnte nicht gespeichert werden.');return false;
    }
  }
  function quality(id){
    const s=app.state(),group=s.jobs.filter(j=>(j.printId||j.id)===id);if(!group.length)return;
    const q=group.find(j=>j.quality)?.quality||{},rating=select([['','Keine Bewertung'],...[1,2,3,4,5].map(n=>[String(n),n+' / 5'])],String(q.rating||'')),
      note=el('textarea',{rows:3,maxlength:1500}),checks=stack();note.value=q.note||'';
    const boxes=issues.map(text=>{const box=input('','checkbox');box.checked=(q.issues||[]).includes(text);
      checks.append(el('label',{class:'insight-check'},box,text));return [text,box]});
    modal('Druckqualität bewerten',group[0].name||'Druckauftrag',stack(field('Gesamtbewertung',rating),
      el('strong',{text:'Beobachtungen'}),checks,field('Notiz',note)),['Bewertung speichern',()=>{
      const value=rating.value?{rating:Number(rating.value),issues:boxes.filter(([,b])=>b.checked).map(([t])=>t),note:note.value.trim(),at:new Date().toISOString()}:null;
      if(saveQuality(id,value)){dialog.close();notify('Druckbewertung gespeichert')}
    }]);
  }
  function qualityOverview(initialId=''){
    if(typeof initialId!=='string')initialId='';
    const rows=c.qualityRows(app.state().jobs),drafts=new Map(),dirty=new Set(),expanded=new Set(),list=stack(),
      summary=el('p',{class:'quality-summary','aria-live':'polite'}),status=el('p',{class:'quality-feedback','aria-live':'polite'}),
      filter=select([['unrated','Unbewertet'],['all','Alle Drucke'],['rated','Bewertet']],initialId?'all':'unrated'),
      search=input('','search',{placeholder:'Druck suchen …'});
    const draftFor=r=>{
      if(!drafts.has(r.id))drafts.set(r.id,{rating:Number(r.quality?.rating)||0,issues:[...(r.quality?.issues||[])],note:r.quality?.note||''});
      return drafts.get(r.id);
    };
    const visible=()=>rows.filter(r=>(filter.value==='all'||(filter.value==='rated')===Boolean(r.quality?.rating))&&
      [r.name,r.date,r.printer].join(' ').toLocaleLowerCase('de').includes(search.value.trim().toLocaleLowerCase('de')));
    function updateSummary(){
      const rated=rows.filter(r=>r.quality?.rating),avg=rated.length?num(rated.reduce((n,r)=>n+Number(r.quality.rating),0)/rated.length):'';
      summary.textContent=rated.length+' bewertet · '+(rows.length-rated.length)+' offen'+(rated.length?' · Ø '+avg+' / 5':'');
    }
    function saveRow(r,next){
      const d=draftFor(r);if(!d.rating){status.textContent='Bitte zuerst 1 bis 5 Punkte wählen.';return}
      const value={rating:d.rating,issues:[...d.issues],note:d.note.trim(),at:new Date().toISOString()};
      const before=visible(),index=before.findIndex(x=>x.id===r.id),following=before.slice(index+1).find(x=>x.id!==r.id);
      if(!saveQuality(r.id,value))return;
      const top=dialog.scrollTop;r.quality=value;dirty.delete(r.id);status.textContent='Bewertung für „'+r.name+'“ gespeichert.';
      render();dialog.scrollTop=top;
      const target=next&&following?following.id:r.id;
      const card=[...list.children].find(n=>n.dataset.qualityId===target);
      if(card){card.scrollIntoView({block:'nearest'});if(next)card.querySelector('.quality-score button')?.focus({preventScroll:true})}
      else if(next)status.scrollIntoView({block:'nearest'});
    }
    function render(){
      updateSummary();list.replaceChildren();const shown=visible();
      if(!shown.length)list.append(el('p',{text:filter.value==='unrated'?'Keine unbewerteten passenden Drucke.':'Keine passenden Drucke.'}));
      for(const r of shown){
        const d=draftFor(r),score=el('div',{class:'quality-score','aria-label':'Bewertung von 1 bis 5'}),
          card=el('article',{class:'quality-card', 'data-quality-id':r.id},el('strong',{text:r.name}),
            el('small',{text:[r.date||'Datum fehlt',r.printer,r.quality?.rating?'Gespeichert · '+r.quality.rating+'/5':'Unbewertet'].filter(Boolean).join(' · ')}));
        function paint(){
          score.replaceChildren();
          for(let n=1;n<=5;n++){
            const b=btn(String(n),()=>{d.rating=n;dirty.add(r.id);paint();score.children[n-1]?.focus({preventScroll:true})},'quality-score-button');
            b.setAttribute('aria-pressed',String(d.rating===n));b.setAttribute('aria-label',n+' von 5 Punkten');score.append(b);
          }
        }paint();
        const details=el('details',{class:'quality-details'},el('summary',{text:'Beobachtungen und Notiz'})),checks=stack();
        for(const issue of issues){
          const box=input('','checkbox');box.checked=d.issues.includes(issue);
          box.onchange=()=>{d.issues=box.checked?[...d.issues,issue]:d.issues.filter(x=>x!==issue);dirty.add(r.id)};
          checks.append(el('label',{class:'insight-check'},box,issue));
        }
        const note=el('textarea',{rows:3,maxlength:1500,placeholder:'Was möchtest du verbessern?'});note.value=d.note;
        note.oninput=()=>{d.note=note.value;dirty.add(r.id)};
        if(expanded.has(r.id)||d.issues.length||d.note)details.open=true;
        details.ontoggle=()=>{if(details.open)expanded.add(r.id);else expanded.delete(r.id)};
        details.append(checks,field('Notiz',note));
        const actions=el('div',{class:'quality-actions'},
          btn('Speichern',()=>saveRow(r,false)),btn('Speichern & weiter',()=>saveRow(r,true),'button primary'));
        if(r.quality?.rating)actions.prepend(btn('Bewertung entfernen',()=>{
          if(!confirm('Diese Bewertung entfernen?')||!saveQuality(r.id,null))return;
          r.quality=null;drafts.delete(r.id);dirty.delete(r.id);const top=dialog.scrollTop;
          status.textContent='Bewertung entfernt.';render();dialog.scrollTop=top;
        }));
        card.append(score,details,actions);
        list.append(card);
      }
    }
    filter.onchange=render;search.oninput=render;render();
    modal('Druckqualität','Mehrere Drucke direkt in der Liste bewerten. Jede Bewertung wird einzeln gespeichert.',
      stack(summary,el('div',{class:'quality-filters'},field('Anzeigen',filter),field('Suche',search)),status,list));
    const canClose=()=>!dirty.size||confirm('Es gibt ungespeicherte Bewertungen. Fenster trotzdem schließen?');
    const close=dialog.querySelector('footer button');close.replaceWith(btn('Schließen',()=>{if(canClose())dialog.close()}));
    const header=dialog.querySelector('header');header.classList.add('quality-header');
    header.append(btn('Schließen',()=>{if(canClose())dialog.close()}));
    const cancel=e=>{if(!canClose())e.preventDefault()};
    dialog.addEventListener('cancel',cancel);
    dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',cancel),{once:true});
    if(initialId){
      const card=[...list.children].find(n=>n.dataset.qualityId===initialId);
      if(card){card.scrollIntoView({block:'nearest'});card.querySelector('.quality-score button')?.focus({preventScroll:true})}
    }
  }
  function versions(id){
    const lib=window.FilamentLibraryBridge,ui=window.FilamentLibraryUI,entry=lib?.entries().find(e=>e.id===id);
    if(!entry)return;
    const draft=structuredClone(Array.isArray(entry.versions)?entry.versions:[]),list=stack(),name=input('', 'text',{maxlength:80}),
      filename=input('', 'text',{maxlength:200}),note=input('', 'text',{maxlength:300}),url=input('', 'url',{placeholder:'https://…'}),
      file=input('','file'),suggest=stack();
    let editing='';
    name.placeholder='z. B. V2';filename.placeholder='Dateiname.stl';
    file.addEventListener('change',()=>{if(!file.files[0])return;filename.value=file.files[0].name;if(!name.value)name.value=c.versionLabel(filename.value)});
    function render(){
      list.replaceChildren();
      if(!draft.length)list.append(el('small',{text:'Noch keine Versionen angelegt.'}));
      for(const v of draft){
        const preferred=input('','checkbox');preferred.checked=!!v.preferred;
        preferred.addEventListener('change',()=>{for(const x of draft)x.preferred=x===v&&preferred.checked;render()});
        const card=el('div',{class:'personal-line'},el('strong',{text:v.name}),el('small',{text:[v.filename,v.note].filter(Boolean).join(' · ')}),
          el('label',{class:'insight-check'},preferred,'Bevorzugt'));
        const link=window.FilamentLibraryCore.safeUrl(v.url);
        if(link)card.append(el('a',{href:link,target:'_blank',rel:'noopener noreferrer',class:'small-btn',text:'Quelllink'}));
        const matches=(ui?.localFiles(id)||[]).filter(f=>f.name===v.filename);
        if(matches.length===1)card.append(btn('Lokale Datei herunterladen',()=>ui.download(matches[0])));
        card.append(btn('Bearbeiten',()=>{editing=v.id;name.value=v.name;filename.value=v.filename||'';note.value=v.note||'';url.value=v.url||'';name.focus()}));
        card.append(btn('Entfernen',()=>{draft.splice(draft.indexOf(v),1);render()}));list.append(card);
      }
    }
    function add(){
      const link=url.value.trim(),safe=link?window.FilamentLibraryCore.safeUrl(link):'';
      if(!name.value.trim()||(!filename.value.trim()&&!safe)||link&&!safe){notify('Versionsname und Datei oder gültigen Link angeben.');return}
      const old=draft.find(v=>v.id===editing);
      const value={id:old?.id||uid(),name:name.value.trim(),filename:filename.value.trim(),note:note.value.trim(),url:safe,
        addedAt:old?.addedAt||today(),preferred:old?!!old.preferred:!draft.length};
      if(old)draft[draft.indexOf(old)]=value;else draft.push(value);
      editing='';
      name.value=filename.value=note.value=url.value=file.value='';render();
    }
    for(const f of ui?.localFiles(id)||[]){
      if(draft.some(v=>v.filename===f.name))continue;
      suggest.append(btn('Übernehmen · '+f.name,()=>{filename.value=f.name;name.value=c.versionLabel(f.name)||'V'+(draft.length+1);name.focus()}));
    }
    render();modal('Dateiversionen',entry.title+' · Versionsangaben werden synchronisiert. Dateien bleiben auf dem jeweiligen Gerät.',
      stack(list,el('h3',{text:'Version ergänzen'}),field('Versionsname',name),field('Dateiname',filename),field('Datei auswählen (nur Name)',file),
        field('Quelllink optional',url),field('Änderungen',note),btn('Version zur Liste',add),
        ...(suggest.childElementCount?[el('strong',{text:'Dateien aus diesem Ordner'}),suggest]:[])),
      ['Versionen speichern',()=>{
        if(name.value.trim()||filename.value.trim()||url.value.trim()){notify('Bitte die neue Version zuerst zur Liste hinzufügen.');return}
        try{lib.save(lib.entries().map(e=>e.id===id?{...e,versions:draft}:e));ui?.refresh();dialog.close();notify('Dateiversionen gespeichert')}catch(e){notify(e.message||'Speichern fehlgeschlagen.')}
      }]);
  }
  function scan(){
    const video=el('video',{class:'insight-video',playsinline:true,muted:true,hidden:true}),status=el('p',{'aria-live':'polite',text:'Kamera starten, ein QR-Bild auswählen oder den Etikett-Link einfügen.'}),
      paste=input('','text',{placeholder:'https://…#rolle=…'}),photo=input('','file',{accept:'image/*'}),canvas=el('canvas');
    let stream=null,frame=0,active=true;
    const stop=()=>{active=false;cancelAnimationFrame(frame);if(stream)stream.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;stream=null};
    function accept(value){
      const id=c.qrId(value);if(!id){status.textContent='Kein gültiger Rollen-QR-Code.';return false}
      if(!app.state().spools.some(s=>s.id===id)){status.textContent='Gebinde nicht auf diesem Gerät gefunden. Bitte den Abgleich prüfen.';return false}
      stop();dialog.close();window.FilamentWorkshop.openLabel(id);return true;
    }
    function decode(source,w,h){
      if(!w||!h||!window.jsQR)return false;
      const scale=Math.min(1,1200/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,canvas.width,canvas.height);
      const data=ctx.getImageData(0,0,canvas.width,canvas.height);
      const code=jsQR(data.data,data.width,data.height,{inversionAttempts:'dontInvert'});
      return code?accept(code.data):false;
    }
    async function start(){
      if(!navigator.mediaDevices?.getUserMedia){status.textContent='Kamerazugriff hier nicht verfügbar. Verwende ein QR-Bild oder den Etikett-Link.';return}
      try{
        if(stream)return;active=true;const obtained=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        if(!active||!dialog.open){obtained.getTracks().forEach(t=>t.stop());return}
        stream=obtained;video.srcObject=stream;video.muted=true;video.hidden=false;await video.play();status.textContent='QR-Code vor die Kamera halten.';
        let last=0;const tick=t=>{if(!active)return;if(t-last>250&&video.readyState>=2){last=t;try{if(decode(video,video.videoWidth,video.videoHeight))return}catch{}}
          frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);
      }catch{stop();status.textContent='Kamera nicht freigegeben oder nicht verfügbar. QR-Bild oder Link funktionieren ebenfalls.'}
    }
    photo.addEventListener('change',async()=>{
      const f=photo.files[0];if(!f)return;
      try{
        if(f.size>20*1024*1024)throw Error();
        if(window.createImageBitmap){
          const bitmap=await createImageBitmap(f);try{if(!decode(bitmap,bitmap.width,bitmap.height))status.textContent='Kein passender QR-Code im Bild gefunden.'}finally{bitmap.close()}
        }else{
          const url=URL.createObjectURL(f);try{const image=new Image();image.src=url;await image.decode();
            if(!decode(image,image.naturalWidth,image.naturalHeight))status.textContent='Kein passender QR-Code im Bild gefunden.'}finally{URL.revokeObjectURL(url)}
        }
      }
      catch{status.textContent='Bild konnte nicht gelesen werden.'}finally{photo.value=''}
    });
    modal('QR-Schnellzugriff','Etiketten werden auf diesem Gerät gelesen. Es werden keine Bilder hochgeladen.',
      stack(video,btn('Kamera starten',start),field('QR-Bild auswählen',photo),field('Etikett-Link',paste),btn('Link öffnen',()=>accept(paste.value)),status));
    cleanup=stop;
  }
  const widgetTypes={forecast:'Verbrauchsprognose',plans:'Nächste Drucke',low:'Niedriger Bestand',
    quality:'Druckqualität',usage:'Verbrauch im Zeitraum',projects:'Aktive Projekte'};
  const widgetHost=el('section',{class:'insight-widgets','aria-label':'Eigene Dashboard-Widgets'});
  const widgets=()=>{const v=app.state().settings.dashboardWidgets;return Array.isArray(v)?v.filter(w=>w&&Object.hasOwn(widgetTypes,w.type)):[]};
  function renderWidgets(){
    const list=widgets(),s=app.state();widgetHost.replaceChildren();
    if(!list.length){widgetHost.hidden=true;return}widgetHost.hidden=false;
    for(const w of list){
      const card=el('article',{class:'dashboard-surface insight-widget'},el('h3',{text:w.title||widgetTypes[w.type]})),body=stack();
      const days=Math.max(1,Math.min(365,Number(w.days)||30)),printer=w.printerId||'',type=w.materialType||'';
      const matches=sp=>!type||String(sp?.type||'')===type;
      const rows=forecastRows(days).filter(r=>matches(r.spool));
      const add=(a,b)=>body.append(el('div',{class:'insight-widget-line'},el('span',{text:a}),el('strong',{text:b})));
      if(w.type==='forecast'){
        const soon=rows.filter(r=>r.daysLeft!==null).sort((a,b)=>a.daysLeft-b.daysLeft).slice(0,4);
        for(const r of soon)add(label(r.spool),Math.ceil(r.daysLeft)+' Tage');
        if(!soon.length)body.append(el('small',{text:'Keine Verbrauchsdaten.'}));
      }else if(w.type==='low'){
        const low=rows.filter(r=>r.stock<=r.threshold).sort((a,b)=>a.stock-b.stock).slice(0,5);
        for(const r of low)add(label(r.spool),num(r.stock)+' '+r.unit);
        if(!low.length)body.append(el('small',{text:'Kein niedriger Bestand.'}));
      }else if(w.type==='plans'){
        const end=c.day(today())+days;
        const plans=s.plans.filter(p=>!p.draft&&(!printer||p.printerId===printer)&&
          (!p.date||c.day(p.date)<=end)).sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(0,5);
        for(const p of plans)add(p.name||'Druck',p.date||'Ohne Termin');
        if(!plans.length)body.append(el('small',{text:'Keine passenden Planungen.'}));
      }else if(w.type==='quality'){
        const q=c.qualityRows(s.jobs).filter(r=>r.quality?.rating&&c.day(r.date)>=c.day(today())-days+1&&c.day(r.date)<=c.day(today())&&(!printer||s.jobs.some(j=>(j.printId||j.id)===r.id&&j.printerId===printer)));
        add('Bewertete Drucke',String(q.length));if(q.length)add('Durchschnitt',num(q.reduce((n,r)=>n+Number(r.quality.rating),0)/q.length)+' / 5');
      }else if(w.type==='usage'){
        const sums=new Map(),end=c.day(today());
        for(const j of s.jobs){
          const d=c.day(j.date),sp=s.spools.find(x=>x.id===j.spoolId);
          if(!Number.isFinite(d)||d<end-days+1||d>end||type&&(sp?.type||j.filamentType)!==type)continue;
          const unit=j.unit==='ml'?'ml':'g';sums.set(unit,(sums.get(unit)||0)+c.positive(j.quantity??j.grams));
        }
        for(const [unit,q] of sums)add('Verbrauch · '+unit,num(q)+' '+unit);
        if(!sums.size)body.append(el('small',{text:'Keine Materialien vorhanden.'}));
      }else if(w.type==='projects'){
        for(const p of s.projects.filter(p=>p.status!=='completed').slice(0,5)){
          const plans=s.plans.filter(x=>x.projectId===p.id).length;add(p.name,plans+' geplant');
        }
        if(!s.projects.some(p=>p.status!=='completed'))body.append(el('small',{text:'Keine aktiven Projekte.'}));
      }
      card.append(body);widgetHost.append(card);
    }
  }
  function configureWidgets(){
    const draft=structuredClone(widgets()),list=stack(),s=app.state();
    const materialTypes=[...new Set(s.spools.map(x=>x.type).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'));
    function render(){
      list.replaceChildren();
      draft.forEach((w,i)=>{
        const kind=select(Object.entries(widgetTypes),w.type),title=input(w.title||'','text',{maxlength:60,placeholder:'Optionaler Titel'}),
          period=select([['7','7 Tage'],['30','30 Tage'],['60','60 Tage'],['90','90 Tage'],['180','180 Tage'],['365','365 Tage']],String(w.days||30)),
          printer=select([['','Alle Drucker'],...s.printers.map(p=>[p.id,p.brand+' '+p.model])],w.printerId||''),
          material=select([['','Alle Materialarten'],...materialTypes.map(t=>[t,t])],w.materialType||'');
        kind.onchange=()=>{w.type=kind.value;render()};title.oninput=()=>w.title=title.value;
        period.onchange=()=>w.days=Number(period.value);printer.onchange=()=>w.printerId=printer.value;material.onchange=()=>w.materialType=material.value;
        const up=btn('↑',()=>{[draft[i-1],draft[i]]=[draft[i],draft[i-1]];render()}),down=btn('↓',()=>{[draft[i+1],draft[i]]=[draft[i],draft[i+1]];render()});
        up.disabled=i===0;down.disabled=i===draft.length-1;up.setAttribute('aria-label','Widget nach oben');down.setAttribute('aria-label','Widget nach unten');
        list.append(el('section',{class:'insight-card'},field('Widget',kind),field('Eigener Titel',title),
          ...(['forecast','plans','quality','usage'].includes(w.type)?[field('Zeitraum',period)]:[]),
          ...(['plans','quality'].includes(w.type)?[field('Drucker',printer)]:[]),
          ...(['forecast','low','usage'].includes(w.type)?[field('Materialart',material)]:[]),
          el('div',{class:'personal-actions'},up,down,btn('Entfernen',()=>{draft.splice(i,1);render()}))));
      });
    }
    render();modal('Dashboard-Widgets','Wähle Inhalte, Titel und Reihenfolge für deine Übersicht.',
      stack(list,btn('Widget hinzufügen',()=>{if(draft.length>=8){notify('Höchstens acht Widgets möglich.');return}draft.push({id:uid(),type:'forecast',days:30});render()})),
      ['Widgets speichern',()=>{
        const previous=s.settings.dashboardWidgets;
        try{s.settings.dashboardWidgets=draft.map(w=>({...w,title:String(w.title||'').trim()}));app.saveSettings();renderWidgets();dialog.close();notify('Widgets gespeichert')}
        catch{if(previous===undefined)delete s.settings.dashboardWidgets;else s.settings.dashboardWidgets=previous;notify('Widgets konnten nicht gespeichert werden.')}
      }]);
  }
  toolbar('dashboardPanel',[['Widgets anpassen',configureWidgets],['QR scannen',scan]]);
  toolbar('inventoryPanel',[['QR scannen',scan],['Verbrauchsprognose',forecast]]);
  toolbar('jobsPanel',[['Drucksimulation',simulate],['Druckqualität',qualityOverview]]);
  toolbar('statisticsPanel',[['Verbrauchsprognose',forecast],['Druckqualität',qualityOverview]]);
  $('dashOverview')?.append(widgetHost);
  document.addEventListener('click',e=>{
    const q=e.target.closest('[data-quality-print]'),v=e.target.closest('[data-library-versions]');
    if(q)qualityOverview(q.dataset.qualityPrint);if(v)versions(v.dataset.libraryVersions);
    if(e.target.closest('#tabDashboard'))setTimeout(renderWidgets,0);
  });
  window.addEventListener('filament-workbench-change',renderWidgets);
  window.addEventListener('storage',renderWidgets);
  renderWidgets();
  window.FilamentInsightsUI={simulate,forecast,quality,versions,scan,configureWidgets};
})();
