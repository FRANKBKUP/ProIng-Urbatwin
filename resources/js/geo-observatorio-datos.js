const notaPiura = {
    nombre: 'La República · 4 dic 2026',
    url: 'https://larepublica.pe/sociedad/2026/12/04/fuertes-lluvias-inundan-calles-de-piura-y-provocan-desborde-del-rio-chipillico-vecinos-intentan-proteger-sus-viviendas-399836',
};

const parteCatacaos = {
    nombre: 'COEN–INDECI · Reporte 16768 / SINPAD 276284',
    url: 'https://portal.indeci.gob.pe/emergencias/reporte-complementario-n-o-16684-29-11-2026-coen-indeci-2230-horas-reporte-n-o-1-lluvias-intensas-en-el-distrito-de-catacaos-piura/',
};
const anexoCatacaos = 'https://portal.indeci.gob.pe/wp-content/uploads/2026/11/REPORTE-COMPLEMENTARIO-N.%C2%BA-16768-1DIC2026-LLUVIAS-INTENSAS-EN-EL-DISTRITO-DE-CATACAOS-PIURA-5.pdf#page=8';

const anexoChulucanas = 'https://portal.indeci.gob.pe/wp-content/uploads/2026/11/REPORTE-COMPLEMENTARIO-N.%C2%BA-16362-23NOV2026-LLUVIAS-INTENSAS-EN-EL-DISTRITO-DE-CHULUCANAS-PIURA-1.pdf#page=5';
const anexoTrasladoChulucanas = 'https://portal.indeci.gob.pe/wp-content/uploads/2026/12/INFORME-DE-EMERGENCIA-N.o-2661-6DIC2026-LLUVIAS-INTENSAS-EN-EL-DISTRITO-DE-CHULUCANAS-PIURA-2.pdf#page=10';
const anexoPitipo = 'https://portal.indeci.gob.pe/wp-content/uploads/2026/12/REPORTE-COMPLEMENTARIO-N.%C2%BA-16895-3DIC2026-LLUVIAS-INTENSAS-EN-EL-DISTRITO-DE-PITIPO-LAMBAYEQUE-1.pdf#page=5';

