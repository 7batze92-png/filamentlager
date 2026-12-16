// Auswahl für Einkaufswünsche. Erst beim Eintragen eines Kaufs ändert sich das Lager.
window.createShoppingPicker=function(ctx) {
  const {getProducts,getBrands,getTypes,getColors,getSpools,onAdd,esc,amount}=ctx;
  const el=id=>document.getElementById(id);
  const norm=s=>String(s||'').trim().toLocaleLowerCase('de');
  const html=`<dialog id="shoppingDialog" aria-labelledby="shoppingTitle">
    <div class="modal-head"><h2 id="shoppingTitle">Einkauf ergänzen</h2><p>Material auswählen oder einen eigenen Einkaufswunsch eintragen.</p></div>
    <form class="form" id="shoppingForm">
      <div class="field full"><span class="shop-picker-label" id="shoppingModeLabel">Was möchtest du hinzufügen?</span>
        <div class="shop-picker-modes" role="group" aria-labelledby="shoppingModeLabel">
          <label><input type="radio" name="shoppingMode" value="new" checked><span>Neues Material</span></label>
          <label><input type="radio" name="shoppingMode" value="stock"><span>Aus dem Lager</span></label>
          <label><input type="radio" name="shoppingMode" value="free"><span>Freier Eintrag</span></label>
        </div>
      </div>
      <fieldset id="shoppingNewFields" class="shop-picker-fields">
        <div class="field"><label for="shoppingKind">Materialgruppe</label><select id="shoppingKind"><option value="filament">Filament</option><option value="resin">Resin</option></select></div>
        <div class="field"><label for="shoppingBrand">Hersteller</label><select id="shoppingBrand" required></select></div>
        <div class="field full" id="shoppingBrandOtherField" hidden><label for="shoppingBrandOther">Eigener Hersteller</label><input id="shoppingBrandOther" maxlength="80"></div>
        <div class="field full"><label for="shoppingType">Materialart / Produktlinie</label><select id="shoppingType" required></select></div>
        <div class="field full" id="shoppingTypeOtherField" hidden><label for="shoppingTypeOther">Eigene Materialart</label><input id="shoppingTypeOther" maxlength="80"></div>
        <div class="field full"><label for="shoppingColor">Farbe</label><select id="shoppingColor" required></select>
          <div class="shop-picker-preview" id="shoppingColorPreview" hidden><span id="shoppingColorChip"></span><small id="shoppingColorHint"></small></div></div>
        <div class="field full" id="shoppingColorOtherField" hidden><label for="shoppingColorOther">Farbname</label><input id="shoppingColorOther" maxlength="100" placeholder="z. B. Sakura Pink"></div>
        <div class="field" id="shoppingHardnessField" hidden><label for="shoppingHardness">Shore A (optional)</label><input id="shoppingHardness" type="number" min="1" max="100" step="1" placeholder="z. B. 95"></div>
        <div class="field"><label for="shoppingSize" id="shoppingSizeLabel">Nenngewicht je Rolle (g)</label><input id="shoppingSize" type="number" min="0.1" max="1000000" step="0.1" value="1000" required list="shoppingSizes"></div>
        <datalist id="shoppingSizes"><option value="250"><option value="500"><option value="750"><option value="1000"><option value="2000"><option value="3000"></datalist>
        <div class="field" id="shoppingUnitField" hidden><label for="shoppingUnit">Einheit</label><select id="shoppingUnit"><option value="g">Gramm (g)</option><option value="ml">Milliliter (ml)</option></select></div>
      </fieldset>
      <fieldset id="shoppingStockFields" class="shop-picker-fields" hidden disabled>
        <div class="field full"><label for="shoppingStockSearch">Lager durchsuchen</label><input id="shoppingStockSearch" type="search" placeholder="Hersteller, Material oder Farbe"></div>
        <div class="field full"><label for="shoppingProduct">Material aus dem Lager</label><select id="shoppingProduct" required></select></div>
      </fieldset>
      <fieldset id="shoppingFreeFields" class="shop-picker-fields" hidden disabled>
        <div class="field full"><label for="shoppingFree">Freier Eintrag</label><input id="shoppingFree" maxlength="160" placeholder="z. B. Silica Gel oder Ersatzdüse" required></div>
      </fieldset>
      <div class="field"><label for="shoppingPackages">Packungen</label><input id="shoppingPackages" type="number" min="1" max="999" step="1" value="1" required></div>
      <p class="shop-picker-note">Ein vorhandener manueller Einkauf wird um die gewählte Packungsanzahl ergänzt.</p>
      <div class="modal-actions"><button type="button" class="button" id="shoppingCancel">Abbrechen</button><button type="submit" class="button primary">Auf Liste setzen</button></div>
    </form></dialog>`;
  document.body.insertAdjacentHTML('beforeend',html);
  const mode=()=>document.querySelector('[name="shoppingMode"]:checked').value;
  function showField(id,inputId,show,required=false) {
    el(id).hidden=!show;el(inputId).disabled=!show;el(inputId).required=show&&required;
  }
  function options(select,values,placeholder,other) {
    select.replaceChildren(new Option(placeholder,''));
    for(const value of values)select.add(new Option(value,value));
    if(other)select.add(new Option(other,'__other'));
  }
  function unique(values) {
    const seen=new Set();
    return values.filter(v=>typeof v==='string'&&v.trim()).map(v=>v.trim()).filter(v=>{
      if(seen.has(norm(v)))return false;seen.add(norm(v));return true;
    }).sort((a,b)=>a.localeCompare(b,'de',{numeric:true}));
  }
  const brand=()=>el('shoppingBrand').value==='__other'?el('shoppingBrandOther').value.trim():el('shoppingBrand').value;
  const type=()=>el('shoppingType').value==='__other'?el('shoppingTypeOther').value.trim():el('shoppingType').value;
  function updateColor() {
    const b=brand(),t=type(),kind=el('shoppingKind').value;
    const palette=kind==='filament'&&b&&t?getColors(b,t,Number(el('shoppingHardness').value)||0):null;
    const colors=[...(palette?.colors||[])];
    for(const s of getSpools()) {
      if((s.materialKind==='resin'?'resin':'filament')!==kind||norm(s.brand)!==norm(b)||norm(s.type)!==norm(t)||!s.color)continue;
      if(!colors.some(c=>norm(c.name)===norm(s.color))) colors.push({name:s.color,hex:s.swatch});
    }
    const select=el('shoppingColor');
    options(select,unique(colors.map(c=>c.name)),'Farbe auswählen','Farbe eingeben …');
    if(!colors.length)select.value='__other';
    select.dataset.reference=palette?.referenceType||'';
    showColorField(colors);
  }
  let colorChoices=[];
  function showColorField(colors) {
    if(colors)colorChoices=colors;
    const value=el('shoppingColor').value;
    showField('shoppingColorOtherField','shoppingColorOther',value==='__other',true);
    const match=colorChoices.find(c=>norm(c.name)===norm(value));
    const valid=match&&/^#[0-9a-f]{6}$/i.test(match.hex||'');
    el('shoppingColorPreview').hidden=!valid;
    if(valid){
      el('shoppingColorChip').style.background=match.gradient||match.hex;
      el('shoppingColorHint').textContent=el('shoppingColor').dataset.reference?
        'Vorschau aus ähnlicher Produktlinie.':'Farbvorschau kann vom Original abweichen.';
    }
  }
  function updateType() {
    const b=brand(),kind=el('shoppingKind').value;
    const saved=getSpools().filter(s=>norm(s.brand)===norm(b)&&(s.materialKind==='resin'?'resin':'filament')===kind).map(s=>s.type);
    options(el('shoppingType'),unique([...getTypes(b,kind),...saved]),'Materialart auswählen','Andere Materialart …');
    showField('shoppingTypeOtherField','shoppingTypeOther',false);
    updateHardness();
  }
  function updateHardness() {
    const t=type(),show=el('shoppingKind').value==='filament'&&/\be?tpu\b/i.test(t)&&!/\b\d+\s*[ad]\b/i.test(t);
    showField('shoppingHardnessField','shoppingHardness',show);
    if(!show)el('shoppingHardness').value='';
    updateColor();
  }
  function updateBrand() {
    showField('shoppingBrandOtherField','shoppingBrandOther',el('shoppingBrand').value==='__other',true);
    updateType();
  }
  function updateStock() {
    const q=norm(el('shoppingStockSearch').value),select=el('shoppingProduct');
    const products=[...getProducts().values()].filter(p=>norm(p.label).includes(q)).sort((a,b)=>a.label.localeCompare(b.label,'de',{numeric:true}));
    select.replaceChildren(new Option(products.length?'Material auswählen':'Keine passenden Lagerposten',''));
    for(const p of products)select.add(new Option(p.label+' ('+amount(p.stock,p.unit)+' im Lager)',p.key));
  }
  function updateMode() {
    for(const [name,id] of [['new','shoppingNewFields'],['stock','shoppingStockFields'],['free','shoppingFreeFields']]){
      const active=mode()===name;el(id).hidden=!active;el(id).disabled=!active;
    }
    if(mode()==='stock')updateStock();
  }
  function open() {
    el('shoppingForm').reset();colorChoices=[];
    showField('shoppingUnitField','shoppingUnit',false);
    el('shoppingSizeLabel').textContent='Nenngewicht je Rolle (g)';
    const brands=unique(getBrands());
    options(el('shoppingBrand'),brands,'Hersteller auswählen','Anderer Hersteller …');
    el('shoppingBrandOther').value='';el('shoppingTypeOther').value='';el('shoppingColorOther').value='';
    updateBrand();updateMode();el('shoppingDialog').showModal();
  }
  document.querySelectorAll('[name="shoppingMode"]').forEach(r=>r.addEventListener('change',updateMode));
  el('shoppingBrand').addEventListener('change',updateBrand);
  el('shoppingBrandOther').addEventListener('change',updateType);
  el('shoppingKind').addEventListener('change',()=>{
    const resin=el('shoppingKind').value==='resin';
    showField('shoppingUnitField','shoppingUnit',resin);
    el('shoppingUnit').value='g';
    el('shoppingSizeLabel').textContent=resin?'Nennmenge je Gebinde':'Nenngewicht je Rolle (g)';
    updateType();
  });
  el('shoppingType').addEventListener('change',()=>{
    showField('shoppingTypeOtherField','shoppingTypeOther',el('shoppingType').value==='__other',true);updateHardness();
  });
  el('shoppingTypeOther').addEventListener('change',updateHardness);
  el('shoppingHardness').addEventListener('change',updateColor);
  el('shoppingColor').addEventListener('change',()=>showColorField());
  el('shoppingStockSearch').addEventListener('input',updateStock);
  el('shoppingCancel').onclick=()=>el('shoppingDialog').close();
  el('shoppingForm').onsubmit=e=>{
    e.preventDefault();const packages=Math.min(999,Math.max(1,Math.floor(Number(el('shoppingPackages').value)||1)));
    if(mode()==='free'){
      const label=el('shoppingFree').value.trim();if(!label)return;onAdd({label,packages});
    }else if(mode()==='stock'){
      const p=getProducts().get(el('shoppingProduct').value);if(!p)return;onAdd({key:p.key,label:p.label,packages});
    }else{
      const b=brand(),t=type(),c=el('shoppingColor').value==='__other'?el('shoppingColorOther').value.trim():el('shoppingColor').value;
      if(!b||!t||!c)return;
      const choice=colorChoices.find(x=>norm(x.name)===norm(c));
      const material={brand:b,type:t,color:c,materialKind:el('shoppingKind').value,
        unit:el('shoppingKind').value==='resin'?el('shoppingUnit').value:'g',
        nominalWeight:Number(el('shoppingSize').value),shoreHardness:el('shoppingHardnessField').hidden?null:Number(el('shoppingHardness').value)||null};
      if(/^#[0-9a-f]{6}$/i.test(choice?.hex||''))material.swatch=choice.hex;
      onAdd({material,packages});
    }
    el('shoppingDialog').close();
  };
  return {open};
};
