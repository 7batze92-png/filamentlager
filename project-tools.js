// Projekte verbinden Pläne und erfasste Drucke. Bestände bleiben bei den einzelnen Drucken.
window.createProjectTools = function (ctx) {
  const { getProjects, getJobs, getPlans, getSpools, getPrinters, getParts, saveProjects, saveLinks,
    openPlanEditor, openJobEditor, openCompletedJobEditor, repeatPrint, fillJobProject, fillPlanProject,
    printerTools, costPerUnit, unitOf, isResin, jobQuantity, jobUnit, jobSpoolLabel,
    machineCostFor, esc, money, amount, formatDate, formatDuration, showNotice } = ctx;
  const el = id => document.getElementById(id);
  const number = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  const project = id => getProjects().find(p => p.id === id);
  const printKey = j => j.printId || j.id;
  const uid = () => crypto.randomUUID();
  const expanded = new Set();
  const flow = window.FilamentProjectWorkflow;
  const bom = window.FilamentProjectBom?.init({ getProjects,
    getParts: () => getParts?.() || [], saveProjects, money, showNotice });
  let projectView = 'active';
  const isCompleted = p => p?.status === 'completed';
  function today() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  }
  function prints() {
    const groups = new Map();
    for (const j of getJobs()) {
      const id = printKey(j); if (!id) continue;
      if (!groups.has(id)) groups.set(id, { id, entries: [], name: j.name || 'Druckauftrag',
        date: j.date, result: j.result, projectId: j.projectId || '', hours: 0 });
      const g = groups.get(id); g.entries.push(j);
      g.hours = Math.max(g.hours, number(j.durationHours));
      if (!g.projectId && j.projectId) g.projectId = j.projectId;
      if (j.result === 'partial' && g.result !== 'failed') g.result = 'partial';
      if (j.result === 'failed') g.result = 'failed';
    }
    return [...groups.values()];
  }
  function fillSelect(id, selected = '') {
    const select = el(id); if (!select) return;
    select.replaceChildren(new Option('Kein Projekt', ''));
    for (const p of getProjects().slice().sort((a,b) => String(a.name).localeCompare(String(b.name),'de'))) {
      if (!isCompleted(p) || p.id === selected) select.add(new Option(p.name + (isCompleted(p) ? ' · abgeschlossen' : ''), p.id));
    }
    select.value = project(selected) ? selected : '';
  }
  function plannedEstimate(plan) {
    const spools = getSpools(), items = Array.isArray(plan.materials) && plan.materials.length ?
      plan.materials.map(m => ({ ...m, unit: 'g' })) :
      [{ spoolId: plan.spoolId, spoolLabel: plan.spoolLabel, quantity: plan.quantity, unit: plan.unit || 'g' }];
    let material = 0, incomplete = false;
    const materials = [];
    for (const item of items) {
      const spool = spools.find(s => s.id === item.spoolId), q = number(item.quantity);
      if (!spool || unitOf(spool) !== (item.unit || 'g') || !(Number(spool.price)>0) || !q) incomplete = true;
      else material += q * costPerUnit(spool);
      if (spool && !isResin(spool)) materials.push({ type: spool.type, quantity: q });
    }
    const printer = getPrinters().find(p => p.id === plan.printerId), hours = number(plan.durationHours);
    if (!printer || !hours) incomplete = true;
    const machine = printer ? machineCostFor(printer.id, hours) : 0;
    const energy = printerTools.energy(printer, hours, materials);
    if (!energy.configured) incomplete = true;
    const post = number(plan.advanced?.postCost);
    return { material, machine, electricity: energy.cost, post, total: material + machine + energy.cost + post,
      incomplete, items, hours };
  }
  function actualEstimate(print) {
    let total = 0, material = 0, machine = 0, electricity = 0, incomplete = false;
    for (const j of print.entries) {
      if (j.cost == null || !Number.isFinite(Number(j.cost))) incomplete = true;
      else total += number(j.cost);
      machine += number(j.machineCost); electricity += number(j.electricityCost);
      material += j.materialCost == null ? Math.max(0, number(j.cost)-number(j.machineCost)-number(j.electricityCost)-number(j.advanced?.postCost)) : number(j.materialCost);
    }
    return { total, material, machine, electricity, incomplete };
  }
  function render() {
    const container = el('projectList'); if (!container) return;
    const allPrints = prints(), plans = getPlans(), projects = getProjects();
    const archived = projects.filter(isCompleted), active = projects.filter(p => !isCompleted(p));
    const switcher = '<div class="project-views" role="group" aria-label="Projektansicht">'+
      '<button class="small-btn" data-project-view="active" aria-pressed="'+(projectView==='active')+'">Aktive Projekte · '+active.length+'</button>'+
      '<button class="small-btn" data-project-view="archive" aria-pressed="'+(projectView==='archive')+'">Archiv · '+archived.length+'</button></div>';
    const visible = projectView === 'archive' ? archived : active;
    if (!visible.length) {
      container.innerHTML = switcher + (projectView === 'archive' ?
        '<div class="tab-empty"><strong>Keine abgeschlossenen Projekte</strong>Abgeschlossene Projekte erscheinen hier mit ihrer Historie.</div>' :
        '<div class="tab-empty"><strong>Keine aktiven Projekte</strong>Fasse mehrere geplante und fertige Drucke in einem Projekt zusammen.</div>');
      return;
    }
    container.innerHTML = switcher + visible.slice().sort((a,b) =>
      (projectView==='archive' ? String(b.completedAt||'').localeCompare(String(a.completedAt||'')) : 0) ||
      String(a.name).localeCompare(String(b.name),'de')).map(p => {
      const completed = allPrints.filter(j => j.projectId === p.id), planned = plans.filter(j => j.projectId === p.id);
      const success = completed.filter(j => j.result !== 'failed' && j.result !== 'partial').length, failed = completed.filter(j => j.result === 'failed').length, partial = completed.filter(j => j.result === 'partial').length;
      const totalCount = success + partial + planned.length, percent = totalCount ? Math.round(success/totalCount*100) : 0;
      const actual = completed.map(actualEstimate), estimates = planned.map(plannedEstimate);
      const sum = (rows, key) => rows.reduce((n,r) => n + number(r[key]),0);
      const actualCost = sum(actual,'total'), plannedCost = sum(estimates,'total');
      const finance = flow.budget(p, actualCost, plannedCost);
      const incomplete = actual.some(x=>x.incomplete) || estimates.some(x=>x.incomplete) || Boolean(window.FilamentBomCore?.incomplete(p));
      const used = new Map(), expected = new Map();
      function add(map, label, unit, quantity) {
        const key = String(label || 'Unbekannt') + '|' + unit;
        const v = map.get(key) || { label: label || 'Unbekannt', unit, quantity: 0 };
        v.quantity += number(quantity); map.set(key,v);
      }
      for (const print of completed) for (const j of print.entries) add(used, jobSpoolLabel(j), jobUnit(j), jobQuantity(j));
      for (const estimate of estimates) for (const item of estimate.items) {
        const spool = getSpools().find(s => s.id === item.spoolId);
        const label = item.spoolLabel || (spool ? [spool.brand,spool.type,spool.color].filter(Boolean).join(' · ') : 'Unbekannt');
        add(expected,label,item.unit || 'g',item.quantity);
      }
      const materialList = (map, title) => map.size ? '<h4>'+title+'</h4><div class="project-materials">'+[...map.values()].sort((a,b)=>a.label.localeCompare(b.label,'de')).map(v =>
        '<div><span>'+esc(v.label)+'</span><strong>'+amount(v.quantity,v.unit)+'</strong></div>').join('')+'</div>' : '';
      const records = [
        ...completed.map((j,i)=>({ id:j.id, name:j.name, date:j.date, state:j.result==='failed'?'Fehlgeschlagen':j.result==='partial'?'Teilweise gedruckt':'Fertig',
          kind:'print', cost:actual[i].total, incomplete:actual[i].incomplete })),
        ...planned.map((j,i)=>({ id:j.id, name:j.name || 'Geplanter Druck', date:j.date, state:'Geplant',
          kind:'plan', cost:estimates[i].total, incomplete:estimates[i].incomplete }))
      ].sort((a,b)=>(a.date||'').localeCompare(b.date||''));
      const rows = records.map(r => '<div class="project-record"><div><strong>'+esc(r.name)+'</strong><div class="record-meta">'+formatDate(r.date)+' · '+r.state+' · '+money(r.cost)+(r.kind==='plan'?' geschätzt':'')+(r.incomplete?' · Angaben fehlen':'')+'</div></div>'+
        '<div class="record-actions">'+(r.kind==='print'?'<button class="small-btn" data-project-repeat="'+esc(r.id)+'">Wiederholen</button>':'')+
        '<button class="small-btn" data-project-open="'+esc(r.id)+'" data-kind="'+r.kind+'">Bearbeiten</button></div></div>').join('');
      const extras = (Array.isArray(p.extraCosts)?p.extraCosts:[]).filter(c=>c && ['actual','planned'].includes(c.status));
      const extraRows = extras.map(c=>'<div class="project-record"><span>'+esc(c.label)+' · '+(c.status==='planned'?'Geplant':'Erfasst')+'</span><strong>'+money(flow.lineCents(c)/100)+'</strong></div>').join('');
      const hours = completed.reduce((n,j)=>n+j.hours,0), planHours = planned.reduce((n,j)=>n+number(j.durationHours),0);
      return '<article class="record-card project-card"><div class="project-heading"><h3>'+esc(p.name)+'</h3><span class="planned-badge">'+(isCompleted(p)?'Abgeschlossen':success+' / '+totalCount+' fertig')+'</span></div>'+
        (isCompleted(p)?'<div class="record-meta">Abgeschlossen am '+formatDate(p.completedAt)+'</div>':'')+
        (p.description?'<p class="record-notes">'+esc(p.description)+'</p>':'')+
        '<progress class="project-progress" max="100" value="'+percent+'" aria-label="Projektfortschritt">'+percent+' %</progress>'+
        '<div class="record-meta">'+planned.length+' geplant · '+partial+' teilweise gedruckt · '+failed+' fehlgeschlagen</div>'+
        '<div class="project-costs"><div><span>Erfasst</span><strong>'+money(finance.actualTotal)+'</strong></div><div><span>Geplant</span><strong>'+money(plannedCost+finance.planned)+'</strong></div><div><span>Gesamtprognose'+(incomplete?' · unvollständig':'')+'</span><strong>'+money(finance.forecast)+'</strong></div></div>'+
        (finance.limit===null?'':'<div class="project-budget '+(finance.remaining<0?'project-over-budget':'')+'"><strong>Budget '+money(finance.limit)+'</strong><span>'+
          (finance.remaining<0?money(-finance.remaining)+' über Budget':money(finance.remaining)+' nach Planung verfügbar')+'</span></div>')+
        '<div class="record-meta">Druckzeit: '+formatDuration(hours)+' erfasst · '+formatDuration(planHours)+' geplant</div>'+
        (bom?.summary(p) ? '<div class="record-meta">Stückliste · '+esc(bom.summary(p))+'</div>' : '')+
        '<details class="project-details" data-project-details="'+esc(p.id)+'" '+(expanded.has(p.id)?'open':'')+'><summary>Aufträge und Auswertung</summary>'+
        (rows || '<p class="hint">Noch keine Drucke zugeordnet.</p>')+
        '<div class="record-meta">Erfasst: '+money(sum(actual,'material'))+' Material · '+money(sum(actual,'machine'))+' Maschine · '+money(sum(actual,'electricity'))+' Strom</div>'+
        '<div class="record-meta">Geplant: '+money(sum(estimates,'material'))+' Material · '+money(sum(estimates,'machine'))+' Maschine · '+money(sum(estimates,'electricity'))+' Strom</div>'+
        (extraRows?'<h4>Zusatzkosten</h4>'+extraRows:'')+materialList(used,'Verbrauch erfasst')+materialList(expected,'Verbrauch geplant')+
        '<p class="hint">Planwerte sind Schätzungen anhand der aktuellen Lager- und Druckerdaten. Fehlende Angaben ergeben unvollständige Kosten.</p></details>'+
        '<div class="project-actions">'+(isCompleted(p) ? '<button type="button" class="small-btn" data-project-reopen="'+esc(p.id)+'">Wieder öffnen</button>' :
        '<button type="button" class="small-btn project-action-main" data-project-plan="'+esc(p.id)+'">＋ Druck planen</button>'+
        '<button type="button" class="small-btn" data-project-job="'+esc(p.id)+'">Druck erfassen</button>')+
        '<button type="button" class="small-btn" data-project-bom="'+esc(p.id)+'">Stückliste</button>'+
        '<button type="button" class="small-btn" data-project-costs="'+esc(p.id)+'">Zusatzkosten</button>'+
        '<details class="project-more"><summary>Weitere Aktionen</summary><div class="project-more-actions">'+
        (!isCompleted(p) ? '<button type="button" class="small-btn" data-project-assign="'+esc(p.id)+'">Drucke zuordnen</button>'+
          '<button type="button" class="small-btn" data-project-complete="'+esc(p.id)+'">Projekt abschließen</button>' : '')+
        '<button type="button" class="small-btn" data-project-report="'+esc(p.id)+'">Bericht / PDF</button>'+
        '<button type="button" class="small-btn" data-project-edit="'+esc(p.id)+'">Projekt bearbeiten</button>'+
        '<button type="button" class="small-btn delete" data-project-delete="'+esc(p.id)+'">Projekt löschen</button></div></details></div></article>';
    }).join('');
    container.querySelectorAll('[data-project-details]').forEach(d => d.addEventListener('toggle', () => {
      if (d.open) expanded.add(d.dataset.projectDetails); else expanded.delete(d.dataset.projectDetails);
    }));
  }
  const dialog = '<dialog id="projectDialog"><div class="modal-head"><h2 id="projectTitle">Projekt</h2></div>'+
    '<form class="form" id="projectForm"><input type="hidden" id="projectId">'+
    '<div class="field full"><label for="projectName">Projektname</label><input id="projectName" maxlength="100" required></div>'+
    '<div class="field full"><label for="projectDescription">Beschreibung (optional)</label><textarea id="projectDescription" maxlength="500" rows="3"></textarea></div>'+
    '<div class="field full"><label for="projectBudget">Kostenbudget (€), optional</label><input id="projectBudget" type="number" min="0" max="1000000" step="0.01" placeholder="Kein Budget festgelegt"></div>'+
    '<div class="modal-actions"><button type="button" class="button" id="projectCancel">Abbrechen</button><button class="button primary" type="submit">Speichern</button></div></form></dialog>'+
    '<dialog id="projectAssignDialog"><div class="modal-head"><h2>Drucke zuordnen</h2><p id="projectAssignTitle"></p></div>'+
    '<form class="form" id="projectAssignForm"><input type="hidden" id="assignProjectId"><div class="field full" id="projectAssignList"></div>'+
    '<div class="modal-actions"><button type="button" class="button" id="projectAssignCancel">Abbrechen</button><button class="button primary" type="submit">Zuordnung speichern</button></div></form></dialog>';
  const costDialog = '<dialog id="projectCostDialog"><div class="modal-head"><h2>Projektkosten ergänzen</h2><p id="projectCostTitle"></p></div>'+
    '<div class="form"><div class="field full" id="projectCostList"></div></div>'+
    '<form class="form" id="projectCostForm"><input type="hidden" id="projectCostId">'+
    '<div class="field full"><label for="projectCostName">Bezeichnung</label><input id="projectCostName" required maxlength="100" placeholder="z. B. M3-Schrauben"></div>'+
    '<div class="field"><label for="projectCostCategory">Kategorie</label><select id="projectCostCategory"></select></div>'+
    '<div class="field"><label for="projectCostStatus">Status</label><select id="projectCostStatus"><option value="actual">Erfasst</option><option value="planned">Geplant</option></select></div>'+
    '<div class="field"><label for="projectCostQuantity">Anzahl</label><input id="projectCostQuantity" type="number" min="0.1" max="100000" step="0.1" required value="1"></div>'+
    '<div class="field"><label for="projectCostUnit">Preis je Einheit (€)</label><input id="projectCostUnit" type="number" min="0" max="1000000" step="0.01" required></div>'+
    '<div class="field full"><label for="projectCostNote">Notiz (optional)</label><input id="projectCostNote" maxlength="250"></div>'+
    '<div class="modal-actions"><button type="button" class="button" id="projectCostReset">Neuer Eintrag</button>'+
    '<button type="submit" class="button primary">Kosten speichern</button></div></form>'+
    '<div class="modal-actions"><button type="button" class="button" id="projectCostClose">Schließen</button></div></dialog>';
  document.body.insertAdjacentHTML('beforeend',dialog + costDialog);
  for (const category of flow.categories) el('projectCostCategory').add(new Option(category,category));
  let costProject = '';
  function resetCost() {
    el('projectCostForm').reset(); el('projectCostId').value = '';
    el('projectCostQuantity').value = '1';
  }
  function renderCosts() {
    const p = project(costProject); if (!p) return;
    const lines = Array.isArray(p.extraCosts)?p.extraCosts:[];
    el('projectCostList').innerHTML = lines.length ? lines.map(c=>'<div class="project-record"><div><strong>'+esc(c.label)+'</strong>'+
      '<div class="record-meta">'+esc(c.category)+' · '+(c.status==='planned'?'Geplant':'Erfasst')+' · '+esc(c.quantity)+' × '+money(c.unitCost)+
      (c.note?' · '+esc(c.note):'')+'</div></div><div><strong>'+money(flow.lineCents(c)/100)+'</strong></div>'+
      '<div class="record-actions"><button type="button" class="small-btn" data-cost-edit="'+esc(c.id)+'">Bearbeiten</button>'+
      '<button type="button" class="small-btn delete" data-cost-delete="'+esc(c.id)+'">Entfernen</button></div></div>').join('') :
      '<p class="hint">Noch keine zusätzlichen Kosten erfasst.</p>';
  }
  function openCosts(p) {
    costProject=p.id; el('projectCostTitle').textContent=p.name+' · Zusatzkosten beeinflussen den Materialbestand nicht.';
    resetCost(); renderCosts(); el('projectCostDialog').showModal();
  }
  el('projectCostReset').onclick=resetCost;
  el('projectCostClose').onclick=()=>el('projectCostDialog').close();
  el('projectCostList').addEventListener('click',e=>{
    const b=e.target.closest('button'), p=project(costProject); if(!b||!p) return;
    const lines=Array.isArray(p.extraCosts)?p.extraCosts:[], c=lines.find(x=>x.id===(b.dataset.costEdit||b.dataset.costDelete));
    if(!c) return;
    if(b.dataset.costEdit) {
      el('projectCostId').value=c.id; el('projectCostName').value=c.label; el('projectCostCategory').value=c.category;
      el('projectCostStatus').value=c.status; el('projectCostQuantity').value=c.quantity;
      el('projectCostUnit').value=c.unitCost; el('projectCostNote').value=c.note||'';
    } else if(b.dataset.costDelete && confirm('Diesen Kosteneintrag entfernen?')) {
      p.extraCosts=lines.filter(x=>x.id!==c.id); saveProjects(); resetCost(); renderCosts();
    }
  });
  el('projectCostForm').addEventListener('submit',e=>{
    e.preventDefault(); const p=project(costProject), label=el('projectCostName').value.trim();
    const quantity=Number(el('projectCostQuantity').value), unitCost=Number(el('projectCostUnit').value);
    if(!p||!label||!Number.isFinite(quantity)||quantity<=0||!flow.numeric(unitCost)) return;
    const id=el('projectCostId').value, lines=Array.isArray(p.extraCosts)?p.extraCosts:[];
    const item={id:id||uid(),label,category:el('projectCostCategory').value,status:el('projectCostStatus').value,
      quantity,unitCost,note:el('projectCostNote').value.trim()};
    p.extraCosts=id?lines.map(x=>x.id===id?item:x):[...lines,item];
    saveProjects(); resetCost(); renderCosts(); showNotice('Projektkosten gespeichert');
  });
  function openProject(p) {
    el('projectForm').reset(); el('projectId').value = p?.id || '';
    el('projectName').value = p?.name || ''; el('projectDescription').value = p?.description || '';
    el('projectBudget').value = flow.numeric(p?.budget) ? p.budget : '';
    el('projectTitle').textContent = p ? 'Projekt bearbeiten' : 'Projekt hinzufügen'; el('projectDialog').showModal();
  }
  function openAssign(p) {
    el('assignProjectId').value = p.id; el('projectAssignTitle').textContent = p.name;
    const rows = [...prints().map(j=>({id:j.id,name:j.name,date:j.date,projectId:j.projectId,kind:'print',state:j.result==='failed'?'Fehlgeschlagen':j.result==='partial'?'Teilweise gedruckt':'Fertig'})),
      ...getPlans().map(j=>({id:j.id,name:j.name,date:j.date,projectId:j.projectId,kind:'plan',state:'Geplant'}))]
      .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    el('projectAssignList').innerHTML = rows.length ? '<p class="hint">Auswahl aus anderen Projekten wird diesem Projekt zugeordnet.</p>'+rows.map(r=>
      '<label class="project-assignment"><input type="checkbox" data-assign-kind="'+r.kind+'" value="'+esc(r.id)+'" '+(r.projectId===p.id?'checked':'')+'>'+
      '<span><strong>'+esc(r.name || 'Druckauftrag')+'</strong><small>'+formatDate(r.date)+' · '+r.state+
      (r.projectId && r.projectId!==p.id && project(r.projectId)?' · '+esc(project(r.projectId).name):'')+'</small></span></label>').join('') :
      '<p class="hint">Es gibt noch keine Druckaufträge oder Pläne.</p>';
    el('projectAssignDialog').showModal();
  }
  el('addProjectBtn').onclick = () => openProject();
  el('projectCancel').onclick = () => el('projectDialog').close();
  el('projectAssignCancel').onclick = () => el('projectAssignDialog').close();
  el('projectForm').addEventListener('submit',e => {
    e.preventDefault(); const name=el('projectName').value.trim(); if (!name) return;
    const id=el('projectId').value, projects=getProjects(), old=project(id);
    const budgetValue=el('projectBudget').value;
    const value={ ...(old||{}), id:old?.id||uid(), name, description:el('projectDescription').value.trim(),
      budget:budgetValue===''?null:Number(budgetValue) };
    if (old) projects[projects.indexOf(old)]=value; else projects.push(value);
    if (!old) projectView = 'active';
    saveProjects(); el('projectDialog').close(); showNotice('Projekt gespeichert');
  });
  el('projectList').addEventListener('click', e => {
    const b=e.target.closest('button'); if (!b) return;
    const menu=b.closest('.project-more'); if(menu) { menu.open=false; menu.querySelector('summary')?.focus({preventScroll:true}); }
    if (b.dataset.projectView) { projectView=b.dataset.projectView; render(); return; }
    if (b.dataset.projectBom) { bom?.open(b.dataset.projectBom); return; }
    if (b.dataset.projectRepeat) { repeatPrint?.(b.dataset.projectRepeat); return; }
    const id=b.dataset.projectEdit || b.dataset.projectDelete || b.dataset.projectAssign || b.dataset.projectPlan || b.dataset.projectJob || b.dataset.projectComplete || b.dataset.projectReopen || b.dataset.projectCosts || b.dataset.projectReport;
    if (b.dataset.projectOpen) {
      if (b.dataset.kind==='plan') openPlanEditor(b.dataset.projectOpen); else openCompletedJobEditor(b.dataset.projectOpen);
      return;
    }
    const p=project(id); if (!p) return;
    if (b.dataset.projectCosts) { openCosts(p); return; }
    if (b.dataset.projectReport) {
      const completed=prints().filter(j=>j.projectId===p.id), planned=getPlans().filter(j=>j.projectId===p.id);
      const actual=completed.map(actualEstimate), estimates=planned.map(plannedEstimate);
      const sum=rows=>rows.reduce((n,r)=>n+number(r.total),0);
      const finance=flow.budget(p,sum(actual),sum(estimates));
      try { window.FilamentProjectReport.print({project:p,completed,planned,actual,estimates,finance,
        extraCosts:Array.isArray(p.extraCosts)?p.extraCosts:[]},{esc,money,amount,formatDate,formatDuration,jobQuantity,jobUnit,jobSpoolLabel}); }
      catch { showNotice('Bericht konnte nicht geöffnet werden'); }
      return;
    }
    if (b.dataset.projectComplete && !isCompleted(p)) {
      const remaining=getPlans().filter(j=>j.projectId===p.id).length;
      if (remaining && !confirm('Es sind noch '+remaining+' geplante Drucke zugeordnet. Sie bleiben erhalten. Projekt abschließen?')) return;
      p.status='completed'; p.completedAt=today(); projectView='archive'; expanded.add(p.id);
      saveProjects(); showNotice('Projekt ins Archiv verschoben'); return;
    }
    if (b.dataset.projectReopen && isCompleted(p)) {
      p.status='active'; delete p.completedAt; projectView='active'; expanded.add(p.id);
      saveProjects(); showNotice('Projekt wieder geöffnet'); return;
    }
    if (b.dataset.projectEdit) openProject(p);
    if (b.dataset.projectAssign) openAssign(p);
    if (b.dataset.projectPlan) { openPlanEditor(); if(el('planEditor').open) fillPlanProject(p.id); }
    if (b.dataset.projectJob) { openJobEditor(); if(el('jobEditor').open) fillJobProject(p.id); }
    if (b.dataset.projectDelete && confirm('Projekt löschen? Die Druckaufträge und Pläne bleiben erhalten.')) {
      for (const j of [...getJobs(),...getPlans()]) if (j.projectId===p.id) j.projectId='';
      const projects=getProjects(); projects.splice(projects.indexOf(p),1); saveProjects(); saveLinks(); showNotice('Projekt gelöscht');
    }
  });
  el('projectAssignForm').addEventListener('submit', e => {
    e.preventDefault(); const id=el('assignProjectId').value; if(!project(id)) return;
    const chosen=new Set([...el('projectAssignList').querySelectorAll('input:checked')].map(x=>x.dataset.assignKind+'|'+x.value));
    for (const j of getJobs()) {
      const key='print|'+printKey(j);
      if(chosen.has(key)) j.projectId=id; else if(j.projectId===id) j.projectId='';
    }
    for (const p of getPlans()) {
      if(chosen.has('plan|'+p.id)) p.projectId=id; else if(p.projectId===id) p.projectId='';
    }
    saveLinks(); el('projectAssignDialog').close(); showNotice('Drucke zugeordnet');
  });
  return { render, fillSelect, edit: id => { const p=project(id); if(p) openProject(p); }, validId: id => project(id) ? id : '', label: id => project(id)?.name || '' };
};