export const reportesDocumentados = [
    {
        id: 'piura-drenaje-6dic', fecha: '2026-12-06', corte: '2026-12-06T11:01:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'Ignacio Merino y El Chilcal · Piura', distritos: ['200101'],
        titulo: 'Drenaje y limpieza tras los aniegos en Piura', tipo: 'via', origen: 'Agencia Andina',
        resumen: 'El Ministerio de Defensa informó del drenaje del agua acumulada en Ignacio Merino y El Chilcal. La nota describe los trabajos de retiro de lodo previstos tras los aniegos.',
        vias: [{ nombre: 'Ignacio Merino y El Chilcal', estado: 'Drenaje reportado al corte', detalle: 'El reporte describe las acciones de evacuación de agua. Consulta localmente el estado de la vía.' }],
        fuentes: [
            { nombre: 'Agencia Andina · noticia y galería del 6 de diciembre', url: 'https://andina.pe/agencia/noticia-ff-aa-evacuaron-mayor-rapidez-aguas-acumuladas-ignacio-merino-y-chilcal-1102792.aspx' },
            { nombre: 'RPP Noticias · cobertura audiovisual en Piura', url: 'https://www.youtube.com/watch?v=wAZnUCLvdDQ' },
        ],
        medios: [{
            imagen: 'https://i.ytimg.com/vi/wAZnUCLvdDQ/hqdefault.jpg',
            alt: 'Vista previa de la cobertura audiovisual de RPP sobre aniegos en Piura',
            credito: 'Vista previa de video · RPP Noticias · 6 dic. 2026',
            url: 'https://www.youtube.com/watch?v=wAZnUCLvdDQ',
        }],
    },
    {
        id: 'tumbes-pizarro-diciembre', fecha: '2026-12-04', corte: '2026-12-05T00:05:00-05:00',
        region: 'Tumbes', provincia: 'Tumbes', lugar: 'Las Mercedes y Puerto Pizarro · Tumbes', distritos: ['240101'],
        titulo: 'Inundaciones por quebradas en Las Mercedes y Puerto Pizarro', tipo: 'oficial', origen: 'COEN–INDECI',
        resumen: 'El parte documenta afectaciones en viviendas e infraestructura de transporte en ambos centros poblados tras las lluvias del 4 de diciembre.',
        fuentes: [{ nombre: 'COEN–INDECI · Reporte 16953', url: 'https://portal.indeci.gob.pe/emergencias/reporte-complementario-n-16953-5-12-2026-coen-indeci-0005-horas-reporte-n-1-lluvias-intensas-en-el-distrito-de-tumbes-tumbes/' }],
    },
    {
        id: 'chulucanas-lluvias-2658', fecha: '2026-12-05', corte: '2026-12-06T07:30:00-05:00',
        region: 'Piura', provincia: 'Morropón', lugar: 'Chulucanas · Morropón', distritos: ['200401'],
        titulo: 'Inundación y daños viales en Chulucanas', tipo: 'via', origen: 'COEN–INDECI',
        resumen: 'COEN actualizó el informe con daños en viviendas tras las lluvias del 5 de diciembre. El documento también registra los aniegos y el aislamiento previo de Yapatera, Paccha y Sol Sol.',
        vias: [{ nombre: 'Accesos a Yapatera, Paccha y Sol Sol', estado: 'Aislamiento documentado', detalle: 'El informe registra el aislamiento durante el evento. Consulta el estado actual antes de desplazarte.' }],
        fuentes: [
            { nombre: 'COEN–INDECI · Informe de emergencia 2661', url: 'https://portal.indeci.gob.pe/emergencias/reporte-complementario-n-16362-23-11-2026-coen-indeci-2340-horas-reporte-n-1-lluvias-intensas-en-el-distrito-de-chulucanas-piura/' },
            { nombre: 'Anexo fotográfico · Traslado de personas aisladas el 4 de diciembre', url: anexoTrasladoChulucanas },
            { nombre: 'Anexo fotográfico del parte del 23 de noviembre', url: anexoChulucanas },
        ],
        medios: [
            { archivo: 'chulucanas-lluvias-23nov-2026.jpg', alt: 'Agua acumulada en una vivienda en Chulucanas', credito: 'Vivienda anegada · COEN–INDECI · 23 nov. 2026', url: anexoChulucanas },
            { archivo: 'chulucanas-limpieza-23nov-2026.jpg', alt: 'Maquinaria en una vía con lodo en Chulucanas', credito: 'Trabajos con maquinaria · COEN–INDECI · 23 nov. 2026', url: anexoChulucanas },
        ],
    },
    {
        id: 'pitipo-rio-la-leche-276372', fecha: '2026-11-26', corte: '2026-12-03T22:15:00-05:00',
        region: 'Lambayeque', provincia: 'Ferreñafe', lugar: 'Pítipo · Ferreñafe', distritos: ['140205'],
        titulo: 'Lluvias y crecida del río La Leche en Pítipo', tipo: 'via', origen: 'COEN–INDECI',
        resumen: 'Se registraron daños en viviendas, el puesto de salud de Motupillo, vías y servicios básicos. El informe indicaba tránsito restringido al corte.',
        cauce: 'Río La Leche',
        vias: [{ nombre: 'Vías del distrito de Pítipo', estado: 'Tránsito restringido al corte', detalle: 'El parte indica restricción de tránsito sin identificar cada tramo.' }],
        fuentes: [
            { nombre: 'COEN–INDECI · Reporte 16895 / SINPAD 276372', url: 'https://portal.indeci.gob.pe/emergencias/reporte-complementario-n-16895-3-12-2026-coen-indeci-2215-horas-reporte-n-o-1-lluvias-intensas-en-el-distrito-de-pitipo-lambayeque/' },
            { nombre: 'Anexo fotográfico · COEN–INDECI', url: anexoPitipo },
        ],
        medios: [
            { archivo: 'pitipo-lluvias-26nov-2026.jpg', alt: 'Interior de una vivienda afectada por las lluvias de Pítipo', credito: 'Daños en vivienda · COEN–INDECI · 26 nov. 2026', url: anexoPitipo },
        ],
    },
    {
        id: 'catacaos-lluvia-4dic', fecha: '2026-12-04', corte: '2026-12-04T22:03:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'El Pedregal, Catacaos', distritos: ['200105'],
        titulo: 'Vecinos reportan lluvias intensas en Catacaos', tipo: 'via', origen: 'RPP Rotafono',
        resumen: 'El medio recogió reportes vecinales de lluvias y tormenta eléctrica, además de una interrupción eléctrica en El Pedregal.',
        fuentes: [{ nombre: 'RPP Rotafono · cobertura del 4 de diciembre', url: 'https://rpp.pe/rotafono/emergencias/piura-calles-y-casas-inundadas-en-distintas-zonas-tras-intensas-lluvias-y-vecinos-exigen-ayuda-inmediata-fenomeno-el-nino-video-noticia-1721360' }],
    },
    {
        id: 'catacaos-dren-sechura-276284', fecha: '2026-11-27', corte: '2026-12-01T17:55:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'La Legua, San Jacinto y Simbilá · Catacaos', distritos: ['200105'],
        titulo: 'Desborde parcial del dren Sechura en Catacaos', tipo: 'desborde', origen: 'COEN–INDECI',
        resumen: 'El reporte documenta afectaciones en viviendas, transporte y un establecimiento de salud. La evaluación municipal seguía en curso al cierre del informe.',
        cauce: 'Dren Sechura',
        cifras: [[2, 'Locales educativos con daños']],
        vias: [{ nombre: 'La Legua y San Jacinto', estado: 'Limpieza de vías registrada', detalle: 'La evaluación reportó uso de maquinaria para despejar vías.' }],
        fuentes: [parteCatacaos, { nombre: 'Anexo fotográfico · COEN–INDECI', url: anexoCatacaos }],
        medios: [
            { archivo: 'catacaos-lluvias-26nov-2026.jpg', alt: 'Vivienda anegada tras las lluvias en Catacaos', credito: 'Vivienda anegada · COEN–INDECI · 26 nov. 2026', url: anexoCatacaos },
            { archivo: 'catacaos-limpieza-28nov-2026.jpg', alt: 'Trabajos de limpieza de vías en Catacaos', credito: 'Limpieza de vías · COEN–INDECI · 28 nov. 2026', url: anexoCatacaos.replace('#page=8', '#page=7') },
        ],
    },
    {
        id: 'aniegos-piura-diciembre', fecha: '2026-12-04', corte: '2026-12-04T19:39:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'Piura, Castilla y Veintiséis de Octubre', distritos: ['200101', '200104', '200115'],
        titulo: 'Calles anegadas en Piura y Castilla', tipo: 'via', origen: 'Prensa',
        resumen: 'La lluvia de la tarde afectó calles del centro de Piura, Castilla y Veintiséis de Octubre. Se reportó acumulación de agua en Alfonso Ugarte y El Chilcal.',
        vias: [{ nombre: 'Centro de Piura, Castilla y Veintiséis de Octubre', estado: 'Anegamientos reportados', detalle: 'La cobertura consultada identifica sectores. El estado de cada calle requiere confirmación local.' }],
        fuentes: [notaPiura, { nombre: 'RPP Noticias · video de Veintiséis de Octubre', url: 'https://www.youtube.com/watch?v=De55aoGocVA' }],
        medios: [{ imagen: 'https://i.ytimg.com/vi/De55aoGocVA/hqdefault.jpg', alt: 'Vista previa del video de RPP sobre aniegos en Veintiséis de Octubre', credito: 'Vista previa de video · RPP Noticias', url: 'https://www.youtube.com/watch?v=De55aoGocVA' }],
    },
    {
        id: 'rio-chipillico', fecha: '2026-12-04', corte: '2026-12-04T17:33:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'Centro poblado Chipillico, Las Lomas', distritos: ['200111'],
        titulo: 'Desborde del río Chipillico', tipo: 'desborde', origen: 'Prensa',
        resumen: 'RPP reportó que la crecida del Chipillico afectó un puente del centro poblado. La información consultada documenta afectación del puente.',
        cauce: 'Río Chipillico',
        vias: [{ nombre: 'Puente del centro poblado Chipillico', estado: 'Puente afectado', detalle: 'Pase vehicular por confirmar con la autoridad local.' }],
        fuentes: [{ nombre: 'RPP Noticias · reporte y video en Las Lomas', url: 'https://rpp.pe/peru/actualidad/rio-chipillico-en-piura-se-desborda-y-lluvias-intensas-avanzan-en-la-costa-norte-noticia-1721334' }, notaPiura],
    },
    {
        id: 'vichayito-276852', fecha: '2026-12-03', corte: '2026-12-04T00:55:00-05:00',
        region: 'Piura', provincia: 'Talara', lugar: 'Vichayito, distrito de Los Órganos', distritos: ['200705'],
        titulo: 'Ruta PI-500 interrumpida a la altura de La Hamaca', tipo: 'cierre', origen: 'COEN–INDECI',
        resumen: 'El agua de la quebrada dañó la plataforma vial y una tubería matriz en Vichayito. El parte preliminar registró daños en viviendas y vías.',
        vias: [
            { nombre: 'PI-500 · sector La Hamaca, acceso a Vichayito', estado: 'Sin pase vehicular al corte', detalle: 'Tramo Máncora–Las Pocitas–Vichayito–Los Órganos. COEN reportó el colapso parcial de la plataforma.' },
            { nombre: 'Acceso alterno a Vichayito', estado: 'Sin pase vehicular al corte', detalle: 'La quebrada descargaba agua hacia el mar sobre la vía.' },
        ],
        fuentes: [{ nombre: 'COEN–INDECI · parte preliminar 1214 / SINPAD 276852', url: 'https://portal.indeci.gob.pe/wp-content/uploads/2026/12/REPORTE-PRELIMINAR-N.%C2%BA-1214-3DIC2026-LLUVIAS-INTENSAS-EN-EL-DISTRITO-DE-LOS-%C3%93RGANOS-PIURA.pdf#page=2' }],
    },
    {
        id: 'polvora-276427', fecha: '2026-11-30', corte: '2026-12-04T12:34:00-05:00',
        region: 'San Martín', provincia: 'Tocache', lugar: 'Pólvora, provincia de Tocache', distritos: ['221003'],
        titulo: 'Desborde del río Pacota en Pólvora', tipo: 'desborde', origen: 'COEN–INDECI',
        resumen: 'El desborde del río Pacota dañó viviendas del centro poblado de Pólvora, en la provincia de Tocache.',
        cauce: 'Río Pacota',
        cifras: [[200, 'Personas afectadas'], [30, 'Viviendas afectadas']],
        fuentes: [{ nombre: 'COEN–INDECI · reporte 16917 / SINPAD 276427', url: 'https://portal.indeci.gob.pe/wp-content/uploads/2026/11/REPORTE-COMPLEMENTARIO-N.%C2%BA-16917-4DIC2026-INUNDACI%C3%93N-POR-DESBORDE-DE-R%C3%8DO-EN-EL-DISTRITO-DE-P%C3%93LVORA-SAN-MART%C3%8DN-2.pdf' }],
    },
    {
        id: 'inundacion-piura-noviembre', fecha: '2026-11-26', corte: '2026-12-01T16:40:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'Distrito de Piura', distritos: ['200101'],
        titulo: 'Inundación del 26 de noviembre en Piura', tipo: 'cierre', origen: 'COEN–INDECI',
        resumen: 'La saturación del suelo y la capacidad limitada de drenaje produjeron daños en viviendas, centros educativos, locales públicos e infraestructura vial.',
        cifras: [[15, 'Centros educativos afectados']],
        vias: [
            { nombre: 'Sánchez Cerro, Loreto, Don Bosco y Cinco Esquinas', estado: 'Pase interrumpido en el parte del 1 dic', detalle: 'COEN publicó el reporte del Ministerio del Interior para esas vías.' },
            { nombre: 'Plaza de Armas y alrededores, plaza Tres Culturas', estado: 'Acumulación de agua reportada' },
        ],
        fuentes: [{ nombre: 'COEN–INDECI · reporte 16763', url: 'https://portal.indeci.gob.pe/emergencias/reporte-preliminar-n-1181-27-11-2026-coen-indeci-0609-horas-inundacion-por-saturacion-de-suelo-para-drenaje-en-el-distrito-de-piura-piura/' },
            { nombre: 'El País · seguimiento al asentamiento 4 de Octubre', url: 'https://elpais.com/america/2026-12-04/piura-la-ciudad-peruana-condenada-a-inundarse-con-cada-el-nino.html' }],
    },
    {
        id: 'tambogrande-275834', fecha: '2026-11-22', corte: '2026-11-24T06:50:00-05:00',
        region: 'Piura', provincia: 'Piura', lugar: 'Tambo Grande · A. H. Carlos Mariátegui', distritos: ['200114'],
        titulo: 'Lluvias y daños en Tambo Grande', tipo: 'desborde', origen: 'COEN–INDECI',
        resumen: 'El parte registró daños en viviendas y en una institución educativa. También documentó la activación de las quebradas San Francisco, Socarrón y Bonapira.',
        cauce: 'Quebradas San Francisco, Socarrón y Bonapira',
        cifras: [[50, 'Personas afectadas'], [10, 'Viviendas afectadas']],
        fuentes: [{ nombre: 'COEN–INDECI · reporte 16366 / SINPAD 275834', url: 'https://portal.indeci.gob.pe/wp-content/uploads/2026/11/REPORTE-COMPLEMENTARIO-N.%C2%BA-16366-24NOV2026-LLUVIAS-INTENSAS-EN-EL-DISTRITO-DE-TAMBO-GRANDE-PIURA-4.pdf#page=2' }],
    },
    {
        id: 'sapillica-quebradas', fecha: '2026-11-26', corte: '2026-12-03T23:45:00-05:00',
        region: 'Piura', provincia: 'Ayabaca', lugar: 'Sapillica, provincia de Ayabaca', distritos: ['200208'],
        titulo: 'Activación de quebradas en Sapillica', tipo: 'desborde', origen: 'COEN–INDECI',
        resumen: 'COEN registró daños en viviendas e infraestructura de transporte por la activación de las quebradas Coletas, Timbes Huabal y Huancan.',
        cauce: 'Quebradas Coletas, Timbes Huabal y Huancan',
        vias: [{ nombre: 'Sector Sapillica', estado: 'Infraestructura vial afectada' }],
        fuentes: [{ nombre: 'COEN–INDECI · reporte complementario 16904', url: 'https://portal.indeci.gob.pe/emergencias/reporte-preliminar-n-1176-26-11-2026-coen-indeci-1825-horas-lluvias-intensas-en-el-distrito-de-sapillica-piura/' }],
    },
    {
        id: 'rio-tumbes-el-prado', fecha: '2026-11-17', corte: '2026-11-18T16:30:00-05:00',
        region: 'Tumbes', provincia: 'Tumbes', lugar: 'El Prado, distrito de Pampas de Hospital', distritos: ['240104'],
        titulo: 'Desborde del río Tumbes en El Prado', tipo: 'desborde', origen: 'COEN–INDECI',
        resumen: 'El desborde provocó afectación de vías y terrenos agrícolas en El Prado.',
        cauce: 'Río Tumbes',
        vias: [{ nombre: 'Sector El Prado', estado: 'Infraestructura vial afectada' }],
        fuentes: [{ nombre: 'COEN–INDECI · reporte complementario 16100', url: 'https://portal.indeci.gob.pe/emergencias/reporte-complementario-n-16084-18-11-2026-coen-indeci-1058-horas-reporte-n-1-inundacion-por-desborde-de-rio-en-el-distrito-de-pampas-de-hospital-tumbes/' }],
    },
];

