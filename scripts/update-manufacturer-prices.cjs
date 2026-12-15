// Public manufacturer catalogs only. No inventory or browser data is sent.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const sources = [
  { brand: 'ELEGOO', base: 'https://eu.elegoo.com', pages: 2 },
  { brand: 'SUNLU', base: 'https://de.store.sunlu.com', pages: 2 },
  { brand: 'Eryone', base: 'https://de.eryone3d.com', pages: 2 }
];
const elegooTypes = new Map([
  ['PLA','PLA'], ['PLA Basic Refill','PLA Basic'], ['PLA Plus','PLA+'],
  ['PLA Pro','PLA Pro'], ['PLA Matte','PLA Matte'], ['PLA Silk','PLA Silk'],
  ['PLA Wood','PLA Wood'], ['PLA Marble','PLA Marble'], ['PLA Galaxy','PLA Galaxy'],
  ['PLA Glow','PLA Glow'], ['PLA Sparkle','PLA Sparkle'], ['PLA Metallic','PLA Metallic'],
  ['PLA Translucent','PLA Translucent'], ['PLA-CF','PLA CF'],
  ['PETG HF','PETG HF'], ['PETG Pro','PETG Pro'], ['PETG Translucent','PETG Translucent'],
  ['PETG Glitter','PETG Glitter'], ['PETG-CF','PETG CF'], ['PETG-GF','PETG GF'],
  ['TPU 95A','TPU 95A'], ['TPU 72D','TPU 72D'], ['ABS','ABS'], ['ABS-CF','ABS CF'],
  ['ASA','ASA'], ['ASA-CF','ASA CF']
]);
function clean(s) { return String(s || '').replace(/\s+/g,' ').trim(); }
function options(product, variant) {
  return (product.options || []).map((o,i) => [clean(o.name), clean(variant['option'+(i+1)])]);
}
function typeAndColor(brand, p, v) {
  const opts=options(p,v), title=clean(p.title);
  const color=opts.find(([n])=>/^(color|colour|farbe)$/i.test(n))?.[1];
  if (!color || /\*|bundle|pack|refill|nachfüll|[×]/i.test(color)) return null;
  const values=opts.map(x=>x[1]).join(' / ');
  if (/refill|nachfüll|ship from (?!germany)|ship to /i.test(values)) return null;
  if (brand==='Eryone') {
    if (!/\(1kg\)/i.test(title) || /bundle|sale|sample|0[.,]5kg|[×*]/i.test(title)) return null;
    const types=[
      ['PLA','PLA'],['PLA+','PLA+'],['PLA Matte','PLA Matte'],
      ['PLA Silk','PLA Silk'],['PLA Ultra Silk','PLA Ultra Silk'],['PLA Lite','PLA Lite'],
      ['PLA Lite Matte','PLA Lite Matte'],['PLA Wood','PLA Wood'],['PLA Marble','PLA Marble'],
      ['PLA Luminous','PLA Glow'],['PLA+ High-Speed','PLA+ High Speed'],
      ['PETG Lite','PETG Lite'],['PETG Matte','PETG Matte'],['ABS+','ABS+'],
      ['ABS','ABS'],['TPU 85A Flexible','TPU 85A'],['TPU 90A Flexible','TPU 90A']
    ];
    const name=title.split(/\s+Filament/i)[0].trim();
    const type=types.find(([n])=>n.toLowerCase()===name.toLowerCase())?.[1];
    if (!type) return null;
    let c=color.replace(/^(?:PLA Matte|PLA Lite Matte|PETG[ -]Matte|PETG[ -]Lite)[ -]+/i,'');
    return [type,c];
  }
  if (brand==='ELEGOO') {
    const type=elegooTypes.get(title);
    if (!type || /\b(?:[2-9]|10)\s*kg\b/i.test(title)) return null;
    if (title==='PLA') {
      const variantType=opts.find(([n])=>/^type$/i.test(n))?.[1];
      if (variantType==='PLA (RFID)') return ['PLA (RFID)',color];
      if (variantType && variantType!=='PLA') return null;
    }
    if (title==='PLA Basic Refill' && !/filament with spool/i.test(values)) return null;
    return [type,color];
  }
  // Match single 1 kg rolls only. SUNLU also lists refill and multi-roll prices.
  if (/\b(?:[2-9]|10)\s*kg\b|bundel|bundle|großspule|geschenk/i.test(title)) return null;
  const material=opts.find(([n])=>/^(material|item|tpu type)$/i.test(n))?.[1]||'';
  let type='';
  if (/^SUNLU PLA Filament 1KG$/i.test(title) && /^PLA 1KG$/i.test(material)) type='PLA';
  else if (/^SUNLU PLA\+ \(PLA PLUS\) Filament 1KG$/i.test(title) && /^PLA Plus \(PLA\+\) 1KG$/i.test(material)) type='PLA+';
  else if (/^PLA\+ 2\.0,.*Filament 1KG$/i.test(title) && /^PLA\+2\.0 1KG$/i.test(material)) type='PLA+ 2.0';
  else if (/^SUNLU PLA\+ 2\.0,.*Filament 1KG$/i.test(title) && /^PLA\+2\.0 1KG$/i.test(material)) type='PLA+ 2.0';
  else if (/^SUNLU PETG Filament 1KG$/i.test(title) && /^PETG 1KG$/i.test(material)) type='PETG';
  else if (/^SUNLU ABS Filament 1KG$/i.test(title) && /^ABS$/i.test(material)) type='ABS';
  else if (/^SUNLU ASA Filament 1KG$/i.test(title) && /^ASA$/i.test(material)) type='ASA';
  else if (/^SUNLU TPU 90A\/95A Filament 1KG$/i.test(title) && /^TPU(?:90A|95A)$/i.test(material)) type=material.replace('TPU','TPU ');
  else if (/^(?:SUNLU )?PLA Matte Filament 1KG$/i.test(title) && (!material||/^Matte PLA$/i.test(material))) type='PLA Matte';
  else if (/^SUNLU PLA Meta Serie Filament 1KG$/i.test(title) && /^PLA Meta 1KG$/i.test(material)) type='PLA Meta';
  if (!type) return null;
  return [type,color];
}
function extract(brand, products) {
  const rows=[];
  for (const p of products) for (const v of p.variants || []) {
    if (!v.available || !/^\d+(?:\.\d{1,2})?$/.test(String(v.price))) continue;
    const match=typeAndColor(brand,p,v), price=Number(v.price);
    if (!match || !Number.isFinite(price) || price<=0 || !/^\d+$/.test(String(v.id)) || !/^[a-z0-9-]+$/.test(p.handle)) continue;
    rows.push([brand,match[0],match[1],price,p.handle,String(v.id)]);
  }
  return rows;
}
async function get(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(25000),headers:{'User-Agent':'FilamentlagerPriceCatalog/1.0'}});
  if (!response.ok) throw Error('HTTP '+response.status+' '+url);
  return response.json();
}
async function main() {
  const target=path.join(root,'manufacturer-prices.js'), prefix='window.FILAMENT_PRICE_CATALOG=';
  let old={sources:{},rows:[]};
  try { const s=fs.readFileSync(target,'utf8').trim(); old=JSON.parse(s.slice(prefix.length,-1)); } catch {}
  const catalog={sources:{},rows:[]};
  for (const source of sources) {
    try {
      const cart=await get(source.base+'/cart.js');
      if (cart.currency!=='EUR') throw Error('Währung ist nicht EUR');
      let products=[];
      for (let page=1;page<=source.pages;page++) {
        const data=await get(source.base+'/products.json?limit=250&page='+page);
        if (!Array.isArray(data.products)) throw Error('Ungültiger Katalog');
        products.push(...data.products);
        if (data.products.length<250) break;
        await new Promise(resolve=>setTimeout(resolve,1200));
      }
      const rows=extract(source.brand,products);
      if (!rows.length) throw Error('Keine passenden Angebote');
      catalog.rows.push(...rows);
      catalog.sources[source.brand]={base:source.base,checkedAt:new Date().toISOString()};
      console.log(source.brand+': '+rows.length+' verfügbare Varianten');
    } catch (error) {
      console.error(source.brand+': '+error.message);
      if (old.sources[source.brand]) {
        catalog.sources[source.brand]=old.sources[source.brand];
        catalog.rows.push(...old.rows.filter(r=>r[0]===source.brand));
      }
    }
    await new Promise(resolve=>setTimeout(resolve,1200));
  }
  if (!catalog.rows.length) throw Error('Keine Preisdaten verfügbar');
  fs.writeFileSync(target,prefix+JSON.stringify(catalog)+';\n');
}
if (require.main===module) main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={extract,typeAndColor};
