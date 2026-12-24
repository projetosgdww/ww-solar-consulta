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
const ronma620 = {
 model:'RM-620W-182R/132TB',manufacturer:'RONMA SOLAR',wp:620,frame:'compósito',bifacial:true,
 voc:49.60,vmp:41.40,imp:14.99,isc:15.91,vocTempCoefficient:-0.0025,vmpTempCoefficient:null,
 maxSystemV:1500,seriesFuseA:30,document:'Ronma SKYMAX RM-620W-182R/132TB · ficha do fabricante, moldura compósita, tabela STC 620 W',
 documentUrl:'https://prod-platform-api.s3.amazonaws.com/components/697a6ae933ae29bbc92559c9/DATASHEET%20-%20IMO00303%20-%20RM620W-182R132TB.pdf'
};
const dmegc625 = {
 model:'DM625G12RT-B66HBW-P',manufacturer:'DMEGC',wp:625,bifacial:true,
 voc:49.29,vmp:41.05,imp:15.25,isc:16.17,vocTempCoefficient:-0.0025,vmpTempCoefficient:null,
 bifacial10:{voc:49.30,imp:16.83,isc:17.79},maxSystemV:1500,seriesFuseA:30,
 document:'DMEGC DM625G12RT-B66HBW-P · ficha SOO-665572 · tabelas STC e ganho bifacial de 10%'
};
const znshine600 = {
 model:'ZXNR-MD120 (600 W)',manufacturer:'ZNSHINE',wp:600,bifacial:false,
 voc:45.80,vmp:38.60,imp:15.55,isc:16.43,vocTempCoefficient:-0.0023,vmpTempCoefficient:null,
 maxSystemV:1500,seriesFuseA:25,
 document:'ZNSHINE ZXNR-MD120 · ficha SOO-545852 · tabela 600 W. Monofacial conforme composição comercial, confirmar tecnologia na etiqueta.'
};

// Reference envelopes from the supplied Embrastec 1040 Vcc datasheets.
// The commercial composition names the port count, not the shipped SKU.
export function findEmbrastecBoxReference(description) {
 const label=String(description||'');
 if(!/\bEmbrastec\b/i.test(label))return null;
 const match=label.match(/\b([13])\s*E\s*[/–-]\s*\1\s*S\b/i);
 if(!match)return null;
 return match[1]==='1'
  ?{inputs:1,outputs:1,maxV:1040,maxInputA:40,code:'S1.10.4.01.01-01.01'}
  :{inputs:3,outputs:3,maxV:1040,maxInputA:32,code:'S1.10.4.03.03-02.03'};
}

