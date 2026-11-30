const carpetaBoletines = 'https://portal.indeci.gob.pe/wp-content/uploads/2026/11/';
const boletin = (numero, dia) => carpetaBoletines
    + encodeURI('BOLETÍN-INFORMATIVO-MONITOREO-DE-PELIGROS-Y-PERSPECTIVAS-N°' + numero + '-del-' + dia + '-11-2026.pdf');

const estaciones = {
    miraflores: { nombre: 'Miraflores', zona: 'Castilla, Piura', lon: -80.627, lat: -5.169 },
    mallares: { nombre: 'Mallares', zona: 'Marcavelica, Sullana', lon: -80.746, lat: -4.864 },
    sanmiguel: { nombre: 'San Miguel', zona: 'Catacaos, Piura', lon: -80.684, lat: -5.246 },
    chulucanas: { nombre: 'Chulucanas', zona: 'Chulucanas, Morropón', lon: -80.169, lat: -5.102 },
    lancones: { nombre: 'Lancones', zona: 'Lancones, Sullana', lon: -80.491, lat: -4.576 },
    morropon: { nombre: 'Morropón', zona: 'Morropón', lon: -79.984, lat: -5.184 },
    partidor: { nombre: 'Partidor', zona: 'Las Lomas, Piura', lon: -80.254, lat: -4.644 },
    esperanza: { nombre: 'La Esperanza', zona: 'Colán, Paita', lon: -81.068, lat: -4.932 },
    santodomingo: { nombre: 'Santo Domingo', zona: 'Santo Domingo, Morropón', lon: -79.884, lat: -5.034 },
};

function ventana(desde, hasta, fuente, mm) {
    return {
        fecha: '2026-11-' + hasta + 'T07:00:00-05:00',
        etiqueta: desde + '–' + hasta + ' nov. · 07:00 a 07:00',
        fuente,
        muestras: Object.entries(mm).map(([codigo, valor]) => ({ codigo, ...estaciones[codigo], mm: valor })),
    };
}

export const episodioPiura = {
    region: 'PE-PIU',
    limites: [[-81.14, -5.36], [-79.81, -4.49]],
    pasos: [
        ventana(26, 27, boletin(331, 27), { miraflores: 143, mallares: 109, sanmiguel: 93.3, chulucanas: 18.4, lancones: 56, partidor: 29, esperanza: 20.6, santodomingo: 40.1 }),
        ventana(27, 28, boletin(332, 28), { mallares: 11.5, sanmiguel: 62.3, chulucanas: 46.3, lancones: 26.9, partidor: 40.6, esperanza: 9 }),
        ventana(28, 29, boletin(333, 29), { morropon: 10.6 }),
    ],
    incidente: 'https://portal.indeci.gob.pe/emergencias/reporte-preliminar-n-1181-27-11-2026-coen-indeci-0609-horas-inundacion-por-saturacion-de-suelo-para-drenaje-en-el-distrito-de-piura-piura/',
    catalogo: 'https://www.senamhi.gob.pe/?dp=piura&p=estaciones',
    avisoDesde: '2026-11-29T13:00:00-05:00',
    avisoHasta: '2026-11-30T13:00:00-05:00',
    aviso: carpetaBoletines + encodeURI('BOLETÍN-INFORMATIVO-DE-AVISO-DE-CORTO-PLAZO-ANTE-LLUVIAS-INTENSAS-N°332-2026-DEL-29-11-2026.pdf'),
};
