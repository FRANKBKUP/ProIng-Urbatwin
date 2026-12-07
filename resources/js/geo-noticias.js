function elemento(etiqueta, texto, clase) {
    const nodo = document.createElement(etiqueta);
    if (texto) nodo.textContent = texto;
    if (clase) nodo.className = clase;
    return nodo;
}

const formatFecha = new Intl.DateTimeFormat('es-PE', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'America/Lima',
});

export function mostrarDia(iso) {
    return formatFecha.format(new Date(iso + 'T12:00:00-05:00'));
}

export function enlaceNoticia(texto, url) {
    const enlace = elemento('a', texto);
    enlace.href = url;
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    return enlace;
}

export function galeriaReporte(reporte, directorio) {
    const galeria = elemento('div', null, 'geo-reportaje-galeria');
    for (const medio of reporte.medios ?? []) {
        const figura = elemento('figure');
        const foto = elemento('img');
        foto.alt = medio.alt;
        foto.loading = 'lazy';
        foto.decoding = 'async';
        if (!medio.archivo) foto.referrerPolicy = 'no-referrer';
        const acceso = enlaceNoticia('', medio.url);
        foto.addEventListener('error', () => {
            acceso.replaceChildren(elemento('span', 'Abrir material en su fuente', 'geo-reportaje-foto-alternativa'));
        }, { once: true });
        foto.src = medio.archivo ? directorio + '/' + medio.archivo : medio.imagen;
        acceso.append(foto);
        figura.append(acceso, elemento('figcaption', medio.credito));
        galeria.append(figura);
    }
    return galeria;
}

const capaColorNatural = 'MODIS_Aqua_CorrectedReflectance_TrueColor';
const marcoCaptura = { ancho: 640, alto: 400 };

function extensionCaptura(cobertura) {
    const esquinas = cobertura.flatMap(item => item.limites ?? []);
    if (!esquinas.length) return null;
    const longitudes = esquinas.map(([longitud]) => longitud);
    const latitudes = esquinas.map(([, latitud]) => latitud);
    const oeste = Math.min(...longitudes);
    const sur = Math.min(...latitudes);
    const este = Math.max(...longitudes);
    const norte = Math.max(...latitudes);
    if (![oeste, sur, este, norte].every(Number.isFinite)) return null;
    const longitud = (este + oeste) / 2;
    const latitud = (norte + sur) / 2;
    const aspecto = marcoCaptura.ancho / marcoCaptura.alto;
    const ancho = Math.max(.6, 1.2 * (este - oeste), aspecto * 1.2 * (norte - sur));
    const alto = ancho / aspecto;
    return [longitud - ancho / 2, latitud - alto / 2, longitud + ancho / 2, latitud + alto / 2]
        .map(valor => valor.toFixed(5));
}

export function capturaReporte(reporte, resolverCobertura) {
    const bloque = elemento('details', null, 'geo-captura-reporte');
    const fecha = mostrarDia(reporte.fecha);
    const estado = elemento('p', null, 'geo-captura-estado');
    estado.setAttribute('role', 'status');
    bloque.append(elemento('summary', 'Captura satelital · ' + fecha), estado);
    let solicitada = false;
    bloque.addEventListener('toggle', async () => {
        if (!bloque.open || solicitada) return;
        solicitada = true;
        estado.textContent = 'Ubicando la zona de la captura…';
        let limites;
        try {
            limites = extensionCaptura(await resolverCobertura());
        } catch {
            limites = null;
        }
        if (!bloque.isConnected) return;
        if (!limites) {
            estado.textContent = 'La captura requiere una ubicación territorial disponible.';
            solicitada = false;
            return;
        }

        const [oeste, sur, este, norte] = limites;
        const visorNasa = new URL('https://worldview.earthdata.nasa.gov/');
        visorNasa.search = new URLSearchParams({ v: limites.join(','), t: reporte.fecha, l: capaColorNatural });
        const fuente = enlaceNoticia('Explorar la fecha en NASA Worldview', visorNasa);
        fuente.className = 'geo-reportaje-fuente';
        const parametros = new URLSearchParams({
            SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap',
            LAYERS: capaColorNatural + ',Reference_Features,Reference_Labels',
            STYLES: '', CRS: 'EPSG:4326', BBOX: [sur, oeste, norte, este].join(','),
            WIDTH: String(marcoCaptura.ancho), HEIGHT: String(marcoCaptura.alto),
            FORMAT: 'image/jpeg', TIME: reporte.fecha,
        });
        const figura = elemento('figure');
        figura.hidden = true;
        const imagen = elemento('img');
        imagen.alt = 'Vista satelital del entorno de ' + reporte.lugar + ' del ' + fecha;
        imagen.width = marcoCaptura.ancho;
        imagen.height = marcoCaptura.alto;
        imagen.decoding = 'async';
        imagen.referrerPolicy = 'no-referrer';
        imagen.addEventListener('load', () => {
            estado.textContent = '';
            figura.hidden = false;
        }, { once: true });
        imagen.addEventListener('error', () => {
            estado.textContent = 'La miniatura no está disponible. Puedes explorar la imagen en la fuente.';
        }, { once: true });
        figura.append(imagen, elemento('figcaption', 'NASA Earthdata · MODIS/Aqua, color natural. Las nubes pueden ocultar la superficie.'));
        estado.textContent = 'Cargando imagen de NASA Earthdata…';
        bloque.append(figura, fuente);
        imagen.src = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?' + parametros;
    });
    return bloque;
}

export function tarjetaNoticia(reporte, directorio) {
    const articulo = elemento('article', null, 'geo-reportaje');
    const corte = reporte.corte.slice(0, 10);
    const fecha = elemento('time', mostrarDia(corte));
    fecha.dateTime = corte;
    const meta = elemento('p', null, 'geo-reportaje-meta');
    meta.append(elemento('span', reporte.origen), fecha);
    const contenido = elemento('div', null, 'geo-reportaje-contenido');
    contenido.append(meta, elemento('h5', reporte.titulo), elemento('p', reporte.lugar, 'geo-reportaje-ubicacion'));
    if (!reporte.soloParte && reporte.fecha !== corte) {
        contenido.append(elemento('p', 'Hecho del ' + mostrarDia(reporte.fecha), 'geo-reportaje-fecha'));
    }
    if (reporte.resumen) contenido.append(elemento('p', reporte.resumen));
    const fuente = enlaceNoticia(reporte.origen === 'COEN–INDECI' ? 'Leer informe oficial' : 'Leer nota completa', reporte.fuentes[0].url);
    fuente.className = 'geo-reportaje-fuente';
    contenido.append(fuente);
    if (reporte.medios?.length) articulo.append(galeriaReporte(reporte, directorio));
    articulo.append(contenido);
    return articulo;
}
