// Einkaufsliste und Auswertung aus dem lokalen Lager und Druckverlauf.
window.createInventoryInsights = function (ctx) {
  const { getSpools, getJobs, getPrinters, getShopping, saveShopping, spoolProductKey,
    stockThreshold, remaining, unitOf, isResin, materialName, amount, esc, money,
    formatOperatingHours, operatingHours, openAdditionalRoll, openPriceComparison, getBestPrices, getManufacturerPrice,
    getManufacturers, getMaterialTypes, getColorChoices, showNotice } = ctx;
  const el = id => document.getElementById(id);
  const num = n => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
  const count = n => Math.min(999, Math.max(1, Math.floor(num(n) || 1)));
  const label = s => [isResin(s) ? 'Resin' : 'Filament', s.brand, materialName(s), s.color || 'Ohne Farbe'].join(' · ');
  let pendingPurchase = '';
  function products() {
    const groups = new Map();
    for (const spool of getSpools()) {
      const key = spoolProductKey(spool);
      if (!groups.has(key)) groups.set(key, { key, spool, stock: 0, unit: unitOf(spool), label: label(spool) });
      groups.get(key).stock += remaining(spool);
    }
    return groups;
  }
  function low(product) { return product.stock <= stockThreshold(product.spool); }
  function suggested(product) {
    const nominal = num(product.spool.nominalWeight) || 1000;
    return count(Math.ceil((Math.max(nominal, stockThreshold(product.spool)) - product.stock) / nominal));
  }
  function shoppingRows() {
    const catalog = products(), entries = getShopping(), rows = [];
    for (const product of catalog.values()) {
      const matching=entries.filter(e=>e.productKey===product.key);
      if(!matching.length&&low(product)) rows.push({...product,packages:suggested(product),automatic:true,hidden:false});
      for(const entry of matching) if(low(product)||entry.manual) rows.push({
        ...product,key:entry.shoppingKey||product.key,spool:entry.material||product.spool,entry,
        packages:count(entry.packages),automatic:low(product),hidden:!!entry.hidden
      });
    }
    for (const entry of entries) {
      if (entry.productKey && catalog.has(entry.productKey)) continue;
      if (entry.manual) rows.push({ key: entry.shoppingKey || entry.productKey || 'free:'+entry.id, label: entry.label || 'Einkauf',
        spool:entry.material, unit:entry.material?.unit, plannedOnly:!!entry.material,
        entry, packages: count(entry.packages), automatic: false, hidden: false });
    }
    return rows.sort((a,b) => a.label.localeCompare(b.label,'de',{numeric:true}));
  }
  function ensure(row) {
    if (row.entry) return row.entry;
    const entry = { id: crypto.randomUUID(), productKey: row.key, label: row.label,
      packages: row.packages, ordered: false, manual: false, hidden: false };
    getShopping().push(entry); return entry;
  }
  function persist() { saveShopping(); renderShopping(); }
  // Ein Vorschlag wird nur auf die Einkaufsliste gesetzt. Der Bestand bleibt unverändert.
  function addSuggested(key, packages) {
    const product=products().get(key); if(!product)return false;
    const id=crypto.randomUUID();
    getShopping().push({id,productKey:key,shoppingKey:key+'|suggest:'+id,label:product.label,
      packages:count(packages),manual:true,ordered:false,hidden:false});
    persist();showNotice('Vorschlag zur Einkaufsliste hinzugefügt');return true;
  }
  window.FilamentShoppingBridge={addSuggested,entries:getShopping};
  function renderShopping() {
    const box = el('shoppingList'); if (!box) return;
    // Nach dem Auffüllen gilt ein ausgeblendeter oder bestellter Vorschlag nicht für den nächsten Engpass.
    const catalog = products(), entries = getShopping();
    let changed = false;
    for (let i=entries.length-1;i>=0;i--) {
      const e=entries[i], p=catalog.get(e.productKey);
      if (!e.manual && (!p || !low(p))) { entries.splice(i,1); changed=true; }
    }
    if (changed) saveShopping();
    const rows = shoppingRows(), visible=rows.filter(r=>!r.hidden), hidden=rows.filter(r=>r.hidden);
    const priceSummary = r => {
      const automatic=r.spool&&getManufacturerPrice?.(r.spool);
      const manual=(getBestPrices(r.key,r.unit)||[]).map(p=>{
        let link='';
        try { const u=new URL(p.url); if(['https:','http:'].includes(u.protocol)) link=' <a target="_blank" rel="noopener noreferrer" href="'+esc(u.href)+'">↗</a>'; } catch {}
        return '<div class="record-meta">Günstigstes erfasstes Angebot · '+esc(p.source)+' · '+money(p.price)+' / '+(p.unit==='ml'?'L':'kg')+' inkl. Versand'+link+'</div>';
      }).join('');
      if(!automatic) return (manual||'<div class="shop-price-empty">Kein automatisch zugeordneter Preis</div>');
      const date=new Date(automatic.checkedAt);
      const age=Date.now()-date.getTime(), stale=age>72*60*60*1000;
      const checked=date.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
      return '<div class="shop-auto-price"><div><span>'+(automatic.alternative?'Alternative PLA (RFID)':stale?'Zuletzt bekannter Herstellerpreis':'Herstellerpreis')+'</span><strong>'+money(automatic.price)+'</strong></div>'+
        '<a href="'+esc(automatic.url)+'" target="_blank" rel="noopener noreferrer">'+esc(automatic.source)+' ↗</a>'+
        '<small>1 kg · zzgl. möglichem Versand · geprüft am '+esc(checked)+'</small></div>'+manual;
    };
    const rowHtml = r => '<article class="record-card shopping-row"><div class="shopping-heading"><h3>'+esc(r.label)+'</h3>'+
      '<span class="planned-badge">'+(r.automatic?'Bestand niedrig':'Manuell')+'</span></div>'+
      (r.spool?'<div class="record-meta">'+(r.plannedOnly?'Noch nicht im Lager':'Im Lager '+amount(r.stock,r.unit))+' · Nennmenge je Packung '+amount(num(r.spool.nominalWeight)||1000,r.unit)+'</div>':'')+
      priceSummary(r)+'<div class="shopping-controls"><label>Packungen <input type="number" min="1" max="999" step="1" value="'+r.packages+'" data-shop-quantity="'+esc(r.key)+'"></label>'+
      '<label class="shopping-check"><input type="checkbox" data-shop-ordered="'+esc(r.key)+'" '+(r.entry?.ordered?'checked':'')+'> Bestellt</label></div>'+
      '<div class="record-actions"><button type="button" class="small-btn" data-shop-prices="'+esc(r.key)+'">Preise vergleichen</button>'+(r.spool?'<button type="button" class="small-btn" data-shop-buy="'+esc(r.key)+'">Gekauftes Gebinde eintragen</button>':'')+
      '<button type="button" class="small-btn" data-shop-remove="'+esc(r.key)+'">'+(r.automatic?'Vorschlag ausblenden':'Entfernen')+'</button></div></article>';
    box.innerHTML=(visible.length?visible.map(rowHtml).join(''):'<div class="tab-empty"><strong>Keine offenen Einkäufe</strong>Bei niedrigem Bestand erscheinen hier automatisch Vorschläge.</div>')+
      (hidden.length?'<details class="shopping-hidden"><summary>'+hidden.length+' ausgeblendete Vorschläge</summary>'+hidden.map(r=>
        '<div class="project-record"><span>'+esc(r.label)+'</span><button type="button" class="small-btn" data-shop-restore="'+esc(r.key)+'">Wieder anzeigen</button></div>').join('')+'</details>':'');
    el('shoppingCount').textContent=visible.length+' '+(visible.length===1?'Eintrag':'Einträge');
  }
  function addSelection({key,label:chosen,material,packages}) {
    if(!key&&!material) {
      getShopping().push({id:crypto.randomUUID(),label:chosen,packages,manual:true,ordered:false});
    } else {
      const catalog=products(), product=material?spoolProductKey(material):key;
      const size=Number(material?.nominalWeight||catalog.get(product)?.spool.nominalWeight)||1000;
      let entry=getShopping().find(e=>e.productKey===product&&
        (Number(e.material?.nominalWeight||catalog.get(product)?.spool.nominalWeight)||1000)===size);
      if(!entry) {
        entry={id:crypto.randomUUID(),productKey:product,shoppingKey:product+'|pack:'+size};
        getShopping().push(entry);
      }
      const previous=entry.manual&&!entry.hidden?count(entry.packages):0;
      Object.assign(entry,{label:material?label(material):chosen,packages:Math.min(999,previous+packages),
        manual:true,hidden:false,ordered:false});
      if(material)entry.material=material;
    }
    persist();showNotice('Einkaufsliste gespeichert');
  }
  const picker=window.createShoppingPicker({getProducts:products,getBrands:()=>[
    ...getManufacturers(),...getShopping().map(e=>e.material?.brand).filter(Boolean)],
    getTypes:getMaterialTypes,getColors:getColorChoices,
    getSpools:()=>[...getSpools(),...getShopping().map(e=>e.material).filter(Boolean)], onAdd:addSelection,esc,amount});
  el('addShoppingBtn').onclick=picker.open;
  const list=el('shoppingList');
  list.addEventListener('change',e=>{
    const t=e.target, key=t.dataset.shopQuantity||t.dataset.shopOrdered; if (!key) return;
    const row=shoppingRows().find(r=>r.key===key); if (!row) return;
    const entry=ensure(row);
    if (t.dataset.shopQuantity) entry.packages=count(t.value); else entry.ordered=t.checked;
    saveShopping();
  });
  list.addEventListener('click',e=>{
    const b=e.target.closest('button'); if (!b) return;
    const key=b.dataset.shopBuy||b.dataset.shopRemove||b.dataset.shopRestore||b.dataset.shopPrices;
    const row=shoppingRows().find(r=>r.key===key); if (!row) return;
    if (b.dataset.shopPrices) { openPriceComparison(row); return; }
    if (b.dataset.shopBuy && row.spool) { pendingPurchase={key,productKey:row.entry?.productKey||row.key}; openAdditionalRoll(row.spool,!!row.plannedOnly); return; }
    if (b.dataset.shopRestore) { ensure(row).hidden=false; persist(); return; }
    if (b.dataset.shopRemove) {
      if (row.automatic) Object.assign(ensure(row),{manual:false,hidden:true,ordered:false});
      else if (row.entry) getShopping().splice(getShopping().indexOf(row.entry),1);
      persist();
    }
  });
  el('editor').addEventListener('close',()=>{pendingPurchase='';});
  function stockAdded(spool, quantity=1) {
    if (!pendingPurchase) return;
    const {key,productKey}=pendingPurchase; pendingPurchase='';
    if (spoolProductKey(spool)!==productKey) return;
    const entries=getShopping(), index=entries.findIndex(e=>(e.shoppingKey||e.productKey)===key);
    if (index<0) return;
    const entry=entries[index];
    if (count(entry.packages)>quantity) { entry.packages=count(entry.packages)-quantity; entry.manual=true; entry.hidden=false; }
    else entries.splice(index,1);
    saveShopping();
  }
  function renderPrinterStats(selectedJobs=getJobs()) {
    const box=el('printerStats'); if (!box) return;
    const groups=new Map(), printers=getPrinters();
    for (const p of printers) groups.set(p.id,{label:[p.brand,p.model].filter(Boolean).join(' '),printer:p,prints:[]});
    const prints=new Map();
    for (const job of selectedJobs) {
      const key=job.printId||job.id; if (!key) continue;
      if (!prints.has(key)) prints.set(key,[]);
      prints.get(key).push(job);
    }
    for (const entries of prints.values()) {
      const id=entries.find(j=>j.printerId)?.printerId||'', key=id||'__unassigned__';
      if (!groups.has(key)) groups.set(key,{label:entries.find(j=>j.printerLabel)?.printerLabel||(id?'Entfernter Drucker':'Ohne Druckerzuordnung'),prints:[]});
      groups.get(key).prints.push(entries);
    }
    const known=n=>n!==null&&n!==undefined&&Number.isFinite(Number(n))&&Number(n)>=0;
    const cards=[];
    for (const group of groups.values()) {
      const n=group.prints.length;
      let failed=0,partial=0,hours=0,kWh=0,total=0,machine=0,electricity=0,missingTime=0,missingEnergy=0,missingCost=0,missingMachine=0,missingElectricity=0;
      for (const entries of group.prints) {
        if (entries.some(j=>j.result==='failed')) failed++;else if(entries.some(j=>j.result==='partial'))partial++;
        const duration=Math.max(...entries.map(j=>{
          const hours=num(j.durationHours), minutes=Math.round(hours*60)/60;
          return Math.abs(hours-minutes)<=0.00005001?minutes:hours;
        }));
        hours+=duration; if (!duration) missingTime++;
        let energyKnown=true;
        for (const j of entries) {
          if (known(j.cost)) total+=Number(j.cost); else missingCost++;
          if (known(j.machineCost)) machine+=Number(j.machineCost); else missingMachine++;
          if (known(j.electricityCost)) electricity+=Number(j.electricityCost); else missingElectricity++;
          if (known(j.electricityKWh) && (num(j.electricityWatts)>0||num(j.electricityKWh)>0)) kWh+=Number(j.electricityKWh);
          else energyKnown=false;
        }
        if (!energyKnown) missingEnergy++;
      }
      const metric=(title,value)=>'<div><span>'+title+'</span><strong>'+value+'</strong></div>';
      const costText=(value,missing)=>missing?(value?money(value)+' · unvollständig':'—'):money(value);
      cards.push('<details class="record-card printer-stat-card stats-printer-detail"><summary><span>'+esc(group.label)+'</span><small>'+n+' '+(n===1?'Druck':'Drucke')+' · '+failed+' fehlgeschlagen · '+partial+' teilweise gedruckt</small></summary>'+
        '<div class="printer-metrics">'+metric('Drucke',n)+metric('Fehldrucke',failed+(n?' · '+(100*failed/n).toLocaleString('de-DE',{maximumFractionDigits:1})+' %':''))+
        metric('Betriebszeit gesamt',group.printer?formatOperatingHours(operatingHours(group.printer.id)):'—')+
        metric('Erfasste Druckzeit',formatOperatingHours(hours)+(missingTime?' · unvollständig':''))+
        metric('Stromverbrauch',missingEnergy&&!kWh?'—':kWh.toLocaleString('de-DE',{maximumFractionDigits:3})+' kWh'+(missingEnergy?' · unvollständig':''))+
        metric('Gesamtkosten',costText(total,missingCost))+metric('Maschinenkosten',costText(machine,missingMachine))+
        metric('Stromkosten',costText(electricity,missingElectricity))+'</div></details>');
    }
    box.innerHTML=cards.length?cards.join(''):'<div class="tab-empty">Noch keine Drucker oder Druckaufträge erfasst.</div>';
  }
  return { renderShopping, renderPrinterStats, stockAdded };
};