export const archivoLluvias = {
    2017: {
        titulo: 'El Niño Costero de 2017',
        periodo: 'Marzo de 2017 · costa peruana',
        resumen: 'La evidencia incluye lluvia acumulada de marzo y la extensión de la inundación observada en el Bajo Piura el 30 de marzo.',
        fuentes: [
            { nombre: 'Copernicus EMS · cartografía del Bajo Piura', url: 'https://mapping.emergency.copernicus.eu/activations/EMSR199/' },
            { nombre: 'NASA Earth Observatory · imágenes de marzo de 2017', url: 'https://science.nasa.gov/earth/earth-observatory/flood-waters-inundate-coastal-peru-89931/' },
        ],
    },
    1998: {
        titulo: 'El Niño de 1997–1998',
        periodo: 'Fin de 1997 y verano de 1998',
        resumen: 'SENAMHI documentó el aumento de las lluvias desde diciembre en Piura y concentraciones de precipitación intensa en la costa norte durante el verano.',
        fuentes: [{ nombre: 'SENAMHI · informe del ENOS 1997–1998 y mapas de estaciones', url: 'https://idesep.senamhi.gob.pe/portalidesep/files/tematica/evento-el-nino-la-nina/nino_97_98/EL_EVENTO_EL_NINO_OSCILACION_SUR_1997_1998.pdf#page=35' }],
    },
    1983: {
        titulo: 'El Niño de 1982–1983',
        periodo: 'Septiembre de 1982 a abril de 1983',
        resumen: 'El atlas de SENAMHI caracteriza las lluvias extraordinarias de la costa norte y compara su distribución en las subcuencas de Piura con el episodio de 1997–1998.',
        fuentes: [{ nombre: 'SENAMHI · caracterización climática de la cuenca del río Piura', url: 'https://www.senamhi.gob.pe/usr/cmn/pdf/PROCLIM_proclim_piura.pdf#page=58' },
            { nombre: 'SENAMHI · comparación de los episodios de 1983 y 1998', url: 'https://idesep.senamhi.gob.pe/portalidesep/files/tematica/evento-el-nino-la-nina/nino_82_83/El_Fenomeno_EL_NINO.pdf#page=21' }],
    },
};
