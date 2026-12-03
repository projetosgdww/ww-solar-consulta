import {findCearaMunicipality} from './ceara-municipios.mjs';

export const DEMO_HSP = Object.freeze([5, 5.2, 5.1, 4.8, 4.9, 5, 5.3, 5.9, 6.1, 6, 5.8, 5.2]);
export const DEMO_SOURCE = 'Série sintética de homologação. Dados ilustrativos, sem vínculo com a irradiação do município.';

// NASA POWER Climatology, ALLSKY_SFC_SW_DWN, kWh/m²/dia. Sede municipal no mapa IBGE 2022.
const caninde = Object.freeze({
 source: 'NASA POWER · média diária mensal de irradiação global horizontal, 2001–2025 · sede de Canindé (IBGE: −4,35°, −39,31°)',
 sourceUrl: 'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=-39.31&latitude=-4.35&format=JSON',
 monthlyHsp: Object.freeze([5.4082, 5.4274, 5.377, 5.1698, 5.1588, 5.005, 5.2903, 6.1459, 6.6478, 6.6144, 6.2772, 5.6818]),
 basis: 'municipal_climatology'
});
const demo = Object.freeze({source: DEMO_SOURCE, monthlyHsp: DEMO_HSP, basis: 'synthetic'});

export function municipalIrradiance(municipality) {
 return findCearaMunicipality(municipality)?.id === '2302800' ? caninde : demo;
}
