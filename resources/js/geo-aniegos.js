const ambito = [[-80.73011398, -5.12496913], [-80.54506302, -5.12496913], [-80.54506302, -5.27814428], [-80.73011398, -5.27814428]];
const centro = [-80.628, -5.184];
const plan = 'https://sigrid.cenepred.gob.pe/sigridv3/storage/biblioteca/17408_plan-de-prevencion-y-reduccion-del-riesgo-de-desastres-frente-a-peligros-de-origen-natural-2023-2030.pdf#page=132';
const sectores = [
    ['Cáceres con Irazola · Mallplaza', -80.623619, -5.182835],
    ['Miraflores · Clínica San Camilo', -80.623789, -5.184870],
    ['Miraflores · sector ex Tonic', -80.620843, -5.193110],
    ['Mercado de Castilla', -80.622075, -5.199714],
    ['El Golf · Piura', -80.627386, -5.172447],
    ['Los Rosales · Piura', -80.630775, -5.168323],
    ['El Indio · Castilla', -80.616391, -5.228542],
];
const capaRelieve = 'piura-depresiones';
const capaPuntos = 'piura-puntos-criticos';

export function iniciarAniegos(visor, abrirPanel, mostrarReportes, elegirPunto) {
    const el = id => visor.querySelector('#geo-' + id);
    const panel = el('aniegos-panel');
    const abrir = el('aniegos-abrir');
    const selector = el('aniegos-sector');
    const estado = el('aniegos-estado');
    const relieve = el('aniegos-relieve');
    const puntos = el('aniegos-puntos');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    const region = el('region');
    let mapa;
    for (const [indice, [nombre]] of sectores.entries()) selector.add(new Option(nombre, String(indice)));

    function conectar(instancia) {
        mapa = instancia;
        abrir.disabled = false;
        mapa.on('error', ({ sourceId }) => {
            if (sourceId === capaRelieve && !panel.hidden) estado.textContent = 'El modelo de relieve no se pudo cargar. Los puntos del plan siguen disponibles.';
        });
    }

    function asegurarCapas() {
        if (mapa.getLayer(capaRelieve)) return;
        mapa.addSource(capaRelieve, {
            type: 'image', url: visor.dataset.depresiones, coordinates: ambito,
        });
        mapa.addLayer({ id: capaRelieve, type: 'raster', source: capaRelieve,
            paint: { 'raster-opacity': .88, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, 'urbano-nombres');
        mapa.addSource(capaPuntos, { type: 'geojson', data: {
            type: 'FeatureCollection',
            features: sectores.map(([nombre, lon, lat], indice) => ({
                type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { indice, nombre },
            })),
        } });
        mapa.addLayer({ id: capaPuntos, type: 'circle', source: capaPuntos, minzoom: 10,
            paint: { 'circle-radius': 5, 'circle-color': '#9b4d15', 'circle-stroke-color': '#fff6e3', 'circle-stroke-width': 2 } });
        mapa.addLayer({ id: capaPuntos + '-nombres', type: 'symbol', source: capaPuntos, minzoom: 13.4,
            layout: { 'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.12], 'text-anchor': 'top' },
            paint: { 'text-color': '#66330c', 'text-halo-color': '#fff7ea', 'text-halo-width': 1.4 } });
    }

    function visibilidad() {
        const visible = (id, mostrar) => {
            if (mapa?.getLayer(id)) mapa.setLayoutProperty(id, 'visibility', mostrar ? 'visible' : 'none');
        };
        visible(capaRelieve, !panel.hidden && relieve.checked);
        visible(capaPuntos, !panel.hidden && puntos.checked);
        visible(capaPuntos + '-nombres', !panel.hidden && puntos.checked);
        el('aniegos-leyenda').hidden = !relieve.checked;
    }

    function enfocar() {
        const punto = selector.value === '' ? null : sectores[Number(selector.value)];
        const destino = punto ? punto.slice(1) : centro;
        mapa.easeTo({ center: destino, zoom: punto ? 15 : 12.2, pitch: 0, bearing: 0, duration: reducir.matches ? 0 : 480 });
        estado.textContent = punto ? 'Punto de referencia del plan municipal · ' + punto[0] : '';
        if (punto) elegirPunto(punto[1], punto[2]);
    }

    function detener(devolverFoco = false) {
        if (panel.hidden) return;
        panel.hidden = true;
        visor.classList.remove('geo-aniegos-activo');
        abrir.setAttribute('aria-expanded', 'false');
        visibilidad();
        if (devolverFoco) abrir.focus();
    }

    function iniciar() {
        if (!mapa) return;
        if (!panel.hidden && !panel.closest('[inert]')) { detener(true); return; }
        abrirPanel();
        if (region.value !== 'PE-PIU') {
            region.value = 'PE-PIU';
            region.dispatchEvent(new CustomEvent('change', { detail: { encuadrar: false } }));
        }
        panel.hidden = false;
        visor.classList.add('geo-aniegos-activo');
        abrir.setAttribute('aria-expanded', 'true');
        asegurarCapas();
        visibilidad();
        enfocar();
        el('aniegos-titulo').focus({ preventScroll: true });
    }

    function inspeccionar(punto) {
        if (panel.hidden || !puntos.checked || !mapa.getLayer(capaPuntos)) return null;
        const sitio = mapa.queryRenderedFeatures(punto, { layers: [capaPuntos] })[0]?.properties;
        if (!sitio) return null;
        return { titulo: sitio.nombre, detalle: 'Punto crítico por acumulación pluvial',
            fuente: 'Plan de prevención 2023–2030 · Municipalidad de Piura', url: plan };
    }

    abrir.addEventListener('click', iniciar);
    el('aniegos-cerrar').addEventListener('click', () => detener(true));
    selector.addEventListener('change', enfocar);
    relieve.addEventListener('change', visibilidad);
    puntos.addEventListener('change', visibilidad);
    el('aniegos-vias').addEventListener('click', () => {
        detener();
        mostrarReportes();
    });
    region.addEventListener('change', () => { if (region.value !== 'PE-PIU') detener(); });
    return { conectar, detener, inspeccionar };
}
