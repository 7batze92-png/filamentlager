// Suchlinks und lokal gespeicherte Angebote. Keine Zugangsdaten im Browser.
window.createPriceComparison = function (ctx) {
  const { getOffers, saveOffers, onChange, esc, money, formatDate, showNotice } = ctx;
  const el=id=>document.getElementById(id);
  let active=null;
  const html='<dialog id="priceDialog"><div class="modal-head"><h2>Preise vergleichen</h2><p id="priceProduct"></p></div>'+
    '<div class="form"><div class="field full"><label for="priceQuery">Suchbegriff</label><input id="priceQuery" maxlength="200"></div>'+
    '<div class="field full"><div class="record-actions" id="priceLinks"></div><span class="hint">Die Links öffnen die Suche beim jeweiligen Anbieter. Preise werden dort geprüft und können hier eingetragen werden.</span></div>'+
    '<div class="field full"><h3>Erfasste Angebote</h3><div id="priceOffers"></div></div></div>'+
    '<form class="form" id="priceForm"><input type="hidden" id="priceId">'+
    '<div class="field"><label for="priceSource">Anbieter</label><select id="priceSource"><option>Amazon</option><option>eBay</option><option>Hersteller</option><option>Sonstige</option></select></div>'+
    '<div class="field"><label for="priceTotal">Artikelpreis (€)</label><input id="priceTotal" type="number" min="0" step="0.01" required></div>'+
    '<div class="field"><label for="priceShipping">Versand gesamt (€)</label><input id="priceShipping" type="number" min="0" step="0.01" required placeholder="0 bei kostenlosem Versand"></div>'+
    '<div class="field"><label for="priceSize">Gesamtmenge des Angebots</label><input id="priceSize" type="number" min="0.1" step="0.1" required></div>'+
    '<div class="field"><label for="priceUnit">Einheit</label><select id="priceUnit"><option value="g">Gramm (g)</option><option value="ml">Milliliter (ml)</option></select></div>'+
    '<div class="field full"><label for="priceUrl">Angebotslink (optional)</label><input id="priceUrl" type="url" placeholder="https://"></div>'+
    '<div class="modal-actions"><button type="button" class="button" id="priceCancel">Schließen</button><button type="submit" class="button primary">Angebot speichern</button></div></form></dialog>';
  document.body.insertAdjacentHTML('beforeend',html);
  const official = {
    'elegoo': q=>'https://eu.elegoo.com/search?'+new URLSearchParams({q}),
    'sunlu': q=>'https://store.sunlu.com/search?'+new URLSearchParams({q}),
    'eryone': q=>'https://www.eryone.com/?'+new URLSearchParams({s:q}),
    'material 4 print': q=>'https://www.material4print.de/?'+new URLSearchParams({s:q}),
    'material4print': q=>'https://www.material4print.de/?'+new URLSearchParams({s:q}),
    'esun': q=>'https://www.google.com/search?'+new URLSearchParams({q:'site:eu.esun3d.com '+q})
  };
  function safeUrl(value) {
    if (!value) return '';
    try { const u=new URL(value); return ['https:','http:'].includes(u.protocol)?u.href:''; } catch { return ''; }
  }
  function links() {
    if (!active) return;
    const q=el('priceQuery').value.trim(), brand=String(active.spool?.brand||'').trim().toLowerCase();
    const urls=[['Amazon','https://www.amazon.de/s?'+new URLSearchParams({k:q,s:'price-asc-rank'})],
      ['eBay','https://www.ebay.de/sch/i.html?'+new URLSearchParams({_nkw:q,LH_BIN:'1',_sop:'15'})]];
    if (official[brand]) urls.push([brand==='esun'?'eSUN-Websuche':'Hersteller',official[brand](q)]);
    else if (brand!=='amazon basics') urls.push(['Hersteller-Websuche','https://www.google.com/search?'+new URLSearchParams({q:q+' Hersteller Shop'})]);
    el('priceLinks').innerHTML=urls.map(([name,url])=>'<a class="small-btn" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(name)+' öffnen ↗</a>').join('');
  }
  function render() {
    const offers=getOffers().filter(o=>o.key===active?.key);
    const unitPrice=o=>(Number(o.total)+Number(o.shipping))/Number(o.size)*1000;
    const sorted=offers.slice().sort((a,b)=>a.unit.localeCompare(b.unit)||unitPrice(a)-unitPrice(b));
    const best=new Map();
    for (const o of sorted) if(!best.has(o.unit)) best.set(o.unit,unitPrice(o));
    el('priceOffers').innerHTML=sorted.length?sorted.map(o=>{
      const url=safeUrl(o.url), unit=o.unit==='ml'?'L':'kg', price=unitPrice(o), total=Number(o.total)+Number(o.shipping);
      return '<div class="price-offer"><div><strong>'+esc(o.source)+'</strong> '+
        (price===best.get(o.unit)?'<span class="planned-badge">Günstigster Grundpreis</span>':'')+
        '<div class="record-meta">'+money(total)+' inkl. Versand · '+Number(o.size).toLocaleString('de-DE')+' '+esc(o.unit)+
        ' · '+money(price)+' / '+unit+'</div><div class="record-meta">Erfasst am '+formatDate(String(o.date||'').slice(0,10))+
        (url?' · <a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Angebot öffnen ↗</a>':'')+'</div></div>'+
        '<div class="record-actions"><button type="button" class="small-btn" data-price-edit="'+esc(o.id)+'">Bearbeiten</button>'+
        '<button type="button" class="small-btn" data-price-delete="'+esc(o.id)+'">Entfernen</button></div></div>';
    }).join(''):'<p class="hint">Noch keine Angebote eingetragen.</p>';
  }
  function reset() {
    el('priceForm').reset(); el('priceId').value='';
    el('priceUnit').value=active?.unit||'g'; el('priceSize').value=Number(active?.spool?.nominalWeight)||1000;
    el('priceUrl').setCustomValidity('');
  }
  function open(row) {
    active=row; el('priceProduct').textContent=row.label;
    el('priceQuery').value=row.spool?[row.spool.brand,row.spool.type,row.spool.color,
      (row.spool.nominalWeight||1000)+(row.unit==='ml'?' ml':' g')].filter(Boolean).join(' '):row.label;
    reset(); links(); render(); el('priceDialog').showModal();
  }
  el('priceQuery').addEventListener('input',links);
  el('priceUrl').addEventListener('input',()=>el('priceUrl').setCustomValidity(''));
  el('priceCancel').onclick=()=>el('priceDialog').close();
  el('priceForm').onsubmit=e=>{
    e.preventDefault(); if (!active) return;
    const raw=el('priceUrl').value.trim(), url=safeUrl(raw);
    if(raw&&!url){el('priceUrl').setCustomValidity('Bitte einen gültigen http- oder https-Link eingeben.');el('priceUrl').reportValidity();return;}
    const id=el('priceId').value, offers=getOffers(), index=offers.findIndex(o=>o.id===id);
    const offer={id:id||crypto.randomUUID(),key:active.key,source:el('priceSource').value,
      total:Number(el('priceTotal').value),shipping:Number(el('priceShipping').value),
      size:Number(el('priceSize').value),unit:el('priceUnit').value,url,date:new Date().toISOString()};
    if(index<0) offers.push(offer); else offers[index]=offer;
    saveOffers(); reset(); render(); onChange(); showNotice('Angebot gespeichert');
  };
  el('priceOffers').addEventListener('click',e=>{
    const b=e.target.closest('button'); if (!b) return;
    const id=b.dataset.priceEdit||b.dataset.priceDelete, offers=getOffers(), index=offers.findIndex(o=>o.id===id);
    if(index<0||offers[index].key!==active?.key)return;
    const o=offers[index];
    if(b.dataset.priceEdit){
      for(const [field,value] of Object.entries({priceId:o.id,priceSource:o.source,priceTotal:o.total,
        priceShipping:o.shipping,priceSize:o.size,priceUnit:o.unit,priceUrl:o.url||''}))el(field).value=value;
    } else if(b.dataset.priceDelete&&confirm('Dieses Angebot entfernen?')){
      offers.splice(index,1);if(el('priceId').value===id)reset();saveOffers();render();onChange();
    }
  });
  function summary(key, unit) {
    const best=new Map();
    for (const o of getOffers().filter(o=>o.key===key&&(!unit||o.unit===unit))) {
      const price=(Number(o.total)+Number(o.shipping))/Number(o.size)*1000;
      if(!Number.isFinite(price)||price<0)continue;
      if(!best.has(o.unit)||price<best.get(o.unit).price)best.set(o.unit,{price,unit:o.unit,source:o.source,date:o.date,url:safeUrl(o.url)});
    }
    return [...best.values()];
  }
  return { open, summary };
};
