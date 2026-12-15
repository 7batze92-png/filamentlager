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
  // eSUN publishes HEX values. Eryone values are visual approximations of named shop variants.
  const extra = {
    esun: {
      abs: {"source":"https://www.esun3d.com/abs-product","colors":[{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Cold White","hex":"#dbd6dc","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Warm White","hex":"#e1d7d6","official":true}]},
      absplus: {"source":"https://www.esun3d.com/abs-pro-product","colors":[{"name":"Orange","hex":"#ff821b","official":true},{"name":"Peak Green","hex":"#38d844","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Yellow","hex":"#fffc01","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Brown","hex":"#664033","official":true},{"name":"Cold White","hex":"#dbd6dc","official":true},{"name":"Fire Engine Red","hex":"#bb2028","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Light Blue","hex":"#169bea","official":true},{"name":"Purple","hex":"#793eb6","official":true}]},
      asa: {"source":"https://www.esun3d.com/asa-pro-product","colors":[{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"Cold White","hex":"#dbd6dc","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Warm White","hex":"#e1d7d6","official":true}]},
      placf: {"source":"https://www.esun3d.com/epla-cf-product","colors":[{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Brown","hex":"#664033","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Purple","hex":"#793eb6","official":true}]},
      pla: {"source":"https://www.esun3d.com/pla-basic-product","colors":[{"name":"Olive Green","hex":"#1b1f11","official":true},{"name":"Orange","hex":"#ff821b","official":true},{"name":"Peak Green","hex":"#38d844","official":true},{"name":"Pink","hex":"#ff7f6f","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"RGB Red","hex":"#e6413f","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Yellow","hex":"#fffc01","official":true},{"name":"Aqua","hex":"#6bbfe3","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Bone White","hex":"#c7b494","official":true},{"name":"Brown","hex":"#664033","official":true},{"name":"Cold White","hex":"#dbd6dc","official":true},{"name":"Beige","hex":"#fdc094","official":true},{"name":"Dark Blue","hex":"#262431","official":true},{"name":"Fire Engine Red","hex":"#bb2028","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Gold","hex":"#eda10f","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Holly Green","hex":"#03594e","official":true},{"name":"Light Blue","hex":"#169bea","official":true},{"name":"Purple","hex":"#793eb6","official":true},{"name":"Concrete Grey","hex":"#b7b7b5","official":true},{"name":"Light Grey","hex":"#7997b3","official":true},{"name":"Grape Purple","hex":"#9e83ac","official":true},{"name":"Barbie Pink","hex":"#fd838e","official":true},{"name":"Sky Blue","hex":"#63d0f9","official":true}]},
      plus: {"source":"https://www.esun3d.com/pla-pro-product","colors":[{"name":"Milky White","hex":"#c9c9c9","official":true},{"name":"Mint Green","hex":"#69c296","official":true},{"name":"Mustard Green","hex":"#e4e6a5","official":true},{"name":"Olive Green","hex":"#1b1f11","official":true},{"name":"Orange","hex":"#ff821b","official":true},{"name":"Peach Pink","hex":"#eeb9b3","official":true},{"name":"Peak Green","hex":"#38d844","official":true},{"name":"Pine Green","hex":"#43634e","official":true},{"name":"Pink","hex":"#ff7f6f","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"RGB Blue","hex":"#1e4fcf","official":true},{"name":"RGB Green","hex":"#9aee74","official":true},{"name":"RGB Red","hex":"#e6413f","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"Soft Blue","hex":"#71d6e8","official":true},{"name":"Soft Pink","hex":"#f89f93","official":true},{"name":"Space Blue","hex":"#50d3ff","official":true},{"name":"Very Peri","hex":"#22047e","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Yellow","hex":"#fffc01","official":true},{"name":"Almond Yellow","hex":"#e9e199","official":true},{"name":"Apricot","hex":"#e68a1d","official":true},{"name":"Aqua","hex":"#6bbfe3","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Bone White","hex":"#c7b494","official":true},{"name":"Brick Red","hex":"#9b5347","official":true},{"name":"Brown","hex":"#664033","official":true},{"name":"Cold White","hex":"#dbd6dc","official":true},{"name":"Beige","hex":"#fdc094","official":true},{"name":"Coral Orange","hex":"#ff8c49","official":true},{"name":"Dark Blue","hex":"#262431","official":true},{"name":"Fire Engine Red","hex":"#bb2028","official":true},{"name":"Grass Green","hex":"#2b6439","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Gold","hex":"#eda10f","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Haze Blue","hex":"#7ab9ef","official":true},{"name":"Holly Green","hex":"#03594e","official":true},{"name":"Jade Green","hex":"#53ecd0","official":true},{"name":"Light Beige","hex":"#e5c0a3","official":true},{"name":"Light Blue","hex":"#169bea","official":true},{"name":"Light Brown","hex":"#c99367","official":true},{"name":"Light Khaki","hex":"#c6c0a8","official":true},{"name":"Lilac","hex":"#c78dbf","official":true},{"name":"Magenta","hex":"#e02552","official":true},{"name":"Matcha Green","hex":"#989f4f","official":true},{"name":"Purple","hex":"#793eb6","official":true},{"name":"Concrete Grey","hex":"#b7b7b5","official":true}]},
      matte: {"source":"https://www.esun3d.com/epla-matte-product","colors":[{"name":"Milky White","hex":"#c9c9c9","official":true},{"name":"Mint Green","hex":"#69c296","official":true},{"name":"Olive Green","hex":"#1b1f11","official":true},{"name":"Peach Pink","hex":"#eeb9b3","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Almond Yellow","hex":"#e9e199","official":true},{"name":"Aqua","hex":"#6bbfe3","official":true},{"name":"Fire Engine Red","hex":"#bb2028","official":true},{"name":"Light Blue","hex":"#169bea","official":true},{"name":"Light Khaki","hex":"#c6c0a8","official":true},{"name":"Lilac","hex":"#c78dbf","official":true},{"name":"Matcha Green","hex":"#989f4f","official":true},{"name":"Concrete Grey","hex":"#b7b7b5","official":true},{"name":"Strawberry Red","hex":"#f18579","official":true},{"name":"Tangerine","hex":"#ce4d0b","official":true},{"name":"Morandi Green","hex":"#0d353d","official":true},{"name":"Morandi Purple","hex":"#c17b7d","official":true},{"name":"Dark Grey","hex":"#5f6366","official":true}]},
      petg: {"source":"https://www.esun3d.com/petg-product","colors":[{"name":"Olive Green","hex":"#1b1f11","official":true},{"name":"Orange","hex":"#ff821b","official":true},{"name":"Pink","hex":"#ff7f6f","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"RGB Green","hex":"#9aee74","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"Soft Pink","hex":"#f89f93","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Yellow","hex":"#fffc01","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Bone White","hex":"#c7b494","official":true},{"name":"Brown","hex":"#664033","official":true},{"name":"Cold White","hex":"#dbd6dc","official":true},{"name":"Fire Engine Red","hex":"#bb2028","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Light Beige","hex":"#e5c0a3","official":true},{"name":"Translucent Light Purple","hex":"#463c9d","official":true},{"name":"Translucent Blue","hex":"#01458e","official":true},{"name":"Translucent Orange","hex":"#d65400","official":true},{"name":"Clear","hex":"#dedbcc","official":true},{"name":"Translucent Light Blue","hex":"#0053b0","official":true},{"name":"Translucent Green","hex":"#a8e6cf","official":true},{"name":"Oak","hex":"#c3a48a","official":true},{"name":"Light Green","hex":"#90ee90","official":true},{"name":"Translucent Red","hex":"#7c1317","official":true},{"name":"Translucent Light Pink","hex":"#e298b3","official":true},{"name":"Translucent Light Green","hex":"#05a59b","official":true},{"name":"Translucent Light Orange","hex":"#ffbd3a","official":true}]},
      petgpro: {"source":"https://www.esun3d.com/petg-pro-product","colors":[{"name":"Orange","hex":"#ff821b","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Yellow","hex":"#fffc01","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Fire Engine Red","hex":"#bb2028","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Purple","hex":"#793eb6","official":true},{"name":"Translucent Blue","hex":"#01458e","official":true},{"name":"Translucent Orange","hex":"#d65400","official":true},{"name":"Clear","hex":"#dedbcc","official":true},{"name":"Translucent Green","hex":"#a8e6cf","official":true},{"name":"Translucent Red","hex":"#7c1317","official":true},{"name":"Translucent Grey","hex":"#46475b","official":true}]},
      petgmatte: {"source":"https://www.esun3d.com/petg-matte-product","colors":[{"name":"Mint Green","hex":"#69c296","official":true},{"name":"Peach Pink","hex":"#eeb9b3","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Almond Yellow","hex":"#e9e199","official":true},{"name":"Apricot","hex":"#e68a1d","official":true},{"name":"Brick Red","hex":"#9b5347","official":true},{"name":"Light Blue","hex":"#169bea","official":true},{"name":"Light Khaki","hex":"#c6c0a8","official":true},{"name":"Lilac","hex":"#c78dbf","official":true},{"name":"Matcha Green","hex":"#989f4f","official":true},{"name":"Concrete Grey","hex":"#b7b7b5","official":true},{"name":"Dark Grey","hex":"#5f6366","official":true},{"name":"Blue Brick","hex":"#4a6a8b","official":true},{"name":"Terracotta","hex":"#e2725b","official":true},{"name":"Earth Brown","hex":"#6b4423","official":true},{"name":"Alabaster White","hex":"#ddcfc2","official":true}]},
      petgbasic: {"source":"https://www.esun3d.com/epetg-lite-product","colors":[{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Translucent Light Purple","hex":"#463c9d","official":true},{"name":"Translucent Blue","hex":"#01458e","official":true},{"name":"Translucent Orange","hex":"#d65400","official":true},{"name":"Clear","hex":"#dedbcc","official":true},{"name":"Translucent Light Blue","hex":"#0053b0","official":true},{"name":"Translucent Green","hex":"#a8e6cf","official":true},{"name":"Translucent Red","hex":"#7c1317","official":true},{"name":"Translucent Light Pink","hex":"#e298b3","official":true},{"name":"Translucent Light Green","hex":"#05a59b","official":true},{"name":"Translucent Light Orange","hex":"#ffbd3a","official":true}]},
      tpu: {"source":"https://www.esun3d.com/etpu-95a-product","colors":[{"name":"Orange","hex":"#ff821b","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Yellow","hex":"#fffc01","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Translucent Light Purple","hex":"#463c9d","official":true},{"name":"Translucent Aqua","hex":"#80b3a0","official":true},{"name":"Translucent Blue","hex":"#01458e","official":true},{"name":"Translucent Orange","hex":"#d65400","official":true},{"name":"Clear","hex":"#dedbcc","official":true},{"name":"Translucent Green","hex":"#a8e6cf","official":true},{"name":"Translucent Red","hex":"#7c1317","official":true},{"name":"Translucent Pink","hex":"#d23854","official":true},{"name":"Translucent Yellow","hex":"#e7e506","official":true}]},
      silk: {"source":"https://www.esun3d.com/esilk-pla-product","colors":[{"name":"Orange","hex":"#ff821b","official":true},{"name":"Pink","hex":"#ff7f6f","official":true},{"name":"Black","hex":"#272729","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Aqua","hex":"#6bbfe3","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Green","hex":"#1b2d39","official":true},{"name":"Gold","hex":"#eda10f","official":true},{"name":"Grey","hex":"#606783","official":true},{"name":"Purple","hex":"#793eb6","official":true},{"name":"Copper","hex":"#aa3d16","official":true},{"name":"Rose Gold","hex":"#ec896c","official":true},{"name":"Cyan","hex":"#0077cb","official":true},{"name":"Bronze","hex":"#9c957b","official":true}]},
      silkrefill: {"source":"https://www.esun3d.com/epla-silk-refil-set-product","colors":[{"name":"Pink","hex":"#ff7f6f","official":true},{"name":"Red","hex":"#b40200","official":true},{"name":"Silver","hex":"#68676c","official":true},{"name":"White","hex":"#f6f6f6","official":true},{"name":"Blue","hex":"#01378d","official":true},{"name":"Gold","hex":"#eda10f","official":true},{"name":"Purple","hex":"#793eb6","official":true},{"name":"Rose Gold","hex":"#ec896c","official":true}]}
    },
    eryone: {
      abs: {"source":"https://eryone3d.com/products/abs-filament","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"White","hex":"#f3f3f3","official":false}]},
      absplus: {"source":"https://eryone3d.com/products/moq1-abs-filament","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Red","hex":"#ce242b","official":false},{"name":"Grey","hex":"#808080","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"Green","hex":"#279448","official":false}]},
      asa: {"source":"https://eryone3d.com/products/asa-filament","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"White","hex":"#f3f3f3","official":false}]},
      asacf: {"source":"https://eryone3d.com/products/asa-filament","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"Purple Red","hex":"#9d3457","official":false},{"name":"Olive Green","hex":"#68754c","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"Dark Gray","hex":"#51565a","official":false}]},
      petgcf: {"source":"https://eryone3d.com/products/petg-carbon-fiber-filament","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"Dark Gray","hex":"#51565a","official":false},{"name":"Olive Green","hex":"#68754c","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"Purple Red","hex":"#9d3457","official":false},{"name":"Orange","hex":"#f18432","official":false},{"name":"Grass Green","hex":"#6c9c49","official":false}]},
      petglite: {"source":"https://eryone3d.com/products/petg-lite-filament-1-75mm-0-03mm-1kg","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"Red","hex":"#ce242b","official":false},{"name":"Green","hex":"#279448","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"Dark Gray","hex":"#51565a","official":false},{"name":"Transparent","hex":"#c9dce1","official":false},{"name":"Transparent Red","hex":"#c54b4f","official":false},{"name":"Transparent Blue","hex":"#498ec8","official":false},{"name":"Transparent Orange","hex":"#ea873c","official":false}]},
      abscf: {"source":"https://eryone3d.com/products/abs-filament","colors":[{"name":"Black","hex":"#171717","official":false}]},
      pla: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Glossy Black","hex":"#171719","official":false},{"name":"Pearl White","hex":"#e9e4dc","official":false},{"name":"Deep Purple","hex":"#472074","official":false},{"name":"Green","hex":"#279448","official":false},{"name":"Orange","hex":"#f18432","official":false},{"name":"Yellow","hex":"#f5d431","official":false},{"name":"Red","hex":"#ce242b","official":false},{"name":"Transparent","hex":"#c9dce1","official":false},{"name":"Silver","hex":"#b9bdc3","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Ivory White","hex":"#eae2cd","official":false},{"name":"Carbon Black","hex":"#222225","official":false},{"name":"Jet Black","hex":"#090909","official":false},{"name":"Black","hex":"#171717","official":false},{"name":"Chinese Red","hex":"#ba202b","official":false},{"name":"Agate Gray","hex":"#767977","official":false},{"name":"Signal Gray","hex":"#626b72","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"Cool White","hex":"#e4edf4","official":false},{"name":"Skin","hex":"#e8b99a","official":false}]},
      plus: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Green","hex":"#279448","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Red","hex":"#ce242b","official":false},{"name":"Black","hex":"#171717","official":false},{"name":"Gray","hex":"#808080","official":false}]},
      matte: {"source":"https://eryone3d.com/products/matte-pla","colors":[{"name":"Fig Color","hex":"#976681","official":false},{"name":"Pumpkin Orange","hex":"#dc7131","official":false},{"name":"Iced Latte","hex":"#c8a88c","official":false},{"name":"Nut Brown","hex":"#866344","official":false},{"name":"Grass Green","hex":"#6c9c49","official":false},{"name":"Aqua Blue","hex":"#54bfd2","official":false},{"name":"Blue Lilac","hex":"#9d91cb","official":false},{"name":"Black","hex":"#171717","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"Navy Blue","hex":"#25365d","official":false},{"name":"Olive Green","hex":"#68754c","official":false},{"name":"Skin","hex":"#e8b99a","official":false},{"name":"Red Wax","hex":"#ad413b","official":false},{"name":"Army Green","hex":"#59643d","official":false},{"name":"Yellow","hex":"#f5d431","official":false},{"name":"Pink","hex":"#ef8fb2","official":false},{"name":"Red","hex":"#ce242b","official":false},{"name":"Pottery Red","hex":"#a84937","official":false},{"name":"Mint Green","hex":"#8ecdae","official":false},{"name":"Black Forest Green","hex":"#194b40","official":false},{"name":"Ruby Red","hex":"#a8233e","official":false}]},
      petg: {"source":"https://eryone3d.com/products/petg","colors":[{"name":"Red","hex":"#ce242b","official":false},{"name":"Yellow","hex":"#f5d431","official":false},{"name":"Orange","hex":"#f18432","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"Transparent","hex":"#c9dce1","official":false},{"name":"Black","hex":"#171717","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"Transparent Red","hex":"#c54b4f","official":false},{"name":"Transparent Blue","hex":"#498ec8","official":false}]},
      tpu95: {"source":"https://eryone3d.com/products/tpu","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"Transparent Red","hex":"#c54b4f","official":false},{"name":"Transparent Blue","hex":"#498ec8","official":false},{"name":"Transparent","hex":"#c9dce1","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Aurora Rainbow","hex":"#55b6a8","official":false},{"name":"Sea Glass Rainbow","hex":"#56b2ba","official":false}]},
      tpu90: {"source":"https://uk.eryone3d.com/products/tpu-90a-filament","colors":[{"name":"Solid White","hex":"#f4f4f4","official":false},{"name":"Transparent","hex":"#c9dce1","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"Transparent Blue","hex":"#498ec8","official":false},{"name":"Transparent Red","hex":"#c54b4f","official":false},{"name":"Solid Black","hex":"#171717","official":false}]},
      tpu85: {"source":"https://eryone3d.com/products/tpu-85a-flexible-filament-1-75mm-0-03mm-1kg","colors":[{"name":"Solid Black","hex":"#171717","official":false},{"name":"Solid White","hex":"#f4f4f4","official":false},{"name":"Gray","hex":"#808080","official":false},{"name":"Transparent","hex":"#c9dce1","official":false},{"name":"Transparent Red","hex":"#c54b4f","official":false},{"name":"Transparent Blue","hex":"#498ec8","official":false}]},
      silk: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Blue","hex":"#2655c5","official":false},{"name":"Gold","hex":"#c89b32","official":false},{"name":"White","hex":"#f3f3f3","official":false},{"name":"Silver","hex":"#b9bdc3","official":false},{"name":"Pink","hex":"#ef8fb2","official":false},{"name":"Dark Green","hex":"#236443","official":false}]},
      ultrasilk: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Black","hex":"#171717","official":false},{"name":"Red","hex":"#ce242b","official":false},{"name":"Bronze","hex":"#a67547","official":false},{"name":"Copper","hex":"#b87333","official":false},{"name":"Silver","hex":"#b9bdc3","official":false},{"name":"Gold","hex":"#c89b32","official":false},{"name":"Dark Gold","hex":"#9b731e","official":false}]},
      dual: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Yellow & Green","hex":"#f5d431","official":false,"gradient":"linear-gradient(110deg, #f5d431, #279448)"},{"name":"Blue & Green","hex":"#2655c5","official":false,"gradient":"linear-gradient(110deg, #2655c5, #279448)"},{"name":"Gold & Purple","hex":"#c89b32","official":false,"gradient":"linear-gradient(110deg, #c89b32, #814db3)"},{"name":"Gold & Silver","hex":"#c89b32","official":false,"gradient":"linear-gradient(110deg, #c89b32, #b9bdc3)"},{"name":"Gold & Copper","hex":"#c89b32","official":false,"gradient":"linear-gradient(110deg, #c89b32, #b87333)"},{"name":"Red & Green","hex":"#ce242b","official":false,"gradient":"linear-gradient(110deg, #ce242b, #279448)"},{"name":"Red & Blue","hex":"#ce242b","official":false,"gradient":"linear-gradient(110deg, #ce242b, #2655c5)"},{"name":"Red & Gold","hex":"#ce242b","official":false,"gradient":"linear-gradient(110deg, #ce242b, #c89b32)"},{"name":"Black & Dark Green","hex":"#171717","official":false,"gradient":"linear-gradient(110deg, #171717, #236443)"},{"name":"Rose Red & Light Blue","hex":"#ce536d","official":false,"gradient":"linear-gradient(110deg, #ce536d, #80c6e8)"},{"name":"Black & Red","hex":"#171717","official":false,"gradient":"linear-gradient(110deg, #171717, #ce242b)"},{"name":"Black & Purple","hex":"#171717","official":false,"gradient":"linear-gradient(110deg, #171717, #814db3)"}]},
      triple: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Gold & Silver & Copper","hex":"#c89b32","official":false,"gradient":"linear-gradient(110deg, #c89b32, #b9bdc3, #b87333)"},{"name":"Red & Blue & Green","hex":"#ce242b","official":false,"gradient":"linear-gradient(110deg, #ce242b, #2655c5, #279448)"},{"name":"Red & Gold & Purple","hex":"#ce242b","official":false,"gradient":"linear-gradient(110deg, #ce242b, #c89b32, #814db3)"},{"name":"Orange & Blue & Green","hex":"#f18432","official":false,"gradient":"linear-gradient(110deg, #f18432, #2655c5, #279448)"},{"name":"Red & Yellow & Blue","hex":"#ce242b","official":false,"gradient":"linear-gradient(110deg, #ce242b, #f5d431, #2655c5)"},{"name":"Black & Red & Gold","hex":"#171717","official":false,"gradient":"linear-gradient(110deg, #171717, #ce242b, #c89b32)"},{"name":"Black & Gold & Purple","hex":"#171717","official":false,"gradient":"linear-gradient(110deg, #171717, #c89b32, #814db3)"},{"name":"Black & Blue & Purple","hex":"#171717","official":false,"gradient":"linear-gradient(110deg, #171717, #2655c5, #814db3)"}]},
      galaxy: {"source":"https://eryone3d.com/products/eu-only-pla-all-series-filament","colors":[{"name":"Red","hex":"#ce242b","official":false},{"name":"Black","hex":"#171717","official":false},{"name":"Blue","hex":"#2655c5","official":false},{"name":"Silver","hex":"#b9bdc3","official":false},{"name":"Purple","hex":"#814db3","official":false}]}
    }
  };
  const extraTypes = {
    esun: {
      'pla':'pla','pla basic':'pla','pla+':'plus','pla pro':'plus','pla+ refill':'plus',
      'pla matte':'matte','epla matte':'matte','pla silk':'silk','epla silk':'silk','pla silk refill':'silkrefill',
      'petg':'petg','petg pro':'petgpro','petg+':'petgpro','petg matte':'petgmatte',
      'petg basic':'petgbasic','epetg':'petgbasic','petg basic refill':'petgbasic','tpu 95a':'tpu','etpu 95a':'tpu'
      ,'abs':'abs','eabs':'abs','abs+':'absplus','asa':'asa','easa':'asa','asa+':'asa','pla cf':'placf'
    },
    eryone: {
      'pla':'pla','standard pla':'pla','pla+':'plus','pla matte':'matte','matte pla':'matte',
      'petg':'petg','standard petg':'petg','tpu 95a':'tpu95','tpu 90a':'tpu90','tpu 85a':'tpu85',
      'pla silk':'silk','silk pla':'silk','pla ultra silk':'ultrasilk','ultra silk pla':'ultrasilk',
      'pla silk dual color':'dual','silk dual color pla':'dual','pla silk triple color':'triple','silk tri color pla':'triple',
      'pla galaxy':'galaxy','abs':'abs','abs+':'absplus','abs cf':'abscf','asa':'asa','asa cf':'asacf',
      'petg cf':'petgcf','petg lite':'petglite'
    }
  };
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
    if (key === 'etpu' && Number(hardness)) key = 'tpu';
    if (key === 'tpu' && Number(hardness)) key += ' ' + Number(hardness) + 'a';
    const extraBrand = normalize(brand);
    const extraEntry = extra?.[extraBrand]?.[extraTypes[extraBrand]?.[key]];
    if (extraEntry) return extraEntry;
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
      hint.replaceChildren(document.createTextNode(`${match.gradient?'Mehrfarbige Näherung, erste Farbe als Einzelvorschau':match.official?'Hersteller-HEX':'Näherungsfarbe'} · ${match.hex} · `));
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
      const chip=document.createElement('span'); chip.className='catalog-chip'; chip.style.background=color.gradient || color.hex;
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
