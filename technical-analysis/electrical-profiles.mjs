const pulling = (model, wp, frame, bifacial, voc, vmp, imp, isc, documentCode, bifacial10 = null) => ({
 model, wp, frame, bifacial, voc, vmp, imp, isc, bifacial10,
 manufacturer: 'PULLING ENERGY', vocTempCoefficient: -0.0025, vmpTempCoefficient: null,
 maxSystemV: 1500, seriesFuseA: 25, document: 'Pulling Energy · ficha ' + documentCode + ' · p. 2'
});

const pullingModules = [
 pulling('PU600DNM101',600,'alumínio',true,52.16,43.68,13.74,14.30,'860006035',{voc:52.36,imp:15.08,isc:15.93}),
 pulling('PU600DNM101',600,'fibra de vidro',true,52.17,43.08,13.93,14.43,'860006158',{voc:52.17,imp:15.32,isc:15.97}),
 pulling('PU600DNM102',600,'fibra de vidro',true,49.02,41.12,14.59,15.40,'860006157',{voc:49.02,imp:16.05,isc:17.04}),
 pulling('PU600SNM101',600,'fibra de vidro',false,52.16,43.68,13.74,14.30,'860006039'),
 pulling('PU630DNG12R',630,'fibra de vidro',true,49.95,41.46,15.20,16.05,'860006159',{voc:49.95,imp:16.71,isc:17.62}),
 pulling('PU630SNM102',630,'alumínio',false,52.49,43.88,14.36,15.21,'860006038')
];
const solarNPlus = {
 model:'SP-N16B/132HG620W',manufacturer:'SOLAR N PLUS',wp:620,bifacial:true,
 vmp:40.74,voc:49.08,imp:15.22,isc:16.08,vocTempCoefficient:-0.0025,
 vmpTempCoefficient:null,maxSystemV:1500,seriesFuseA:30,
 document:'Solar N Plus SP-N16B/132HG (compósito), V4.1 de 16/06/2025, tabela 620 W'
};

export function findModuleCandidates(payload, identity, description) {
 const make = String(payload.moduloFabricante || '').trim();
 const code = identity.code?.toUpperCase();
 if (/^SOLAR\s+N\s+PLUS$/i.test(make) && payload.moduloWp === 620 && code === solarNPlus.model) return [solarNPlus];
 if (!/^PULLING(?:\s+ENERGY)?$/i.test(make)) return [];
 const text = (payload.tipoModulo || '') + ' ' + description;
 const facial = text.match(/\b(mono|bi)facial\b/i)?.[1].toLowerCase();
 const frame = /fibra\s+de\s+vidro|fiberglass/i.test(description) ? 'fibra de vidro'
  : /alum[ií]nio|aluminum/i.test(description) ? 'alumínio' : null;
 if (!code && !facial) return [];
 return pullingModules.filter(m => m.wp === payload.moduloWp && (!code || m.model === code)
  && (!facial || m.bifacial === (facial === 'bi')) && (!frame || frame === m.frame));
}

