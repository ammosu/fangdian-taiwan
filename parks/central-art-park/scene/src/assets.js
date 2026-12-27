// The website serves ordinary local assets. The portable HTML supplies
// the same bytes as data URLs so it needs neither a server nor a network.
export const assetUrl = key => globalThis.centralParkAssets?.[key] ?? 'assets/' + key;
