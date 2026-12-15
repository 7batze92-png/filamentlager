// Öffentliche Preisdaten werden ohne Lagerdaten geladen.
window.createManufacturerPrices = function (onChange) {
  const prefix='window.FILAMENT_PRICE_CATALOG=';
  const raw='https://raw.githubusercontent.com/7batze92-png/filamentlager/main/manufacturer-prices.js';
  const hosts={ELEGOO:'https://eu.elegoo.com',SUNLU:'https://de.store.sunlu.com',Eryone:'https://de.eryone3d.com'};
  let catalog=window.FILAMENT_PRICE_CATALOG||{sources:{},rows:[]};
  const text=s=>String(s||'').trim().toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const typeKey=s=>text(s).replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
  const words={
    schwarz:'black',weiss:'white',grau:'gray',grey:'gray',rot:'red',blau:'blue',
    gruen:'green',gelb:'yellow',rosa:'pink',lila:'purple',violett:'violet',
    orange:'orange',braun:'brown',gold:'gold',silber:'silver',transparent:'translucent',
    transluzent:'translucent',dunkel:'dark',hell:'light',marineblau:'navy blue',
    dunkelblau:'dark blue',hellblau:'light blue',dunkelgrau:'dark gray',hellgrau:'light gray',
    dunkelgruen:'dark green',hellgruen:'light green',dunkelrot:'dark red',hellrot:'light red'
  };
  function colorKey(value,type) {
    let c=text(value).replace(/#/g,'').replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
    c=c.split(' ').map(w=>words[w]||w).join(' ');
    if (/\bmatte\b/.test(type)) c=c.replace(/^matte /,'');
    // Einfache Farbangaben dürfen auch in umgekehrter Adjektivreihenfolge stehen.
    const modifiers=['translucent','silk','glitter','galaxy','glow','sparkle'];
    for (const m of modifiers) if(c.endsWith(' '+m)) c=m+' '+c.slice(0,-m.length-1);
    return c;
  }
  function lookup(spool) {
    if(!spool || spool.materialKind==='resin' || (spool.unit&&spool.unit!=='g')) return null;
    if(Number(spool.nominalWeight||1000)!==1000) return null;
    let type=typeKey(spool.type), brand=text(spool.brand);
    if(type==='tpu' && Number(spool.shoreHardness)>0) type+=' '+Number(spool.shoreHardness)+'a';
    const color=colorKey(spool.color,type);
    if(!color || !type || !Array.isArray(catalog.rows)) return null;
    let best=null;
    for(const row of catalog.rows) {
      const [source,t,c,price,handle,id]=row;
      const alternative=type==='pla'&&typeKey(t)==='pla (rfid)';
      if(text(source)!==brand || (typeKey(t)!==type&&!alternative) || colorKey(c,type)!==color ||
        !hosts[source] || !/^[a-z0-9-]+$/.test(handle) || !/^\d+$/.test(id) || !(Number(price)>0)) continue;
      const checkedAt=catalog.sources?.[source]?.checkedAt;
      if(!checkedAt || !Number.isFinite(Date.parse(checkedAt))) continue;
      if(!best || (best.alternative&&!alternative) || (best.alternative===alternative&&Number(price)<best.price)) best={source,price:Number(price),checkedAt,alternative,
        url:hosts[source]+'/products/'+handle+'?variant='+id};
    }
    return best;
  }
  async function refresh() {
    try {
      const response=await fetch(raw,{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok) return;
      const content=(await response.text()).trim();
      if(!content.startsWith(prefix)||!content.endsWith(';')) return;
      const next=JSON.parse(content.slice(prefix.length,-1));
      if(!Array.isArray(next.rows)||!next.sources) return;
      catalog=next;
      onChange();
    } catch { /* Der mitgelieferte Katalog bleibt offline verfügbar. */ }
  }
  return {lookup,refresh};
};
