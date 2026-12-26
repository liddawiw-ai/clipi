// Distinct SKU IDs preserve the exact historical entitlement for every receipt.
// New nominal package quantities are enabled only by the authoritative catalog
// gate, then fetched from the actual storefront. Prices are never fabricated.
export const PLAY_NOMINAL_USD_PACKAGES=Object.freeze([1,5,10,30,60,100]);
export const PLAY_LEGACY_RATE=670;
export const PLAY_V2_RATE=1000;
export const PLAY_V2_CATALOG='1000-v2';
export function playRate(catalogVersion){return catalogVersion===PLAY_V2_CATALOG?PLAY_V2_RATE:PLAY_LEGACY_RATE}
export function playSku(n,rate){if(!PLAY_NOMINAL_USD_PACKAGES.includes(n)||![PLAY_LEGACY_RATE,PLAY_V2_RATE].includes(rate))return null;return 'clipi_diamonds_'+n*rate}
export function availablePlayPackages(rate,prices){return PLAY_NOMINAL_USD_PACKAGES.filter(n=>typeof prices?.[playSku(n,rate)]==='string'&&prices[playSku(n,rate)].trim()!=='')}
