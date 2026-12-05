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
        foto.addEventListener('error', () => { figura.hidden = true; }, { once: true });
        foto.src = medio.archivo ? directorio + '/' + medio.archivo : medio.imagen;
        const acceso = enlaceNoticia('', medio.url);
        acceso.append(foto);
        figura.append(acceso, elemento('figcaption', medio.credito));
        galeria.append(figura);
    }
    return galeria;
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
