const nombre = ['coalesce', ['get', 'name:es'], ['get', 'name'], ''];
const vialPrincipal = ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false];
const vialLocal = ['match', ['get', 'class'], ['tertiary', 'minor', 'service', 'residential'], true, false];

export const fuenteCartografia = { type: 'vector', url: 'https://tiles.openfreemap.org/planet' };

export const capasCartografia = [
    { id: 'urbano', type: 'fill', 'source-layer': 'water', paint: { 'fill-color': '#b4d5e2' } },
    { id: 'urbano-vegetacion', type: 'fill', 'source-layer': 'landcover', minzoom: 6,
        filter: ['match', ['get', 'class'], ['wood', 'grass', 'wetland'], true, false],
        paint: { 'fill-color': '#dbe7d8', 'fill-opacity': .8 } },
    { id: 'urbano-localidad', type: 'fill', 'source-layer': 'landuse', minzoom: 9,
        filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial'], true, false],
        paint: { 'fill-color': '#eee9e1', 'fill-opacity': .65 } },
    { id: 'urbano-edificios', type: 'fill', 'source-layer': 'building', minzoom: 14,
        paint: { 'fill-color': '#d9d6cf', 'fill-outline-color': '#c8c5bd' } },
    { id: 'urbano-fronteras', type: 'line', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': '#748c99', 'line-opacity': .7, 'line-width': 1, 'line-dasharray': [3, 2] } },
    { id: 'urbano-vias-locales', type: 'line', 'source-layer': 'transportation', minzoom: 12,
        filter: ['all', ['==', ['geometry-type'], 'LineString'], vialLocal],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, .75, 16, 4, 19, 11] } },
    { id: 'urbano-vias-borde', type: 'line', 'source-layer': 'transportation', minzoom: 8,
        filter: ['all', ['==', ['geometry-type'], 'LineString'], vialPrincipal],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#c6bfae', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 12, 2.4, 16, 7, 19, 14] } },
    { id: 'urbano-vias-principales', type: 'line', 'source-layer': 'transportation', minzoom: 8,
        filter: ['all', ['==', ['geometry-type'], 'LineString'], vialPrincipal],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#fff7df', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .45, 12, 1.5, 16, 5.5, 19, 12] } },
    { id: 'urbano-nombres-vias', type: 'symbol', 'source-layer': 'transportation_name', minzoom: 13,
        filter: ['all', ['==', ['geometry-type'], 'LineString'], ['has', 'name']],
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 330, 'text-field': nombre,
            'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-angle': 35 },
        paint: { 'text-color': '#59656d', 'text-halo-color': '#fff', 'text-halo-width': 1.2 } },
    { id: 'urbano-nombres', type: 'symbol', 'source-layer': 'place', minzoom: 4,
        filter: ['step', ['zoom'], ['match', ['get', 'class'], ['country', 'city'], true, false],
            7, ['match', ['get', 'class'], ['country', 'city', 'town'], true, false],
            10, ['match', ['get', 'class'], ['city', 'town', 'village'], true, false],
            13, ['match', ['get', 'class'], ['city', 'town', 'village', 'suburb', 'neighbourhood'], true, false]],
        layout: { 'text-field': nombre, 'text-padding': 7, 'text-font': ['Noto Sans Regular'],
            'symbol-sort-key': ['coalesce', ['get', 'rank'], 20],
            'text-size': ['match', ['get', 'class'], 'country', 13, 'city', 15, 'town', 13, 11] },
        paint: { 'text-color': '#254050', 'text-halo-color': '#f7f8f4', 'text-halo-width': 1.4 } },
].map(capa => ({ ...capa, source: 'cartografia' }));

export const respaldoCartografia = {
    type: 'raster',
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    tileSize: 256,
    maxzoom: 19,
    attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
};
