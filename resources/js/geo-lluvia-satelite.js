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
export const dimensionesTesela = { lado: 256 };

// Correspondencias RGB de los mapas de color GIBS indicados por cada producto.
// Los intervalos IMERG se agrupan según su límite inferior y se rotulan redondeados.
export const estilosSatelitales = {
    satelite: [
        { color: '#8bbdd5', alpha: .55, etiqueta: '0,1–<0,5 mm/h', codigos: [
            0x00764e, 0x00784b, 0x007b48, 0x007e45, 0x008142, 0x00833e, 0x00863a, 0x008936,
            0x008c32, 0x008e2e, 0x009129, 0x009424, 0x00971f, 0x00991a, 0x009c14, 0x009f0f,
            0x00a209, 0x00a503, 0x03a700, 0x09aa00, 0x10ad00, 0x17b000, 0x1eb200, 0x26b500,
            0x2db800, 0x35bb00, 0x3dbd00, 0x45c000, 0xb1faee, 0xaefaef, 0xaaf9ef, 0xa7f8f0,
            0xa4f8f1, 0xa1f7f2, 0x9ef6f3, 0x9bf5f4, 0x98f4f4, 0x95f1f3, 0x92eef2, 0x8febf1,
            0x8ce7f0, 0x89e4ef, 0x86e0ee, 0x84dded, 0x81d9ec, 0x7ed5ea, 0x7cd1e9, 0x79cde8,
            0x76c9e6, 0x74c5e5, 0x71c1e4, 0x6fbde2, 0x6db8e1, 0x6ab4df, 0x68b0dd, 0x66abdc,
        ] },
        { color: '#4890b9', alpha: .73, etiqueta: '0,5–<2 mm/h', codigos: [
            0x4ec300, 0x56c600, 0x5fc800, 0x68cb00, 0x72ce00, 0x7bd100, 0x85d400, 0x8fd600,
            0x99d900, 0xa3dc00, 0xaedf00, 0xb8e100, 0xc3e400, 0xcfe700, 0xdaea00, 0xe6ec00,
            0xefed00, 0xf2e600, 0xf5e000, 0xf7d900, 0xfad200, 0xfdca00, 0xffc201, 0xffb904,
            0x63a7da, 0x61a2d8, 0x5f9ed7, 0x5d99d5, 0x5b95d3, 0x5990d1, 0x578ccf, 0x5587cd,
            0x5383cb, 0x517ec9, 0x4f7ac7, 0x4d75c5, 0x4f73c4, 0x4d70c5, 0x4c6dc6, 0x4b6ac7,
            0x4a66c9, 0x4963ca, 0x485fcb, 0x465ccc, 0x4558cd, 0x4454ce, 0x4350d0, 0x424cd1,
        ] },
        { color: '#5d62a8', alpha: .83, etiqueta: '2–<5 mm/h', codigos: [
            0xffb006, 0xffa809, 0xffa00c, 0xff980f, 0xff9011, 0xff8814, 0xff8117, 0xff7a1a,
            0xff731c, 0xff6c1f, 0xff6522, 0xff5f25, 0xff5927, 0xff532a, 0xff4d2d, 0xff4730,
            0x4048d2, 0x3f44d3, 0x3e40d4, 0x3f3dd5, 0x413cd7, 0x433bd8, 0x4539d9, 0x4838da,
            0x4a37db, 0x4d36dc, 0x5035de, 0x5334df, 0x5632e0, 0x5931e1, 0x5c30e2, 0x5f2fe4,
        ] },
        { color: '#a44470', alpha: .90, etiqueta: '5–<10 mm/h', codigos: [
            0xff4233, 0xff342c, 0xff2626, 0xff2020, 0xff1a1a, 0xff1313, 0xff0d0d, 0xff0707,
            0xff0101, 0xfa0000, 0xf30000, 0xed0000, 0x632ee5, 0x662de6, 0x6a2be7, 0x6a25e8,
            0x6a1fe8, 0x6b19e9, 0x6d14e9, 0x6f12e5, 0x7010e1, 0x720fdd, 0x740dd9, 0x750cd5,
        ] },
        { color: '#6c254f', alpha: 1, etiqueta: '≥10 mm/h', codigos: [
            0xe70000, 0xe10000, 0xda0000, 0xd40000, 0xce0000, 0xc80000, 0xc20000, 0xbb0000,
            0xb50000, 0xaf0000, 0xa90000, 0xa20000, 0x9c0000, 0x960000, 0x900000, 0x8a0000,
            0x830000, 0x7d0000, 0x770000, 0x710000, 0x6a0000, 0x640000, 0x5e0000, 0x580000,
            0x520000, 0x4b0000, 0x450000, 0x3f0000, 0x390000, 0x330000, 0x770bd1, 0x780acc,
            0x790ac7, 0x7a0ac1, 0x7a09bc, 0x7b09b7, 0x7b09b2, 0x7b09ac, 0x7a08a7, 0x7a08a2,
            0x79089d, 0x780898, 0x770792, 0x76078d, 0x740788, 0x720683, 0x70067d, 0x6e0678,
            0x6c0673, 0x69056e, 0x660569, 0x630563, 0x5e045d, 0x590456, 0x54044f, 0x4f0448,
            0x490342, 0x44033c, 0x3f0336, 0x3a0330,
        ] },
    ],
    inundacion: [
        { color: '#427f99', alpha: .28, etiqueta: 'Agua superficial', codigos: [0x32d2f5] },
        { color: '#d2912b', alpha: .88, etiqueta: 'Inundación recurrente', codigos: [0xffff00] },
        { color: '#b42367', alpha: 1, etiqueta: 'Agua de inundación', codigos: [0xfa1e24] },
        { color: '#7e8d9d', alpha: .16, etiqueta: 'Datos insuficientes', codigos: [0xafafaf] },
    ],
};

export const escalasSatelitales = Object.fromEntries(Object.entries(estilosSatelitales).map(([modo, clases]) => [
    modo, clases.map(({ color, etiqueta }) => [color, etiqueta]),
]));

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
