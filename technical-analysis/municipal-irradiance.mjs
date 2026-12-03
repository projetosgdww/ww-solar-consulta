import {findCearaMunicipality} from './ceara-municipios.mjs';

export const DEMO_HSP = Object.freeze([5, 5.2, 5.1, 4.8, 4.9, 5, 5.3, 5.9, 6.1, 6, 5.8, 5.2]);
export const DEMO_SOURCE = 'Série sintética de homologação. Dados ilustrativos, sem vínculo com a irradiação do município.';

// NASA POWER Climatology, ALLSKY_SFC_SW_DWN, kWh/m²/dia, 2001–2025.
// Coordinates of each municipal seat from IBGE municipal/urban maps (rounded to 0.01°).
const sameGrid=[5.4082,5.4274,5.377,5.1698,5.1588,5.005,5.2903,6.1459,6.6478,6.6144,6.2772,5.6818];
const commercialLocations=Object.freeze({
 '2302800':{name:'Canindé',lat:-4.35,lon:-39.31,monthlyHsp:sameGrid},
 '2303006':{name:'Caridade',lat:-4.23,lon:-39.20,monthlyHsp:sameGrid},
 '2310407':{name:'Paramoti',lat:-4.10,lon:-39.24,monthlyHsp:sameGrid},
 '2307635':{name:'Madalena',lat:-4.85,lon:-39.57,monthlyHsp:sameGrid},
 '2302404':{name:'Boa Viagem',lat:-5.13,lon:-39.73,monthlyHsp:[5.6083,5.6196,5.6052,5.2723,5.1605,5.0657,5.369,6.1447,6.6468,6.7265,6.4591,5.9201]},
 '2306603':{name:'Itatira',lat:-4.53,lon:-39.62,monthlyHsp:sameGrid}
});
export const COMMERCIAL_MUNICIPALITY_IDS=Object.freeze(Object.keys(commercialLocations));
const commercial=Object.fromEntries(Object.entries(commercialLocations).map(([id,{name,lat,lon,monthlyHsp}])=>[id,Object.freeze({
 source:`NASA POWER · média diária mensal de irradiação global horizontal, 2001–2025 · sede de ${name} (IBGE: ${lat}°, ${lon}°)`,
 sourceUrl:`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=${lon}&latitude=${lat}&format=JSON`,
 monthlyHsp:Object.freeze(monthlyHsp),basis:'municipal_climatology'
})]));
const demo = Object.freeze({source: DEMO_SOURCE, monthlyHsp: DEMO_HSP, basis: 'synthetic'});

export function municipalIrradiance(municipality) {
 return commercial[findCearaMunicipality(municipality)?.id]||demo;
}
