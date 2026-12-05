const gibs = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best';
const hora = 60 * 60_000;
const dia = 24 * hora;
const formatoDia = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dominiosConsultados = new Map();

const lluvia = {
    nombre: 'NASA GPM IMERG',
    capa: 'IMERG_Precipitation_Rate_30min',
    zoom: 6,
    limite: 48,
    intervalo: hora / 2,
    pagina: 'https://gpm.nasa.gov/data/imerg',
    leyenda: 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/GPM_Precipitation_Rate.xml',
};

const agua = {
    nombre: 'NASA VIIRS',
    capa: 'VIIRS_Combined_Flood_2-Day',
    zoom: 9,
    limite: 7,
    intervalo: dia,
    pagina: 'https://worldview.earthdata.nasa.gov/?l=VIIRS_Combined_Flood_2-Day',
    leyenda: 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_Flood.xml',
    diario: true,
};

export const capasSatelitales = { satelite: lluvia, inundacion: agua };
export const dimensionesTesela = { lado: 256, margen: 12 };

function matriz(capa) {
    return 'GoogleMapsCompatible_Level' + capa.zoom;
}

export function teselaSatelital(capa, fecha) {
    const modo = capa.diario ? 'inundacion' : 'satelite';
    return 'urbantwin-satelite://' + modo + '/' + fecha + '/{z}/{y}/{x}';
}

export function teselaOriginal(capa, fecha, z, y, x) {
    return gibs + '/' + capa.capa + '/default/' + fecha + '/' + matriz(capa) + '/' + z + '/' + y + '/' + x + '.png';
}

export function fechasSatelitales(dominio, capa, ahora = Date.now()) {
    const fechas = new Set();
    for (const tramo of dominio.split(',')) {
        if (!tramo.trim()) continue;
        const [desde, hasta = desde, frecuencia] = tramo.trim().split('/');
        const inicio = Date.parse(desde);
        const fin = Date.parse(hasta);
        const intervalo = frecuencia === 'P1D' ? dia
            : Number(frecuencia?.match(/^PT(\d+)M$/)?.[1]) * 60_000 || capa.intervalo;

        if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin < inicio) continue;
        const ultimo = inicio + Math.floor((Math.min(fin, ahora) - inicio) / intervalo) * intervalo;
        for (let i = 0; i < capa.limite && ultimo - i * intervalo >= inicio; i++) {
            fechas.add(ultimo - i * intervalo);
        }
    }
    return [...fechas].sort((a, b) => a - b).slice(-capa.limite).map(instante => {
        const fecha = new Date(instante).toISOString();
        return capa.diario
            ? { fecha: fecha.slice(0, 10), etiqueta: formatoDia.format(instante) }
            : { fecha: fecha.replace('.000Z', 'Z') };
    });
}

export async function observaciones(capa, signal) {
    signal.throwIfAborted();
    const anterior = dominiosConsultados.get(capa.capa);
    if (anterior && Date.now() - anterior.consultado < 5 * 60_000) return { pasos: anterior.pasos };
    const parametros = new URLSearchParams({
        SERVICE: 'WMTS', REQUEST: 'DescribeDomains', VERSION: '1.0.0',
        LAYER: capa.capa, TILEMATRIXSET: matriz(capa),
    });
    const espera = AbortSignal.any([signal, AbortSignal.timeout(8_000)]);
    try {
        const respuesta = await fetch(gibs + '/wmts.cgi?' + parametros, { signal: espera, credentials: 'omit' });
        if (!respuesta.ok) throw new Error('NASA');
        const xml = new DOMParser().parseFromString(await respuesta.text(), 'application/xml');
        const dominio = [...xml.getElementsByTagNameNS('*', 'Domain')].map(nodo => nodo.textContent).join(',');
        const pasos = fechasSatelitales(dominio, capa);
        if (!pasos.length) throw new Error('NASA no reportó imágenes disponibles');
        dominiosConsultados.set(capa.capa, { pasos, consultado: Date.now() });
        return { pasos };
    } catch (error) {
        signal.throwIfAborted();
        if (anterior && Date.now() - anterior.consultado < hora) return { pasos: anterior.pasos, desactualizado: true };
        throw error;
    }
}