const inverters = [
 {
  model:'ASW60K-LT-G3',manufacturer:'Solplanet',acW:60000,maxDcW:90000,maxDcV:1100,
  mpptMinV:200,mpptMaxV:1000,startupV:250,maxStringsPerMppt:2,
  mpptMaxImp:[40,32,32,40,32],mpptMaxIsc:[60,48,48,60,48],maxStringImp:20,
  alias:/^Solplanet\s+ASW\s*60\s*k\s*w\s*\(LT\s*-?\s*G3\)/i,
  document:'Solplanet ASW45/50/60K-LT-G3, ficha técnica Out/2023, coluna ASW60K-LT-G3'
 },
 {
  model:'SUN-3K-G05P1-EU-CM1',manufacturer:'Deye',acW:3000,maxDcW:4500,maxDcV:550,
  mpptMinV:40,mpptMaxV:500,startupV:50,maxStringsPerMppt:1,mpptMaxImp:[20],mpptMaxIsc:[30],maxStringImp:20,
  ratedMpptMinV:270,alias:/^Deye\s+3\s*kW\s*\(G05P1-EU-CM1\)/i,
  document:'Deye SUN-(1–4)K-G05P1-EU-CM1 · manual EN de 25/02/2026, coluna SUN-3K'
 },
 {
  model:'ASN-3SL',manufacturer:'Auxsol',acW:3000,maxDcW:4500,maxDcV:550,
  mpptMinV:40,mpptMaxV:520,startupV:40,maxStringsPerMppt:1,mpptMaxImp:[18],mpptMaxIsc:[22],maxStringImp:18,
  alias:/^Auxsol\s+3\s*kW\s*\(SL\)/i,
  document:'Auxsol ASN-(3–3.3)SL e ASN-(3.6–6)SL-G2 · ficha 2025_05, coluna ASN-3SL'
 },
 {
  model:'ASN-5SL-G2',manufacturer:'Auxsol',acW:5000,maxDcW:7500,maxDcV:550,
  mpptMinV:40,mpptMaxV:520,startupV:40,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[22,22],maxStringImp:18,
  alias:/^Auxsol\s+5\s*kW\s*\(SL-G2\)/i,
  document:'Auxsol ASN-(3–3.3)SL e ASN-(3.6–6)SL-G2 · ficha 2025_05, coluna ASN-5SL-G2'
 },
 {
  model:'S6-GR1P3K-M',manufacturer:'Solis',acW:3000,maxDcW:5100,maxDcV:550,
  mpptMinV:80,mpptMaxV:500,startupV:90,maxStringsPerMppt:1,mpptMaxImp:[14],mpptMaxIsc:[22],maxStringImp:14,
  alias:/^Solis\s+3\s*kW\s*\(S6-GR1P-M\)/i,
  document:'Solis S6-GR1P(2–3)K-M · ficha BR, coluna S6-GR1P3K-M (14 A). Conferir a revisão; a Solis também documenta uma variante de 16 A.'
 },
 {
  model:'GW3300-XS-30',manufacturer:'GoodWe',acW:3300,maxDcW:6600,maxDcV:600,
  mpptMinV:40,mpptMaxV:550,startupV:50,maxStringsPerMppt:1,mpptMaxImp:[16],mpptMaxIsc:[25],maxStringImp:16,
  ratedMpptMinV:280,alias:/^GoodWe\s+3[,.]3\s*kW\s*\(XS-30\)/i,document:'GoodWe XS G3 · manual PT V1.8, coluna GW3300-XS-30'
 },
 {
  model:'GW5K-DNS-G40',manufacturer:'GoodWe',acW:5000,maxDcW:10000,maxDcV:600,
  mpptMinV:40,mpptMaxV:560,startupV:50,maxStringsPerMppt:1,mpptMaxImp:[20,20],mpptMaxIsc:[26,26],maxStringImp:20,
  ratedMpptMinV:165,alias:/^GoodWe\s+5\s*kW\s*\(DNS-G40\)/i,document:'GoodWe DNS G4 · ficha e manual PT, coluna GW5K-DNS-G40'
 },
 {
  model:'SUN-5K-G05P1-EU-CM2',manufacturer:'Deye',acW:5000,maxDcW:7500,maxDcV:500,
  mpptMinV:70,mpptMaxV:450,startupV:80,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[27,27],maxStringImp:18,
  ratedMpptMinV:180,alias:/^Deye\s+5\s*kW\s*\(G05P1-EU-CM2\)/i,
  document:'Deye SUN-(3.6–8)K-G05P1-EU-CM2 · manual PT de 04/01/2026, coluna SUN-5K'
 },
 {
  model:'ASW5000-S-G2',manufacturer:'Solplanet',acW:5000,maxDcW:7500,maxDcV:600,
  mpptMinV:60,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[24,24],maxStringImp:16,
  alias:/^Solplanet\s+(?:ASW\s*5\s*kW\s*\(S-G2\)|5\s*kW\s*\(ASW\s*5K\s+S-G2\))/i,
  document:'Solplanet ASW 3–6K-S-G2 · ficha EN Out/2023, coluna ASW5000-S-G2'
 },
 {
  model:'ASN-6SL-G2',manufacturer:'Auxsol',acW:6000,maxDcW:9000,maxDcV:550,
  mpptMinV:40,mpptMaxV:520,startupV:40,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[22,22],maxStringImp:18,
  alias:/^Auxsol\s+6\s*kW\s*\(SL-G2\)/i,
  document:'Auxsol ASN-(3–3.3)SL e ASN-(3.6–6)SL-G2 · ficha 2025_05, coluna ASN-6SL-G2'
 },
 {
  model:'SUN-6K-G05P1-EU-CM2',manufacturer:'Deye',acW:6000,maxDcW:9000,maxDcV:500,
  mpptMinV:70,mpptMaxV:450,startupV:80,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[27,27],maxStringImp:18,
  ratedMpptMinV:215,alias:/^Deye\s+6\s*kW\s*\(G05P1-EU-CM2\)/i,
  document:'Deye SUN-(3.6–8)K-G05P1-EU-CM2 · manual PT de 04/01/2026, coluna SUN-6K'
 },
 {
  model:'SUN-7.5K-G05P1-EU-CM2',manufacturer:'Deye',acW:7500,maxDcW:11300,maxDcV:550,
  mpptMinV:70,mpptMaxV:500,startupV:80,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[27,27],maxStringImp:18,
  ratedMpptMinV:270,alias:/^Deye\s+7[,.]5\s*kW\s*\(G05P1-EU-CM2\)/i,
  document:'Deye SUN-(3.6–8)K-G05P1-EU-CM2 · manual PT de 04/01/2026, coluna SUN-7.5K'
 },
 {
  model:'GW6K-DNS-G40',manufacturer:'GoodWe',acW:6000,maxDcW:12000,maxDcV:600,
  mpptMinV:40,mpptMaxV:560,startupV:50,maxStringsPerMppt:1,mpptMaxImp:[20,20],mpptMaxIsc:[26,26],maxStringImp:20,
  ratedMpptMinV:195,alias:/^GoodWe\s+6\s*kW\s*\(DNS-G40\)/i,
  document:'GoodWe DNS G4 · ficha e manual PT, coluna GW6K-DNS-G40'
 },
 {
  model:'ASW6000-S-G2',manufacturer:'Solplanet',acW:6000,maxDcW:9000,maxDcV:600,
  mpptMinV:60,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[24,24],maxStringImp:16,
  alias:/^Solplanet\s+(?:ASW\s*6\s*kW\s*\(S-G2\)|6\s*kW\s*\(ASW\s*6K\s+S-G2\))/i,
  document:'Solplanet ASW 3–6K-S-G2 · ficha EN Out/2023, coluna ASW6000-S-G2'
 },
 {
  model:'S6-GR1P5K-S',manufacturer:'Solis',acW:5000,maxDcW:8500,maxDcV:550,
  mpptMinV:90,mpptMaxV:550,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[22,22],maxStringImp:16,
  alias:/^Solis\s+5\s*kW\s*\(S6-GR1P-S\)/i,
  document:'Solis S6-GR1P(2.5–6)K-S · ficha BR, coluna 5 kW (16 A). Confirmar se o código da etiqueta é a revisão de 16 A ou de 21 A.'
 },
 {
  model:'S6-GR1P6K-S',manufacturer:'Solis',acW:6000,maxDcW:10200,maxDcV:550,
  mpptMinV:90,mpptMaxV:550,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[22,22],maxStringImp:16,
  alias:/^Solis\s+6\s*kW\s*\(S6-GR1P-S\)/i,
  document:'Solis S6-GR1P(2.5–6)K-S · ficha BR, coluna 6 kW (16 A). Confirmar se o código da etiqueta é a revisão de 16 A ou de 21 A.'
 }
];

export function findInverterProfile(description, manufacturer, powerKw) {
 const text = description.trim().toUpperCase();
 const make = manufacturer.toUpperCase();
 // A model followed by another suffix represents a different hardware variant.
 const tokens = text.match(/[A-Z0-9]+(?:[.-][A-Z0-9]+)+/g) || [];
 if (make === 'SOLIS' && (/\b21\s*A\b/.test(text) || (powerKw===3 && /\b16\s*A\b/.test(text)))) return null;
 return inverters.find(({model, manufacturer: name, alias, acW}) =>
  name.toUpperCase() === make && (!powerKw || Math.abs(powerKw * 1000 - acW) < 0.01)
  && (tokens.includes(model) || alias?.test(description))) || null;
}