export function findModuleCandidates(payload, identity, description) {
 const make = String(payload.moduloFabricante || '').trim();
 const text = (payload.tipoModulo || '') + ' ' + description;
 const code = identity.code?.toUpperCase();
 // TCL official HSM-ND66-GR datasheet, STC and BNPI by wattage.
 const tclValues={
  605:[48.28,40.39,14.98,15.90,48.28,16.48,17.49],
  610:[48.50,40.59,15.03,15.95,48.50,16.53,17.55],
  615:[48.72,40.79,15.08,16.00,48.72,16.59,17.60],
  620:[48.94,40.98,15.13,16.05,48.94,16.64,17.66],
  625:[49.16,41.18,15.18,16.10,49.16,16.70,17.71],
  630:[49.38,41.37,15.23,16.15,49.38,16.75,17.77]
 };
 const tv=tclValues[payload.moduloWp];
 if(/^TCL(?:\s+SOLAR)?$/i.test(make)&&tv&&code==='HSM-ND66-GR'+payload.moduloWp&&
  /\bbifacial\b/i.test(text)&&/\b(?:alum[ií]nio|30\s*mm)\b/i.test(text)){
  const [voc,vmp,imp,isc,bvoc,bimp,bisc]=tv;
  return [{model:code,manufacturer:'TCL Solar',wp:payload.moduloWp,bifacial:true,
   voc,vmp,imp,isc,vocTempCoefficient:-0.0024,vmpTempCoefficient:null,maxSystemV:1000,
   seriesFuseA:30,bifacial10:{voc:bvoc,imp:bimp,isc:bisc},
   document:'TCL HSM-ND66-GR · ficha oficial, dados STC e ganho bifacial de 10%. Tensão de sistema conservadora de 1000 V até confirmar a versão de 1000/1500 V na etiqueta.',
   documentUrl:'https://www.tcl.com/content/dam/brandsite/region/global/guangfu/residential-pv-system/document/tcl-residential-pv-system-datasheet-en.pdf'}];
 }

 if (/^ELITE(?:\s+SOLAR)?$/i.test(make) && payload.moduloWp===620 && code==='ET-NR66TBH620GL') {
  // The V2 datasheet identifies a 30 mm construction for the same printed code.
  const common={model:code,manufacturer:'Elite Solar',wp:620,bifacial:true,
   vocTempCoefficient:-0.0022,vmpTempCoefficient:null,maxSystemV:1500,seriesFuseA:30};
  const variants=[
   {...common,frame:'vidro 30 mm',voc:48.3,vmp:41.4,imp:14.98,isc:15.92,
    document:'Elite Solar ET-NR66TBH605–625GL · ficha M/ET-PD-EN2024Y2, versão de 30 mm.',
    documentUrl:'https://tienda.citsolar.mx/wp-content/uploads/2025/07/ET-NR66TBH605-625GL-2.pdf'},
   {...common,frame:'vidro 30 mm · Vanta Pro',voc:49.1,vmp:40.82,imp:15.19,isc:16.06,
    document:'Elite Solar Vanta Pro ET-NR66TBH610–630GL · ficha M/ET-PD-EN2026V2.',
    documentUrl:'https://cdn.elite-solar.com/uploads/20260623/4b1694f01d7b5cd5471139997e8361e3.pdf'}
  ];
  return /M\/ET-PD-EN2026V2/i.test(String(payload.tipoModulo||''))?[variants[1]]:variants;
 }
 if (/^SOLAR\s+N\s+PLUS$/i.test(make) && payload.moduloWp === 620 && code === solarNPlus.model) return [solarNPlus];
 if (/^RONMA(?:\s+SOLAR)?$/i.test(make) && payload.moduloWp === 620 && (!code || code === ronma620.model)
  && /\bbifacial\b/i.test(text) && /comp[oó]sito/i.test(text) && !/alum[ií]nio/i.test(text)) return [ronma620];
 if (/^DMEGC$/i.test(make) && payload.moduloWp === 625 && (code === dmegc625.model
  || (!code && /\bSOO-665572\b/i.test(text)))) return [dmegc625];
 if (/^ZNSHINE$/i.test(make) && payload.moduloWp === 600 && /\bmonofacial\b/i.test(text)
  && (!code || code === 'ZXNR-MD120' || code === znshine600.model) && /\bSOO-545852\b/i.test(text)) return [znshine600];
 if (!/^PULLING(?:\s+ENERGY)?$/i.test(make)) return [];
 const facial = text.match(/\b(mono|bi)facial\b/i)?.[1].toLowerCase();
 const frame = /fibra\s+de\s+vidro|fiberglass/i.test(description) ? 'fibra de vidro'
  : /alum[ií]nio|aluminum/i.test(description) ? 'alumínio' : null;
 if (!code && !facial) return [];
 return pullingModules.filter(m => m.wp === payload.moduloWp && (!code || m.model === code)
  && (!facial || m.bifacial === (facial === 'bi')) && (!frame || frame === m.frame));
}

