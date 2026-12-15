/* Manufacturer color names and, where published, their HEX values. */
const FilamentCatalog = (() => {
  const normalize = value => String(value || '').trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[\s_-]+/g, ' ');
  const sources = {
    elegooPla: 'https://www.elegoo.com/collections/best-sellers/products/pla-filament-1-75mm-colored-1kg',
    elegooPlus: 'https://uk.elegoo.com/products/elegoo-pla-plus-3d-printer-filament-1-75mm-colored-1kg',
    elegooMatte: 'https://us.elegoo.com/products/pla-matte-filament-1-75mm-colored-1kg',
    elegooRapid: 'https://www.elegoo.com/collections/3d-printing/products/elegoo-rapid-pla-plus-filament-1-75mm-colored-1kg',
    elegooPetg: 'https://us.elegoo.com/products/rapid-petg-filament-1-75mm-colored-1kg',
    elegooPetgPro: 'https://us.elegoo.com/products/petg-pro-filament-1-75mm-colored-1kg',
    elegooTpu: 'https://us.elegoo.com/products/tpu-95a-filament-10-kg',
    sunluPla: 'https://uk.store.sunlu.com/products/over-3kg-of-pla-pla-plus-3d-filaments-1kg-2-2lbs-fit-most-of-fdm-printer',
    sunluPlus: 'https://store.sunlu.com/products/over-6kg-bundle-sale-pla-and-pla-plus-pla-meta-macaron-filament1kg-roll',
    sunluMeta: 'https://store.sunlu.com/products/over-6kg-bundle-sales-1-75mm-sunlu-pla-metamacaron-colors-3d-printer-filament-1kg-roll',
    sunluPetg: 'https://store.sunlu.com/products/petg-v2-3d-printer-filament-1kg',
    sunluPetgClassic: 'https://store.sunlu.com/products/over-6kg-bundle-sale-petg-3d-printer-filament-1-75mm-1kg-roll',
    sunluTpu: 'https://store.sunlu.com/products/moq-3kg-tpu-3d-printer-filament-1kg'
  };
  const shades = {
    'Black':'#171717','Matte Black':'#090909','White':'#ffffff','Matte White':'#f6f6f6',
    'Grey':'#808080','Gray':'#808080','Red':'#d92b29','Green':'#29a34a','Blue':'#2454c5',
    'Yellow':'#f5db32','Orange':'#ee8238','Pink':'#ef9bb6','Purple':'#8156b8','Brown':'#79543e',
    'Silver':'#bfc4cb','Gold':'#d2a53a','Transparent':'#c8dce2','Translucent':'#c8dce2',
    'Neon Green':'#5af12b','Dark Blue':'#263a78','Navy Blue':'#2d3f6f','Sky Blue':'#7bc9ed',
    'Sea Green':'#83c8ad','Space Grey':'#565a60','Wood color':'#ad9266','Beige':'#e2ccaa',
    'Ocean Blue':'#2878a0','Mango Yellow':'#f7b72b','Olive Green':'#788248','Teal Green':'#74cdc7',
    'Bone White':'#eee7d4','Porcelain White':'#f3eee6','Pumpkin Orange':'#e87529',
    'Sakura Pink':'#f9c2d5','Cherry Red':'#b92b3e','Chocolate Brown':'#65402e','Coffee Brown':'#493025',
    'Chestnut Black':'#30241d','Midnight Black':'#242837','Oak Wood Color':'#b69a69','True Green':'#27ad48',
    'Lavender Purple':'#9d85d1','Burgundy Red':'#782c40','Cold White':'#e7edf2','Light Blue':'#91bdeb',
    'Dark Purple':'#553078','True Red':'#c52b32','Ruby Red':'#bb2c2e','Sunshine Yellow':'#f7d863','Slate Grey':'#969799',
    'Ice Blue':'#b3f3fd','Mint Green':'#a7dcb1','Earth Brown':'#916546','Lilac Purple':'#b497d6',
    'Army Green':'#59643d','Apple Green':'#8cc447','Cyan':'#00a3e0','Magenta':'#c52e79',
    'Klein Blue':'#1729ab','Blue (Klein Blue)':'#1729ab','Midnight':'#28334a','Midnight Black':'#28334a',
    'Roasted Chestnut Black':'#1d0e07','Ceramic White':'#f4f9ff','Bone White':'#eee7d4',
    'Beige (Skin)':'#f0e0d6','Grey':'#75787b','Red':'#bc2726','Magenta':'#c52e79',
    'Purple (Lavender Purple)':'#685bc7','Lavender Purple (Purple)':'#685bc7','Cyan':'#00a3e0',
    'Yellow':'#fff13f','Vivid Yellow':'#eac642','Orange (Sunny Orange)':'#ed7334',
    'Sunny Orange':'#ed7334','Green':'#1daa27','Olive Green':'#5a6d3d','Oliver Green':'#5a6d3d',
    'Oak (Wood)':'#c2b29a','Coffee Brown':'#362111','Peach Pink':'#ef9f9b','Blush Pink':'#ef9fb4',
    'Aqua Blue':'#59c5e1','Azure':'#008be4','Pink':'#f57eb6','Sky Blue':'#4ccbfe',
    'Lemon Yellow':'#f6e547','Taro Purple':'#ae91d7','Apple Green':'#8cc447','Teal':'#319c9a',
    'Wood':'#b69a69','Chocolate':'#64412f','Cream White':'#f2e8d2'
  };
  const elegooPla = 'Black|White|Grey|Neon Green|Dark Blue|Red|Yellow|Orange|Pink|Purple|Translucent|Sky Blue|Sea Green|Space Grey|Wood color|Brown|Beige|Ocean Blue|Mango Yellow|Olive Green|Teal Green|Bone White|Porcelain White|Pumpkin Orange|Sakura Pink|Cherry Red|Chocolate Brown|Coffee Brown|Chestnut Black|Midnight Black|Oak Wood Color|True Green|Lavender Purple|Burgundy Red|Cold White|Light Blue|Green|Blue|Dark Purple|True Red';
  const elegooMatte = 'Navy Blue|Matte Black|Matte White|Ruby Red|Teal Green|Sunshine Yellow|Slate Grey|Lavender Purple|Sakura Pink|Ice Blue|Beige|Mint Green|Earth Brown|Orange';
  const sunluPla = 'Black|Roasted Chestnut Black|Midnight Black|White|Ceramic White|Bone White|Beige|Grey|Red|Magenta|Purple (Lavender Purple)|Blue (Klein Blue)|Cyan|Yellow|Vivid Yellow|Orange (Sunny Orange)|Green|Olive Green|Oak (Wood)|Coffee Brown|Sakura Pink|Sky Blue|Mint Green';
  const sunluHex = new Set(sunluPla.split('|').slice(0,20).map(normalize));
  const sunluTpuHex = new Set(['Black','White','Grey','Red','Azure','Sunny Orange','Green','Yellow','Pink'].map(normalize));
  const sunluOfficial = {'Black':'#000000','White':'#ffffff','Beige':'#f0e0d6','Yellow':'#fff13f',
    'Roasted Chestnut Black':'#1d0e07','Midnight Black':'#28334a','Ceramic White':'#f4f9ff',
    'Bone White':'#eee7d4','Grey':'#75787b','Red':'#bc2726','Magenta':'#c52e79',
    'Purple (Lavender Purple)':'#685bc7','Blue (Klein Blue)':'#1729ab','Cyan':'#00a3e0',
    'Vivid Yellow':'#eac642','Orange (Sunny Orange)':'#ed7334','Sunny Orange':'#ed7334',
    'Green':'#1daa27','Olive Green':'#5a6d3d','Oak (Wood)':'#c2b29a','Coffee Brown':'#362111'};
  const catalog = {
    elegoo: {
      'pla':[elegooPla, 'elegooPla'], 'pla basic':[elegooPla, 'elegooPla'],
      'pla basic refill':[elegooPla, 'elegooPla'],
      'pla+':['Black|White|Grey|Blue|Red|Orange|Yellow|Sky Blue|Space Grey|Purple|Sea Green|Wood|Brown|Oak Wood Color|Mango Yellow|True Green|Bone White|Pumpkin Orange|Sakura Pink|Chocolate Brown|Coffee Brown|Chestnut Black|Midnight Black','elegooPlus'],
      'rapid pla+':['Black|White|Grey|Green|Blue|Red|Yellow|Orange|Silver|Brown|Beige|Ocean Blue|Mango Yellow|Teal Green|True Green|Sakura Pink|Chocolate Brown|Coffee Brown|Chestnut Black|Midnight Black|Oak Wood Color|Olive Green|Bone White|Porcelain White|Pumpkin Orange|Lavender Purple','elegooRapid'],
      'pla matte':[elegooMatte, 'elegooMatte'],
      'rapid petg':['Black|White|Red|Blue|Green|Yellow|Grey|Orange|Brown|Transparent|Beige|Space Grey|Bone White|Ocean Blue|Sky Blue|Oak Wood Color|Coffee Brown|Army Green|Magenta|Pink|Lilac Purple|Cyan|Apple Green|Burgundy Red|Purple','elegooPetg'],
      'petg pro':['Black|White|Blue|Grey|Silver|Pink|Red|Olive Green|Burgundy Red|Light Blue|Green|Yellow|Purple','elegooPetgPro'],
      'tpu 95a':['Black|White|Translucent|Red|Blue|Green|Grey','elegooTpu']
    },
    sunlu: {
      'pla':[sunluPla, 'sunluPla', sunluHex], 'pla+':[sunluPla, 'sunluPlus', sunluHex],
      'pla+ 2.0':[sunluPla, 'sunluPlus', sunluHex],
      'pla meta':['Black|White|Grey|Cherry Red|Sky Blue|Lemon Yellow|Mint Green|Sakura Pink|Chocolate|Taro Purple|Cream White|Apple Green|Ice Blue|Teal|Oliver Green|Sunny Orange','sunluMeta'],
      'petg':[sunluPla+'|Transparent|Sakura Pink|Sky Blue|Mint Green', 'sunluPetgClassic',sunluHex],
      'petg 2.0':['Peach Pink|Yellow|Green|Sunny Orange|White|Blush Pink|Beige (Skin)|Vivid Yellow|Magenta|Lavender Purple (Purple)|Aqua Blue|Black|Grey|Red|Blue (Klein Blue)|Bone White|Coffee Brown|Cyan|Oak (Wood)|Oliver Green','sunluPetg'],
      'petg v2':['Peach Pink|Yellow|Green|Sunny Orange|White|Blush Pink|Beige (Skin)|Vivid Yellow|Magenta|Lavender Purple (Purple)|Aqua Blue|Black|Grey|Red|Blue (Klein Blue)|Bone White|Coffee Brown|Cyan|Oak (Wood)|Oliver Green','sunluPetg'],
      'tpu 95a':['Black|White|Grey|Red|Azure|Sunny Orange|Green|Yellow|Pink','sunluTpu',sunluTpuHex],
      'tpu 90a':['Black|White|Grey|Red|Azure|Sunny Orange|Green','sunluTpu',sunluTpuHex]
    }
  };
  function getCatalog(brand, type, hardness) {
    const maker = catalog[normalize(brand)];
    let key = normalize(type);
    if (key === 'tpu' && Number(hardness)) key += ' ' + Number(hardness) + 'a';
    const entry = maker?.[key];
    if (!entry) return null;
    return { source:sources[entry[1]], colors:entry[0].split('|').map(name => ({
      name, hex:entry[2]?.has(normalize(name)) ? (key.startsWith('tpu') && name==='Yellow' ? '#fce300' : sunluOfficial[name] || shades[name] || '#808080') : (shades[name] || '#808080'), official:!!entry[2]?.has(normalize(name))
    })) };
  }
  function findColor(name, catalogEntry) {
    if (!catalogEntry) return null;
    const colorKey = value => normalize(value).replace(/[()]/g, ' ').replace(/\s+/g,' ').trim();
    const key = colorKey(name);
    const aliases = { 'klein blue':'blue klein blue', 'marineblau':'navy blue', 'dunkelblau':'dark blue',
      'sakurapink':'sakura pink', 'navyblue':'navy blue', 'blau':'blue', 'schwarz':'black', 'weiss':'white',
      'rot':'red', 'grau':'grey', 'gruen':'green', 'gelb':'yellow', 'rosa':'pink' };
    const target = aliases[key] || key;
    return catalogEntry.colors.find(c => colorKey(c.name) === target) || null;
  }
  function preview({name, brand, type, hardness, fallback, swatch, hint}) {
    const entry = getCatalog(brand,type,hardness), match = findColor(name,entry);
    if (match) {
      swatch.value = match.hex;
      hint.replaceChildren(document.createTextNode(`${match.official?'Hersteller-HEX':'Näherungsfarbe'} · ${match.hex} · `));
      const link = document.createElement('a'); link.href = entry.source; link.target = '_blank'; link.rel = 'noreferrer';
      link.textContent = 'Herstellerseite'; hint.append(link);
      hint.style.color = 'var(--accent)';
      return;
    }
    const saved = context ? matchingSpools().filter(s=>normalize(s.color)===normalize(name) && /^#[0-9a-f]{6}$/i.test(s.swatch||'')) : [];
    const savedColors = [...new Set(saved.map(s=>s.swatch.toLowerCase()))];
    if (savedColors.length===1) {
      swatch.value=savedColors[0]; hint.textContent='Farbvorschau aus einer gespeicherten Rolle übernommen.';
      hint.style.color='var(--accent)'; return;
    }
    const result = fallback();
    if (result) {
      swatch.value = result.hex;
      hint.textContent = 'Näherungsfarbe aus dem Namen. Die Vorschau lässt sich anpassen.';
      hint.style.color = 'var(--muted)';
    } else {
      hint.textContent = name ? 'Farbe nicht erkannt. Bitte die Vorschau manuell wählen.' : 'Farbe eingeben oder Herstellerfarben auswählen.';
      hint.style.color = 'var(--muted)';
    }
  }
  let context, manual = new Set(), initial = new Set();
  const el = id => document.getElementById(id);
  function matchingSpools() {
    const brand=normalize(context.getBrand()), type=normalize(context.getType());
    if (!brand || !type || el('inventoryKind').value !== 'filament') return [];
    return context.getSpools().filter(s => s.materialKind !== 'resin' && normalize(s.brand)===brand && normalize(s.type)===type);
  }
  function knownValue(field, filter = () => true) {
    const candidates=matchingSpools().filter(s => filter(s) && Number(s[field])>0);
    const color=normalize(el('colorInput').value);
    const exact=color ? candidates.filter(s => normalize(s.color)===color) : [];
    const values=[...new Set((exact.length?exact:candidates).map(s=>Number(s[field])))];
    return values.length===1 ? values[0] : null;
  }
  function applyKnown() {
    const density=knownValue('density'), hardness=/\btpu\b/i.test(context.getType()) ? knownValue('shoreHardness') : null;
    for (const [id,value] of [['densityInput',density],['shoreHardness',hardness]]) {
      const field=el(id);
      if (!manual.has(id)) field.value=value ?? '';
    }
    el('densityHint').textContent = manual.has('densityInput') ? 'Manuell eingetragenen Wert prüfen.' : density ? 'Aus einer gespeicherten Rolle dieses Herstellers und Filamenttyps übernommen. Änderbar.' : 'Optional; nach Datenblatt eintragen. Bei unterschiedlichen gespeicherten Werten bitte selbst wählen.';
    const spoolType=el('spoolTypeInput').value, nominal=Number(el('nominalWeight').value);
    if (spoolType && nominal && !manual.has('emptyWeight')) {
      const tare=knownValue('emptyWeight',s=>s.spoolType===spoolType && Number(s.nominalWeight)===nominal);
      if (tare) {el('emptyWeight').value=tare; el('tareHint').textContent='Leergewicht aus einer gespeicherten Rolle mit gleicher Bauart und Nenngewicht. Änderbar.';}
    }
  }
  function renderChoices() {
    const panel=el('colorCatalogField'), grid=el('colorCatalogGrid'), source=el('colorCatalogSource');
    const entry=getCatalog(context.getBrand(),context.getType(),el('shoreHardness').value);
    panel.hidden=!entry || el('inventoryKind').value==='resin'; grid.replaceChildren();
    if (panel.hidden) return;
    source.href=entry.source;
    const selected=findColor(el('colorInput').value,entry);
    for (const color of entry.colors) {
      const button=document.createElement('button'); button.type='button'; button.className='catalog-color';
      button.setAttribute('aria-pressed',String(selected===color)); button.title=`${color.name} · ${color.official?'Hersteller-HEX':'Näherungsfarbe'}`;
      const chip=document.createElement('span'); chip.className='catalog-chip'; chip.style.backgroundColor=color.hex;
      const label=document.createElement('span'); label.textContent=color.name; button.append(chip,label);
      button.addEventListener('click',()=>{el('colorInput').value=color.name; el('colorInput').dispatchEvent(new Event('input',{bubbles:true})); renderChoices();});
      grid.append(button);
    }
  }
  function opened() {
    manual.clear(); initial.clear();
    if (el('spoolId').value) for (const id of ['densityInput','shoreHardness','emptyWeight']) {
      if (el(id).value) {manual.add(id); initial.add(id);}
    }
    renderChoices();
  }
  function init(ctx) {
    context=ctx;
    for (const id of ['densityInput','shoreHardness','emptyWeight']) el(id).addEventListener('input',()=>{manual.add(id);initial.delete(id);});
    for (const id of ['brandInput','inventoryKind','typeInput','customType','customBrand','spoolTypeInput','nominalWeight','shoreHardness']) {
      el(id).addEventListener('change',()=>{
        if (['brandInput','inventoryKind','typeInput','customType','customBrand'].includes(id)) {for (const field of initial) manual.delete(field); initial.clear();}
        if (['typeInput','customType','nominalWeight'].includes(id) && !manual.has('emptyWeight')) context.applyTare();
        applyKnown();renderChoices(); if (el('colorInput').value) context.updatePreview();
      });
    }
    el('colorInput').addEventListener('input',()=>{applyKnown();renderChoices();});
  }
  return {preview,init,opened};
})();

