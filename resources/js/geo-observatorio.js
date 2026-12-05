import { LngLatBounds } from 'maplibre-gl';
import { archivoLluvias, reportesDocumentados } from './geo-observatorio-datos.js';

const fechaCorta = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' });
const fechaCorte = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima',
});
const numero = new Intl.NumberFormat('es-PE');
const vacio = { type: 'FeatureCollection', features: [] };
const fuente = 'observatorio-ambito';

const normalizar = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const dia = fecha => fechaCorta.format(new Date(fecha + 'T12:00:00-05:00'));

function nodo(tipo, texto, clase) {
    const el = document.createElement(tipo);
    if (texto) el.textContent = texto;
    if (clase) el.className = clase;
    return el;
}

function enlace(item) {
    const el = nodo('a', item.nombre);
    el.href = item.url;
    el.target = '_blank';
    el.rel = 'noopener noreferrer';
    return el;
}

function boton(texto, clase, accion) {
    const el = nodo('button', texto, clase);
    el.type = 'button';
    el.addEventListener('click', accion);
    return el;
}

export function iniciarObservatorio(visor, pedir, cerrarPanelMovil, cerrarLluvia) {
    const el = id => visor.querySelector('#geo-' + id);
    const region = el('region');
    const filtroFecha = el('reportes-fecha');
    const filtroTipo = el('reportes-tipo');
    const lista = el('reportes-lista');
    const detalle = el('reporte-detalle');
    const estado = el('coen-estado');
    const anio = el('historico-anio');
    const mas = el('reportes-mas');
    const leyenda = el('ambito-reporte');
    const distritos = new Map();
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    let recientes = [];
    let cantidad = 8;
    let modo = 'actualidad';
    let mapa, porUbicar, solicitudMapa;

    function conectar(instancia) {
        mapa = instancia;
        mapa.addSource(fuente, { type: 'geojson', data: vacio });
        mapa.addLayer({
            id: fuente + '-relleno', type: 'fill', source: fuente,
            paint: { 'fill-color': '#10868a', 'fill-opacity': .11 },
        }, 'medicion-linea');
        mapa.addLayer({
            id: fuente + '-borde', type: 'line', source: fuente,
            paint: { 'line-color': '#097175', 'line-width': 3, 'line-dasharray': [2, 1.5] },
        }, 'medicion-linea');
        if (porUbicar) ubicar(porUbicar);
    }

    function distritosDe(reporte) {
        return Promise.allSettled((reporte.distritos ?? []).map(ubigeo => {
            if (!distritos.has(ubigeo)) {
                const url = visor.dataset.distrito.replace('__codigo__', encodeURIComponent(ubigeo));
                distritos.set(ubigeo, pedir(url).catch(error => {
                    distritos.delete(ubigeo);
                    throw error;
                }));
            }
            return distritos.get(ubigeo);
        }));
    }

    async function ubicar(reporte) {
        porUbicar = reporte;
        if (!mapa) return;
        solicitudMapa = reporte;
        const resultados = await distritosDe(reporte);
        if (solicitudMapa !== reporte) return;
        const datos = resultados.flatMap(resultado => resultado.status === 'fulfilled' ? [resultado.value] : []);
        if (datos.length) {
            const limites = new LngLatBounds();
            for (const dato of datos) for (const esquina of dato.limites) limites.extend(esquina);
            mapa.getSource(fuente).setData({
                type: 'FeatureCollection', features: datos.map(dato => ({ type: 'Feature', geometry: dato.geometria, properties: {} })),
            });
            leyenda.textContent = 'Ámbito distrital de referencia · ' + datos.map(item => item.nombre).join(', ');
            leyenda.hidden = false;
            mapa.fitBounds(limites, { padding: 54, maxZoom: 13, duration: reducir.matches ? 0 : 450 });
        } else {
            const opcion = [...region.options].find(item => normalizar(item.text) === normalizar(reporte.region));
            if (opcion) {
                region.value = opcion.value;
                region.dispatchEvent(new CustomEvent('change', { detail: { ubicarReporte: true } }));
                leyenda.textContent = 'Ubicación referencial · región ' + opcion.text;
                leyenda.hidden = false;
            }
        }
        cerrarPanelMovil();
    }

    function limpiarAmbito() {
        porUbicar = solicitudMapa = null;
        mapa?.getSource(fuente)?.setData(vacio);
        leyenda.hidden = true;
    }

    function fuentes(items) {
        const lista = nodo('ul', null, 'geo-reporte-enlaces');
        for (const item of items) {
            const fila = nodo('li');
            fila.append(enlace(item));
            lista.append(fila);
        }
        return lista;
    }

    function mostrarDetalle(reporte) {
        const articulo = nodo('article', null, 'geo-reporte-ficha');
        articulo.append(nodo('p', reporte.lugar, 'geo-reporte-lugar'), nodo('h4', reporte.titulo),
            nodo('p', 'Corte del reporte · ' + fechaCorte.format(new Date(reporte.corte)), 'geo-reporte-meta'));
        if (!reporte.soloParte && reporte.fecha !== reporte.corte.slice(0, 10)) {
            articulo.append(nodo('p', 'Fecha del hecho · ' + dia(reporte.fecha), 'geo-reporte-meta'));
        }
        if (reporte.resumen) articulo.append(nodo('p', reporte.resumen));
        if (reporte.cauce) articulo.append(nodo('p', reporte.cauce, 'geo-reporte-cauce'));
        if (reporte.cifras?.length) {
            const cifras = nodo('dl', null, 'geo-reporte-cifras');
            for (const [valor, etiqueta] of reporte.cifras) {
                const grupo = nodo('div');
                grupo.append(nodo('dt', etiqueta), nodo('dd', numero.format(valor)));
                cifras.append(grupo);
            }
            articulo.append(cifras);
        }
        if (reporte.vias?.length) {
            articulo.append(nodo('h5', 'Vías reportadas'));
            for (const via of reporte.vias) {
                const fila = nodo('div', null, 'geo-reporte-via');
                fila.append(nodo('strong', via.nombre), nodo('span', via.estado, reporte.tipo === 'cierre' ? 'geo-estado-cierre' : ''));
                if (via.detalle) fila.append(nodo('p', via.detalle));
                articulo.append(fila);
            }
        }
        if (reporte.region) articulo.append(boton('Ver ámbito en el mapa', 'btn-sec', () => ubicar(reporte)));
        articulo.append(nodo('h5', 'Evidencia y cobertura'), fuentes(reporte.fuentes));
        const cerrar = boton('Volver a reportes', 'btn-sec', () => {
            detalle.hidden = true;
            lista.querySelector('button[aria-current="true"]')?.focus();
        });
        articulo.append(cerrar);
        detalle.replaceChildren(articulo);
        detalle.hidden = false;
        detalle.scrollIntoView({ block: 'nearest' });
        if (reporte.distritos?.length && !matchMedia('(max-width: 880px)').matches) ubicar(reporte);
    }

    function coincideTipo(reporte) {
        switch (filtroTipo.value) {
            case 'via': return Boolean(reporte.vias?.length);
            case 'oficial': return reporte.origen === 'COEN–INDECI' && reporte.tipo !== 'aviso';
            case '': return reporte.tipo !== 'aviso';
            default: return reporte.tipo === filtroTipo.value;
        }
    }

    function dibujar() {
        const alcance = normalizar(region.value ? region.selectedOptions[0].text : '');
        const todos = [...reportesDocumentados, ...recientes].sort((a, b) => b.fecha.localeCompare(a.fecha)
            || Number(Boolean(b.resumen)) - Number(Boolean(a.resumen)) || b.corte.localeCompare(a.corte));
        const zona = todos.filter(item => (!alcance || normalizar(item.region) === alcance) && coincideTipo(item));
        const fechas = [...new Set(zona.map(item => item.fecha))];
        const fechaElegida = filtroFecha.value;
        filtroFecha.replaceChildren(new Option('Todas las fechas', ''), ...fechas.map(fecha => new Option(dia(fecha) + ' ' + fecha.slice(0, 4), fecha)));
        if (fechas.includes(fechaElegida)) filtroFecha.value = fechaElegida;
        const resultados = zona.filter(item => !filtroFecha.value || item.fecha === filtroFecha.value);
        const primerAnio = fechas.at(-1)?.slice(0, 4);
        const ultimoAnio = fechas[0]?.slice(0, 4);
        el('reportes-periodo').textContent = fechas.length
            ? 'Del ' + dia(fechas.at(-1)) + (primerAnio === ultimoAnio ? '' : ' de ' + primerAnio)
                + ' al ' + dia(fechas[0]) + ' de ' + ultimoAnio + ' · ' + resultados.length + (resultados.length === 1 ? ' reporte' : ' reportes')
            : 'Consulta por fecha y región.';
        lista.replaceChildren(...resultados.slice(0, cantidad).map(item => {
            const fila = nodo('li');
            const accion = boton('', 'geo-reporte-item', () => {
                lista.querySelector('[aria-current="true"]')?.removeAttribute('aria-current');
                accion.setAttribute('aria-current', 'true');
                mostrarDetalle(item);
            });
            const etiqueta = item.tipo === 'cierre' ? 'Sin pase al corte' : item.tipo === 'aviso' ? 'Aviso de COEN' : item.origen;
            accion.append(nodo('time', dia(item.fecha), 'geo-reporte-fecha'),
                nodo('span', etiqueta, 'geo-reporte-origen' + (item.tipo === 'cierre' ? ' geo-estado-cierre' : '')),
                nodo('strong', item.titulo), nodo('small', item.lugar));
            fila.append(accion);
            return fila;
        }));
        mas.hidden = resultados.length <= cantidad;
        el('reportes-vacio').hidden = resultados.length > 0;
    }

    async function cargarCoen() {
        try {
            const datos = await pedir(visor.dataset.actualidad);
            const conocidos = new Set(reportesDocumentados.flatMap(item => item.fuentes.map(fuente => fuente.url)));
            recientes = datos.reportes.filter(item => !conocidos.has(item.url)).map(item => ({
                ...item, id: item.url, fecha: item.corte.slice(0, 10), lugar: item.region || 'Perú', origen: 'COEN–INDECI', soloParte: true,
                fuentes: [{ nombre: 'COEN–INDECI · consultar el parte', url: item.url }],
            }));
            estado.textContent = datos.disponible ? 'COEN consultado · ' + fechaCorte.format(new Date(datos.consultado_en))
                : 'Canal COEN temporalmente sin respuesta. Reportes guardados disponibles.';
            dibujar();
        } catch {
            estado.textContent = 'Canal COEN temporalmente sin respuesta. Consulta los reportes documentados.';
        }
    }

    function mostrarArchivo() {
        const item = archivoLluvias[anio.value];
        const archivo = el('archivo');
        archivo.replaceChildren(nodo('p', item.periodo, 'geo-reporte-meta'), nodo('h4', item.titulo), nodo('p', item.resumen));
        if (anio.value === '2017') {
            archivo.append(boton('Ver huella de inundación', 'btn', () => ver2017('huella')),
                boton('Ver lluvia de marzo', 'btn-sec', () => ver2017('lluvia')));
        }
        archivo.append(fuentes(item.fuentes));
    }

    function ver2017(capa) {
        if (!mapa) return;
        cerrarLluvia();
        limpiarAmbito();
        visor.dataset.archivoMapa = capa;
        if (capa === 'lluvia') {
            const tema = el('tema');
            const opcion = [...tema.options].find(item => item.value === 'lluvia-marzo-2017');
            if (!opcion) return;
            tema.value = opcion.value;
        }
        el('mostrar-capa').checked = capa === 'lluvia';
        el('mostrar-capa').dispatchEvent(new Event('change'));
        visor.dispatchEvent(new Event('observatorio:archivo'));
        region.value = 'PE-PIU';
        region.dispatchEvent(new Event('change'));
        if (capa === 'huella') {
            leyenda.textContent = 'Huella observada · Bajo Piura · 30 marzo 2017';
            leyenda.hidden = false;
        }
        cerrarPanelMovil();
    }

    function limpiarArchivo() {
        if (!visor.dataset.archivoMapa) return;
        if (visor.dataset.archivoMapa === 'lluvia') {
            el('mostrar-capa').checked = false;
            el('mostrar-capa').dispatchEvent(new Event('change'));
        }
        delete visor.dataset.archivoMapa;
        visor.dispatchEvent(new Event('observatorio:archivo'));
        leyenda.hidden = true;
    }

    function activar(nuevo) {
        if (modo === nuevo) return;
        modo = nuevo;
        limpiarAmbito();
        limpiarArchivo();
        cerrarLluvia();
        el('reportes').hidden = modo !== 'actualidad';
        el('historico').hidden = modo !== 'historico';
        el('panel-reporte-titulo').textContent = modo === 'historico' ? 'Histórico de lluvias' : 'Actualidad';
        for (const accion of visor.querySelectorAll('[data-observatorio]')) {
            accion.setAttribute('aria-pressed', String(accion.dataset.observatorio === modo));
        }
        if (modo === 'historico') mostrarArchivo();
    }

    for (const accion of visor.querySelectorAll('[data-observatorio]')) {
        accion.addEventListener('click', () => activar(accion.dataset.observatorio));
    }
    for (const control of [region, filtroFecha, filtroTipo]) {
        control.addEventListener('change', evento => {
            if (evento.detail?.ubicarReporte) return;
            cantidad = 8;
            detalle.hidden = true;
            limpiarAmbito();
            dibujar();
        });
    }
    mas.addEventListener('click', () => { cantidad += 8; dibujar(); });
    anio.addEventListener('change', () => { limpiarArchivo(); mostrarArchivo(); });

    dibujar();
    estado.textContent = 'Consultando novedades de COEN…';
    cargarCoen();
    setInterval(() => { if (!document.hidden && modo === 'actualidad') cargarCoen(); }, 5 * 60_000);
    return { conectar };
}