const inverters = [
 ...[12,20].map(kw=>({
  model:'ASW'+kw+'K-LT-G2-PRO',manufacturer:'Solplanet',acW:kw*1000,maxDcW:kw*1500,
  maxDcV:1100,mpptMinV:150,mpptMaxV:1000,minInputV:125,startupV:180,
  stringsByMppt:kw===12?[2,1]:[2,2],mpptMaxImp:kw===12?[32,20]:[32,32],
  mpptMaxIsc:kw===12?[48,30]:[48,48],maxStringImp:null,expectedMppts:2,
  documentUrl:'https://solplanet.net/wp-content/uploads/2022/05/Datasheet-ASW-ASW-12-20K-LT-G2-Pro-Series-Global-EN_0924_web-2.pdf',
  document:'Solplanet ASW LT-G2 Pro · ficha oficial setembro 2024, p. 2. Potência FV indicada em STC.',
  configurationNote:'Confirmar revisão, limites individuais dos conectores e condições de operação.'
 })),
 ...[15,20].map(kw=>({
  model:'SG'+kw+'RT-P2',manufacturer:'Sungrow',acW:kw*1000,maxDcW:kw*1500,
  dcPowerRecommended:true,maxDcV:1100,mpptMinV:160,mpptMaxV:1000,minInputV:160,startupV:180,
  stringsByMppt:[2,2],mpptMaxImp:[32,32],mpptMaxIsc:[40,40],maxStringImp:null,
  documentUrl:'https://info-support.sungrowpower.com/application/pdf/2023/11/24/DS_20231113_SG15_17_20RT-P2_Datasheet_V2_EN.pdf',
  document:'Sungrow SG15/17/20RT-P2 · ficha oficial V2, p. 2. Potência FV máxima recomendada.',
  configurationNote:'Confirmar revisão e limites individuais dos conectores.'
 })),
 {
  model:'S5-GC-60K',manufacturer:'Solis',acW:60000,maxDcW:90000,maxDcV:1100,
  mpptMinV:180,mpptMaxV:1000,startupV:195,stringsByMppt:[2,2,2,2,2,2],
  mpptMaxImp:[32,32,32,32,32,32],mpptMaxIsc:[40,40,40,40,40,40],maxStringImp:null,
  documentUrl:'https://www.ginlong.com/uploads/file/Solis_Manual_S5-GC%2850-70%29K_EUR_ESP_V1%2C2.pdf',
  document:'Solis S5-GC-60K · manual oficial V1.2, tabela técnica.',
  configurationNote:'Confirmar revisão e limites individuais dos conectores; não aplicar à variante HV.'
 },

 {
  model:'ASN-30TL-G2',manufacturer:'Auxsol',acW:30000,maxDcW:45000,maxDcV:1100,
  mpptMinV:150,mpptMaxV:1000,startupV:160,stringsByMppt:[2,2,2],
  mpptMaxImp:[40,32,32],mpptMaxIsc:[50,40,40],maxStringImp:null,expectedMppts:3,
  alias:/^Auxsol\s+30\s*kW\s*(?:\(TL-G2\)|TL-G2)(?=\s|$)/i,
  documentUrl:'https://www.auxsol.com/data-file-view/2c91838099c93095019b67f45aee0123',
  document:'Auxsol ASN-30TL-G2 · manual oficial, seção 7, p. 46–47.',
  configurationNote:'O código TL-G2 do catálogo foi associado ao ASN-30TL-G2 trifásico de 380 V e 3 MPPTs. Confirmar a etiqueta, o mapa das entradas e os limites de cada conector.'
 },
 {
  model:'SG30CX-P2',manufacturer:'Sungrow',acW:30000,maxDcW:42000,dcPowerRecommended:true,maxDcV:1100,
  mpptMinV:160,mpptMaxV:1000,startupV:200,stringsByMppt:[2,2,2],
  mpptMaxImp:[30,30,30],mpptMaxIsc:[40,40,40],maxStringImp:30,expectedMppts:3,
  alias:/^Sungrow\s+30\s*kW\s*(?:\(SG-CX-P2\)|SG-CX-P2\b)/i,
  documentUrl:'https://info-support.sungrowpower.com/application/pdf/2024/09/13/DS_20240709_SG25_30_33CX-P2_Datasheet_V5_EN.pdf',
  document:'Sungrow SG30CX-P2 · datasheet oficial V5, p. 2. Potência CC máxima recomendada.',
  configurationNote:'Confirmar a versão CX-P2 na etiqueta e os limites de corrente, inclusive o ganho bifacial.'
 },
 {
  model:'ASW30K-LT-G3',manufacturer:'Solplanet',acW:30000,maxDcW:39000,maxDcV:1100,
  mpptMinV:180,mpptMaxV:1000,minInputV:160,startupV:200,stringsByMppt:[2,2,2],
  mpptMaxImp:[32,32,32],mpptMaxIsc:[48,48,48],maxStringImp:null,expectedMppts:3,
  alias:/^Solplanet\s+ASW\s*30\s*kW\s*(?:\(LT-G3\)|LT-G3)(?=\s|$)/i,
  documentUrl:'https://static.souenergy.com.br/catalog/product/file/Datasheet_-_Solplanet_ASW30K-LT-G3_-_AFCI.pdf',
  document:'Solplanet ASW30K-LT-G3 · ficha AFCI BR, 45 kWp. Manual EN informa 39 kWp. Usar 39 kWp até confirmar a revisão.',
  configurationNote:'Divergência de potência CC entre fichas de 39 e 45 kWp. Confirmar revisão e limite com fabricante antes da emissão.'
 },
 {
  model:'GW30K-SDT-C30',manufacturer:'GoodWe',acW:30000,maxDcW:54000,maxDcV:1100,
  mpptMinV:140,mpptMaxV:1000,startupV:160,stringsByMppt:[2,2],
  mpptMaxImp:[42,32],mpptMaxIsc:[52.5,40],maxStringImp:null,expectedMppts:2,
  alias:/^GoodWe\s+GW\s*30\s*kW\s*\(SDT-C30\)/i,
  document:'GoodWe GW30K-SDT-C30 · ficha BR SDT G3 30–50 kW e manual SDT G3 EN, p. 172 (2 strings por MPPT). Confirmar variante na etiqueta.',
  configurationNote:'Arranjo preliminar com hipótese de célula a 5 °C. Confirmar temperatura mínima local, variante, limites por entrada, Vmp a quente e ganho bifacial no projeto executivo.'
 },
 ...[
  {model:'SG5.0RS-L2',kw:5,dc:7500,mppts:2},
  {model:'SG6.0RS-L2',kw:6,dc:9000,mppts:2},
  {model:'SG7.5RS-L2',kw:7.5,dc:11250,mppts:3},
  {model:'SG10RS-L2',kw:10,dc:15000,mppts:3}
 ].map(({model,kw,dc,mppts})=>({
  model,manufacturer:'Sungrow',acW:kw*1000,maxDcW:dc,dcPowerRecommended:true,maxDcV:600,
  mpptMinV:40,mpptMaxV:560,startupV:50,maxStringsPerMppt:1,
  mpptMaxImp:Array(mppts).fill(20),mpptMaxIsc:Array(mppts).fill(25),maxStringImp:20,
  alias:new RegExp(String.raw`^Sungrow\s+`+String(kw).replace('.', '[,.]')+String.raw`\s*kW\s*\(SG-RS-L2\)`, 'i'),
  expectedMppts:mppts,
  documentUrl:mppts===2?'https://info-support.sungrowpower.com/product-materials/4c415204-f799-47fa-a093-48dd9a48abcd.pdf':'https://www.sungrowpower.com/bra/en/products/string-inverter/b-sg7-5-8-10rs-l2',
  document:'Sungrow '+model+' · manual '+(mppts===2?'SG3.0–6.0RS-L2':'SG7.5–10RS-L2')+' UEN V12 202601, seção 10.1. Potência CC máxima recomendada.'
 })),
 ...[
  {model:'ASN-7.3SL-G2-PRO',kw:7.3,code:'SL-G2-PRO',dc:14600,imp:[32,18],isc:[40,23],url:'https://www.auxsol.com/data-file-view/40289ffc8a0232a1018a024379650473'},
  {model:'ASN-10.5SL-G2',kw:10.5,code:'SL-G2',dc:21000,imp:[32,20],isc:[40,25],url:'https://www.auxsol.com/data-file-view/40289ffc8a0232a1018a024379650473'}
 ].map(({model,kw,code,dc,imp,isc,url})=>({
  model,manufacturer:'Auxsol',acW:kw*1000,maxDcW:dc,dcPowerRecommended:true,maxDcV:550,
  mpptMinV:40,mpptMaxV:520,startupV:40,stringsByMppt:[2,1],mpptMaxImp:imp,mpptMaxIsc:isc,maxStringImp:null,
  expectedMppts:2,documentUrl:url,
  configurationNote:'Confirmar na etiqueta a revisão e a ligação das entradas por MPPT. Os limites individuais dos conectores e as proteções devem ser verificados no projeto. '+(kw===10.5?'Há divergência entre fichas regionais; o estudo usa 520 V e 20 A no segundo MPPT como limites conservadores.':''),
  document:'Auxsol '+model+' · ficha oficial da série ASN 7.3–10.5 SL G2. Potência CC recomendada.',
  alias:new RegExp(String.raw`^Auxsol\s+`+String(kw).replace('.', '[,.]')+String.raw`\s*kW\s*\(`+code+String.raw`\)`,'i')
 })),
 {
  model:'ASW4000-S-G2',manufacturer:'Solplanet',acW:4000,maxDcW:6000,maxDcV:600,
  documentUrl:'https://solplanet.net/wp-content/uploads/2020/11/Global-Brochure-EU-20260209_Web.pdf',
  mpptMinV:60,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[24,24],maxStringImp:16,
  alias:/^Solplanet\s+(?:ASW\s*4\s*kW\s*\(S-G2\)|4\s*kW\s*\(ASW\s*4K\s+S-G2\))/i,
  document:'Solplanet ASW 3–6K-S-G2 · brochura oficial Global 2026, tabela ASW4000-S-G2'
 },
 {
  model:'S1X-7.3K1P-Y',manufacturer:'Leapton',acW:7300,maxDcW:14600,maxDcV:600,
  mpptMinV:40,mpptMaxV:560,minInputV:50,stringsByMppt:[1,1],
  mpptMaxImp:[null,null],mpptMaxIsc:[null,null],maxStringImp:null,
  alias:/^Leapton\s+7[,.]3\s*kW\s*\(S1X-K1P-Y\)/i,
  currentScopeNote:'A ficha informa 20 A de operação e 30 A de curto-circuito. Falta indicar se os valores são por MPPT ou totais.',
  document:'Leapton S1X-7.3K1P-Y · datasheet da biblioteca Fotus, p. 2, coluna 7,3 kW'
 },
 {
  model:'ASN-15TL-G2',manufacturer:'Auxsol',acW:15000,maxDcW:22500,maxDcV:1100,
  mpptMinV:140,mpptMaxV:1000,startupV:140,stringsByMppt:[2,1],mpptMaxImp:[26,20],mpptMaxIsc:[32,25],maxStringImp:20,
  alias:/^Auxsol\s+15\s*kW\s*\(TL-G2\)/i,
  document:'Auxsol ASN-15TL-G2 · ficha EN 2025_05, 220/380 V, revisão 26/20 A. Conferir a revisão na etiqueta.'
 },
 {
  model:'ASN-20TL',manufacturer:'Auxsol',acW:20000,maxDcW:26000,maxDcV:1100,
  mpptMinV:200,mpptMaxV:1000,startupV:200,maxStringsPerMppt:2,mpptMaxImp:[32,32],mpptMaxIsc:[40,40],maxStringImp:16,
  alias:/^Auxsol\s+20\s*kW\s*\(TL\)/i,
  document:'Auxsol ASN-20TL 220/380 V · datasheet BR rev. 25/11/2024, coluna ASN-20TL'
 },
 {
  model:'ASW17K-LT-G2 PRO',manufacturer:'Solplanet',acW:17000,maxDcW:25500,maxDcV:1100,
  mpptMinV:180,mpptMaxV:1000,startupV:125,maxStringsPerMppt:2,mpptMaxImp:[32,32],mpptMaxIsc:[48,48],maxStringImp:20,
  alias:/^Solplanet\s+(?:ASW\s*)?17\s*kW\s*\(LT(?:-?G2)\s+PRO\)/i,
  document:'Solplanet ASW17K-LT-G2 Pro AFCI · ficha BR da Sou Energy, p. 2. Mínimo de operação de 180 V usado no estudo.'
 },
 {
  model:'ASW7300-S',manufacturer:'Solplanet',acW:7300,maxDcW:12000,maxDcV:600,
  mpptMinV:80,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16,16],mpptMaxIsc:[22.5,22.5,22.5],maxStringImp:16,
  alias:/^Solplanet\s+ASW\s*7[,.]3\s*kW\s*\(S\)/i,
  document:'Solplanet ASW7300-S · ficha BR do fabricante, p. 2, revisão 12.000 Wp'
 },
 {
  model:'R5-6K-S2-15',manufacturer:'SAJ',acW:6000,maxDcW:10200,maxDcV:600,
  mpptMinV:90,mpptMaxV:550,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[15,15],mpptMaxIsc:[18,18],maxStringImp:15,
  catalogSku:'SOO-665286',alias:/^SAJ\s+6\s*kW\s*\(6K-R5\)/i,
  document:'SAJ R5-6K-S2-15 · tabela técnica do arquivo SOO-665286, p. 3, coluna 6 kW'
 },
 {
  model:'R5-7.3K-S2-15',manufacturer:'SAJ',acW:7300,maxDcW:15000,maxDcV:600,
  mpptMinV:90,mpptMaxV:550,startupV:100,stringsByMppt:[2,1],mpptMaxImp:[30,15],mpptMaxIsc:[36,18],maxStringImp:null,
  catalogSku:'SOO-657996',alias:/^SAJ\s+AFCI\s+7[,.]3\s*kW\s*\(7\.3KW-R5\)/i,
  document:'SAJ R5-7.3K-S2-15 · datasheet SOO-657996, p. 1, coluna 7,3 kW'
 },
 {
  model:'SUN-7.3K-G05P1-EU-CM2',manufacturer:'Deye',acW:7300,mppts:2,datasheetPending:true,
  catalogSku:'SOO-665373',alias:/^Deye\s+7[,.]3\s*kW,\s*on-grid\s+monof[aá]sico\s+220\s*V,\s*2\s*MPPT/i
 },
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
  alias:/^Deye\s+3\s*kW\s*\(G05P1-EU-CM1\)/i,
  document:'Deye SUN-(1–4)K-G05P1-EU-CM1 · datasheet BR de 13/11/2026, p. 2, coluna SUN-3K'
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
  alias:/^GoodWe\s+(?:3[,.]3\s*kW\s*\((?:GW3300\s+)?XS-30\)|(?:3[,.]3\s*kW\s+)?GW3300\s+XS-30\b)/i,document:'GoodWe XS G3 · datasheet oficial, p. 2, coluna GW3300-XS-30'
 },
 {
  model:'GW5K-DNS-G40',manufacturer:'GoodWe',acW:5000,maxDcW:10000,maxDcV:600,
  mpptMinV:40,mpptMaxV:560,startupV:50,maxStringsPerMppt:1,mpptMaxImp:[20,20],mpptMaxIsc:[26,26],maxStringImp:20,
  alias:/^GoodWe\s+(?:5\s*kW|GW\s*5\s*kW)\s*\(DNS-G40\)/i,document:'GoodWe DNS G4 · datasheet PT, p. 2, coluna GW5K-DNS-G40'
 },
 {
  model:'SUN-5K-G05P1-EU-CM2',manufacturer:'Deye',acW:5000,maxDcW:7500,maxDcV:500,
  mpptMinV:70,mpptMaxV:450,startupV:80,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[27,27],maxStringImp:18,
  alias:/^Deye\s+5\s*kW\s*\(G05P1-EU-CM2\)/i,
  document:'Deye SUN-(3.6–8)K-G05P1-EU-CM2 · datasheet BR de 29/10/2025, p. 2, coluna SUN-5K'
 },
 {
  model:'ASW9100-S',manufacturer:'Solplanet',acW:9100,maxDcW:15000,maxDcV:600,
  mpptMinV:80,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,
  mpptMaxImp:[20,16,20],mpptMaxIsc:[28,22.5,28],maxStringImp:16,
  alias:/^Solplanet\s+ASW\s*9[,.]1\s*kW\s*\(S\)/i,
  document:'Solplanet BR ASW7.3–10K-S datasheet · coluna ASW9100-S, p. 2'
 },
 {
  model:'ASW3000-S-G2',manufacturer:'Solplanet',acW:3000,maxDcW:4500,maxDcV:600,
  mpptMinV:60,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[24,24],maxStringImp:16,
  alias:/^Solplanet\s+(?:ASW\s*3\s*kW\s*\(S-G2\)|3\s*kW\s*\(ASW\s*3K\s+S-G2\))/i,
  document:'Solplanet UM0023_ASW3000-6000-S-G2_EN_V03_0425 · p. 42, coluna ASW3000-S-G2'
 },
 {
  model:'ASW5000-S-G2',manufacturer:'Solplanet',acW:5000,maxDcW:7500,maxDcV:600,
  mpptMinV:60,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[24,24],maxStringImp:16,
  alias:/^Solplanet\s+(?:ASW\s*5\s*kW\s*\(S-G2\)|5\s*kW\s*\(ASW\s*5K\s+S-G2\))/i,
  document:'Solplanet ASW 3–6K-S-G2 · manual UM0023 EN V03 0425, p. 43, coluna ASW5000-S-G2'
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
  alias:/^Deye\s+6\s*kW\s*\(G05P1-EU-CM2\)/i,
  document:'Deye SUN-(3.6–8)K-G05P1-EU-CM2 · datasheet BR de 29/10/2025, p. 2, coluna SUN-6K'
 },
 {
  model:'SUN-7.5K-G05P1-EU-CM2',manufacturer:'Deye',acW:7500,maxDcW:11300,maxDcV:550,
  mpptMinV:70,mpptMaxV:500,startupV:80,maxStringsPerMppt:1,mpptMaxImp:[18,18],mpptMaxIsc:[27,27],maxStringImp:18,
  alias:/^Deye\s+7[,.]5\s*kW\s*\(G05P1-EU-CM2\)/i,
  document:'Deye SUN-(3.6–8)K-G05P1-EU-CM2 · datasheet BR de 29/10/2025, p. 2, coluna SUN-7.5K'
 },
 {
  model:'GW6K-DNS-G40',manufacturer:'GoodWe',acW:6000,maxDcW:12000,maxDcV:600,
  mpptMinV:40,mpptMaxV:560,startupV:50,maxStringsPerMppt:1,mpptMaxImp:[20,20],mpptMaxIsc:[26,26],maxStringImp:20,
  alias:/^GoodWe\s+(?:6\s*kW|GW\s*6\s*kW)\s*\(DNS-G40\)/i,
  document:'GoodWe DNS G4 · datasheet PT, p. 2, coluna GW6K-DNS-G40'
 },
 {
  model:'ASW6000-S-G2',manufacturer:'Solplanet',acW:6000,maxDcW:9000,maxDcV:600,
  mpptMinV:60,mpptMaxV:560,startupV:100,maxStringsPerMppt:1,mpptMaxImp:[16,16],mpptMaxIsc:[24,24],maxStringImp:16,
  alias:/^Solplanet\s+(?:ASW\s*6\s*kW\s*\(S-G2\)|6\s*kW\s*\(ASW\s*6K\s+S-G2\))/i,
  document:'Solplanet ASW 3–6K-S-G2 · manual UM0023 EN V03 0425, p. 43, coluna ASW6000-S-G2'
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

export function findInverterProfile(description, manufacturer, powerKw, component = '') {
 const text = description.trim().toUpperCase();
 const make = manufacturer.toUpperCase();
 const label=description.replace(/^(?:INVERSOR|MICRO\s*INVERSOR)\s+/i,'').replace(/\s*\|\s*/g,' ').trim();
 // A model followed by another suffix represents a different hardware variant.
 const tokens = text.match(/[A-Z0-9]+(?:[.-][A-Z0-9]+)+/g) || [];
 if (make === 'SOLIS' && (/\b21\s*A\b/.test(text) || (powerKw===3 && /\b16\s*A\b/.test(text)))) return null;
 return inverters.find(({model, manufacturer: name, alias, acW, catalogSku, expectedMppts}) =>
  name.toUpperCase() === make && (!expectedMppts || !/\b(\d+)\s*MPPT\b/i.test(text) || Number(text.match(/\b(\d+)\s*MPPT\b/i)[1])===expectedMppts) && (!powerKw || Math.abs(powerKw * 1000 - acW) < 0.01)
  && (tokens.includes(model) || (model.includes(' ') && text.endsWith(' '+model))
   || (alias?.test(label) && (!catalogSku || component.toUpperCase().includes('['+catalogSku+']'))))) || null;
}

const microinverters = [
 {
  manufacturer:'Deye', model:'SUN-M225G4-EU-Q0-I', acW:2250, inputs:4, mppts:4,
  maxDcV:60, mpptMinV:25, mpptMaxV:55, startupV:20, maxImp:18, maxIsc:20, minWp:210, maxWp:790,
  document:'Deye SUN-M130–225G4-EU-Q0-I · datasheet BR de 29/07/2026, p. 2, coluna SUN-M225G4-EU-Q0-I'
 },
 {
  manufacturer:'Rockcore', model:'MI2S-2500Q', acW:2500, inputs:4, mppts:null,
  maxDcV:60, mpptMinV:30, mpptMaxV:48, startupV:null, maxImp:20, maxIsc:null, minWp:500, maxWp:750,
  document:'Rockcore · MI2S-2500Q · ficha PT, p. 2. A faixa de 30 a 48 V é a faixa MPPT de potência de pico.'
 },
 {
  manufacturer:'TSUNESS', model:'TSOL-MX2250', acW:2250, inputs:4, mppts:4,
  maxDcV:60, mpptMinV:16, mpptMaxV:60, startupV:22, maxImp:18, maxIsc:20, minWp:400, maxWp:650,
  document:'TSUNESS · GEN3 TSOL-MX2250, cabo tronco Wi-Fi, ficha BR de 06/2026, p. 2'
 },
 {
  manufacturer:'TSUNESS', model:'TSOL-MX3000D', acW:3000, inputs:6, mppts:3,
  maxDcV:60, mpptMinV:16, mpptMaxV:60, startupV:22, maxImp:18, maxIsc:20, minWp:300, maxWp:650,
  document:'TSUNESS · GEN3 TSOL-MX3000D, cabo tronco Wi-Fi, datasheet BR de 06/2026, p. 2'
 },
 {
  manufacturer:'Hoymiles', model:'HMS-2000-4T', acW:2000, inputs:4, mppts:4,
  maxDcV:65, mpptMinV:16, mpptMaxV:60, startupV:22, maxImp:16, maxIsc:25, minWp:400, maxWp:670,
  document:'Hoymiles · ficha BR HMS-1600/1800/2000-4T · coluna HMS-2000-4T'
 }
];

export function findMicroinverterProfile(description, manufacturer, powerKw) {
 const tokens = description.toUpperCase().match(/[A-Z0-9]+(?:[.-][A-Z0-9]+)+/g) || [];
 return microinverters.find(profile => profile.manufacturer.toUpperCase() === manufacturer.toUpperCase()
  && (!powerKw || Math.abs(powerKw * 1000 - profile.acW) < 0.01) && tokens.includes(profile.model)) || null;
}
