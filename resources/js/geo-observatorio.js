import { LngLatBounds } from 'maplibre-gl';
import { limitesGeometria } from './atlas-mapa.js';
import { archivoLluvias, reportesDocumentados } from './geo-observatorio-datos.js';
import { capturaReporte, galeriaReporte } from './geo-noticias.js';

const fechaCorta = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' });
const fechaCorte = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima',
});
const numero = new Intl.NumberFormat('es-PE');
const vacio = { type: 'FeatureCollection', features: [] };
const fuente = 'observatorio-ambito';
const fuentesPeriodisticas = new Set(['Agencia Andina', 'Prensa', 'RPP Rotafono']);

const normalizar = (texto = '') => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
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
    const conexion = el('coen-conexion');
    const estadoPrensa = el('prensa-estado');
    const actualizar = el('coen-actualizar');
    const indice = el('reportes-indice');
    const restablecer = el('reportes-restablecer');
    const piura = el('ir-piura');
    const anio = el('historico-anio');
    const mas = el('reportes-mas');
    const leyenda = el('ambito-reporte');
    const leyendaRegiones = el('regiones-reportes');
    const distritos = new Map();
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    let recientes = [];
    let noticiasRecientes = [];
    const reportesTerritoriales = new Map();
    const solicitudesTerritoriales = new Map();
    let seleccionTerritorial = {};
    let estadoTerritorial = '';
    let relojTerritorio;
    const conocidos = new Set(reportesDocumentados.flatMap(item => item.fuentes.map(fuente => fuente.url)));
    let cantidad = 8;
    let modo = 'actualidad';
    let seleccionada = null;
    let consultandoCoen = false;
    let firmaRecientes = '';
    let firmaPrensa = '';
    let ultimaConsulta = 0;
    let regionesConReportes = [];
    let filtroRegiones = '';
    let mapa, porUbicar, solicitudMapa;

    function conectar(instancia) {
        mapa = instancia;
        mapa.addLayer({
            id: 'observatorio-regiones', type: 'fill', source: 'atlas-limites', maxzoom: 8,
            filter: ['==', ['get', 'codigo'], ''],
            paint: { 'fill-color': '#168279', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .26, 7, .13, 8, 0] },
        }, 'atlas-region-borde');
        mapa.on('zoomend', actualizarRegiones);
        new MutationObserver(actualizarRegiones).observe(visor, { attributes: true, attributeFilter: ['class'] });
        actualizarRegiones();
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

    function actualizarRegiones() {
        const visibles = modo === 'actualidad' && !seleccionada && visor.classList.contains('geo-sin-capa')
            && !visor.classList.contains('geo-lluvia-abierta') ? regionesConReportes : [];
        const filtro = visibles.join(',');
        if (mapa && filtro !== filtroRegiones) {
            mapa.setFilter('observatorio-regiones', ['in', ['get', 'codigo'], ['literal', visibles]]);
            filtroRegiones = filtro;
        }
        leyendaRegiones.hidden = !visibles.length || !mapa || mapa.getZoom() >= 7.7;
    }

    function distritosDe(reporte) {
        return Promise.allSettled((reporte.distritos ?? []).map(ubigeo => {
            if (!distritos.has(ubigeo)) {
                const url = visor.dataset.distrito.replace('__codigo__', encodeURIComponent(ubigeo));
                distritos.set(ubigeo, pedir(url).then(dato => ({ ...dato, ubigeo })).catch(error => {
                    distritos.delete(ubigeo);
                    throw error;
                }));
            }
            return distritos.get(ubigeo);
        }));
    }

    async function coberturaSatelital(reporte) {
        if (reporte.distritos?.length) {
            const distritos = await distritosDe(reporte);
            const ubicados = distritos.flatMap(resultado => resultado.status === 'fulfilled' ? [resultado.value] : []);
            if (ubicados.length) return ubicados;
        }

        const nombres = (reporte.regiones ?? [reporte.region]).filter(Boolean).map(normalizar);
        if (!nombres.length) return [];
        const atlas = await mapa?.getSource('atlas-limites')?.getData();
        const datos = atlas?.features?.length ? atlas : await pedir(visor.dataset.limites);
        return datos.features.filter(item => nombres.includes(normalizar(item.properties.nombre)))
            .map(item => ({ limites: limitesGeometria(item.geometry).toArray() }));
    }

    async function ubicar(reporte) {
        porUbicar = reporte;
        cerrarPanelMovil();
        leyenda.textContent = 'Ubicando el reporte…';
        leyenda.hidden = false;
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
            if (reporte.distritos.length === 1) {
                const { nombre, ubigeo } = datos[0];
                visor.dispatchEvent(new CustomEvent('observatorio:distrito', { detail: {
                    distrito: nombre, ubigeo, region: reporte.region, provincia: reporte.provincia,
                } }));
            }
            leyenda.textContent = 'Ámbito distrital de referencia · ' + datos.map(item => item.nombre).join(', ');
            leyenda.hidden = false;
            mapa.fitBounds(limites, { padding: 54, maxZoom: 13, duration: reducir.matches ? 0 : 450 });
        } else {
            const opcion = [...region.options].find(item => normalizar(item.text) === normalizar(reporte.region));
            if (opcion) {
                mapa.getSource(fuente).setData(vacio);
                region.value = opcion.value;
                region.dispatchEvent(new CustomEvent('change', { detail: { ubicarReporte: true } }));
                leyenda.textContent = 'Ubicación referencial · región ' + opcion.text;
                leyenda.hidden = false;
            } else {
                leyenda.textContent = 'Ubicación del reporte sin delimitar';
            }
        }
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

    function cerrarDetalle() {
        seleccionada = null;
        detalle.hidden = true;
        indice.hidden = false;
        actualizarRegiones();
    }

    function mostrarDetalle(reporte) {
        seleccionada = reporte.id;
        actualizarRegiones();
        limpiarAmbito();
        const articulo = nodo('article', null, 'geo-reporte-ficha');
        const titulo = nodo('h3', reporte.titulo);
        titulo.tabIndex = -1;
        const volver = boton('← Volver a reportes', 'geo-restablecer', () => {
            cerrarDetalle();
            const previo = lista.querySelector('button[aria-current="true"]');
            previo?.removeAttribute('aria-current');
            (previo ?? el('region')).focus();
        });
        const etiquetaFecha = reporte.tipo === 'prensa' ? 'Publicado · ' : 'Corte del reporte · ';
        articulo.append(volver, nodo('p', reporte.lugar, 'geo-reporte-lugar'), titulo,
            nodo('p', etiquetaFecha + fechaCorte.format(new Date(reporte.corte)), 'geo-reporte-meta'));
        if (reporte.region) articulo.append(boton('Ver en el mapa', 'btn geo-ver-ambito', () => ubicar(reporte)));
        if (!reporte.region && reporte.regiones?.length) {
            const opciones = nodo('div', null, 'geo-reporte-regiones');
            for (const departamento of reporte.regiones) opciones.append(boton('Mapa de ' + departamento, 'btn-sec',
                () => ubicar({ ...reporte, region: departamento })));
            articulo.append(opciones);
        }
        if (reporte.tipo === 'prensa' && reporte.url) {
            const original = enlace({ nombre: 'Leer noticia en ' + reporte.origen, url: reporte.url });
            original.className = 'btn-sec geo-ver-ambito';
            articulo.append(original);
        }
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
        if (reporte.medios?.length) {
            articulo.append(nodo('h5', 'Registro visual'), galeriaReporte(reporte, visor.dataset.img));
        }
        if (reporte.distritos?.length || reporte.region || reporte.regiones?.length) {
            articulo.append(capturaReporte(reporte, () => coberturaSatelital(reporte)));
        }
        articulo.append(nodo('h5', 'Fuentes del reporte'), fuentes(reporte.fuentes));
        detalle.replaceChildren(articulo);
        indice.hidden = true;
        detalle.hidden = false;
        titulo.focus({ preventScroll: true });
        detalle.scrollIntoView({ block: 'nearest' });
    }

    function coincideTipo(reporte) {
        switch (filtroTipo.value) {
            case 'via': return Boolean(reporte.vias?.length);
            case 'oficial': return reporte.origen === 'COEN–INDECI' && reporte.tipo !== 'aviso';
            case 'prensa': return reporte.tipo === 'prensa' || fuentesPeriodisticas.has(reporte.origen);
            case '': return reporte.tipo !== 'aviso';
            default: return reporte.tipo === filtroTipo.value;
        }
    }

    function dibujar() {
        const { regionNombre, provinciaNombre, distritoNombre, distrito } = seleccionTerritorial;
        const alcance = normalizar(regionNombre || (region.value ? region.selectedOptions[0].text : ''));
        const nombre = distritoNombre || provinciaNombre;
        el('observatorio-titulo').textContent = nombre ? 'Reportes de ' + nombre : 'Reportes recientes';
        const todos = combinarReportes();
        const zonasDe = item => item.regiones?.length ? item.regiones : item.region ? [item.region] : [];
        const zona = todos.filter(item => (!alcance || zonasDe(item).some(nombre => normalizar(nombre) === alcance)) && coincideTipo(item)
            && (distrito ? item.distritos?.includes(distrito) : !provinciaNombre || normalizar(item.provincia || '') === normalizar(provinciaNombre)));
        const fechas = [...new Set(zona.map(item => item.fecha))];
        const fechaElegida = filtroFecha.value;
        filtroFecha.replaceChildren(new Option('Todas las fechas', ''), ...fechas.map(fecha => new Option(dia(fecha) + ' ' + fecha.slice(0, 4), fecha)));
        if (fechas.includes(fechaElegida)) filtroFecha.value = fechaElegida;
        const resultados = zona.filter(item => !filtroFecha.value || item.fecha === filtroFecha.value);
        const regionesOrigen = new Set(resultados.flatMap(zonasDe).map(normalizar));
        regionesConReportes = [...region.options].filter(item => item.value && regionesOrigen.has(normalizar(item.text))).map(item => item.value);
        actualizarRegiones();
        const total = resultados.length + (resultados.length === 1 ? ' reporte' : ' reportes');
        const primeraFecha = resultados.at(-1)?.fecha;
        const ultimaFecha = resultados[0]?.fecha;
        const periodo = primeraFecha === ultimaFecha
            ? (ultimaFecha ? dia(ultimaFecha) : '')
            : dia(primeraFecha) + ' – ' + dia(ultimaFecha);
        const anioPeriodo = ultimaFecha?.slice(0, 4);
        const cruzaAnio = primeraFecha?.slice(0, 4) !== anioPeriodo;
        el('reportes-periodo').textContent = periodo && !cruzaAnio
            ? total + ' · ' + periodo + ' ' + anioPeriodo : total;
        restablecer.hidden = !nombre && !region.value && !filtroFecha.value && !filtroTipo.value;
        piura?.setAttribute('aria-pressed', String(alcance === 'piura'));
        lista.replaceChildren(...resultados.slice(0, cantidad).map(item => {
            const fila = nodo('li');
            const accion = boton('', 'geo-reporte-item', () => {
                lista.querySelector('[aria-current="true"]')?.removeAttribute('aria-current');
                accion.setAttribute('aria-current', 'true');
                mostrarDetalle(item);
            });
            if (item.id === seleccionada) accion.setAttribute('aria-current', 'true');
            const etiqueta = item.tipo === 'cierre' ? 'Sin pase al corte' : item.tipo === 'aviso' ? 'Aviso de COEN' : item.origen;
            const fecha = nodo('time', dia(item.fecha), 'geo-reporte-fecha');
            fecha.dateTime = item.fecha;
            accion.dataset.tipo = item.tipo;
            accion.append(fecha, nodo('span', etiqueta, 'geo-reporte-origen' + (item.tipo === 'cierre' ? ' geo-estado-cierre' : '')),
                nodo('strong', item.titulo), nodo('small', item.lugar));
            fila.append(accion);
            return fila;
        }));
        mas.hidden = resultados.length <= cantidad;
        const vacioReportes = el('reportes-vacio');
        vacioReportes.hidden = resultados.length > 0;
        const mensaje = vacioReportes.querySelector('strong');
        const ayuda = vacioReportes.querySelector('p');
        if (estadoTerritorial === 'consultando') {
            mensaje.textContent = 'Buscando reportes de ' + (nombre || regionNombre) + '…';
            ayuda.textContent = 'Consultando el archivo de COEN–INDECI.';
        } else if (estadoTerritorial === 'indisponible') {
            mensaje.textContent = 'COEN no pudo responder';
            ayuda.textContent = 'Puedes consultar el portal oficial desde Fuentes de consulta.';
        } else {
            mensaje.textContent = nombre && !filtroFecha.value && !filtroTipo.value
                ? 'Sin reportes para ' + nombre : 'Sin reportes para esta búsqueda';
            ayuda.textContent = nombre ? 'Prueba otro filtro o consulta los reportes del departamento.'
                : 'Prueba otra región, fecha o tipo de reporte.';
        }
    }

    function convertirPartes(reportes) {
        return reportes.filter(item => !conocidos.has(item.url)).map(item => ({
            ...item, id: item.url, fecha: item.corte.slice(0, 10), lugar: item.lugar || item.region || 'Perú',
            origen: 'COEN–INDECI', soloParte: true,
            fuentes: [{ nombre: 'COEN–INDECI · consultar el parte', url: item.url }],
        }));
    }

    function combinarReportes(incluirDocumentados = true) {
        const archivos = [...reportesTerritoriales.values()].flatMap(datos => datos.partes);
        const enriquecidos = new Map([...recientes, ...noticiasRecientes, ...archivos].map(item => [item.id, item]));
        const datos = incluirDocumentados ? [...reportesDocumentados, ...enriquecidos.values()] : [...enriquecidos.values()];
        return datos.sort((a, b) => b.fecha.localeCompare(a.fecha)
            || Number(Boolean(b.resumen)) - Number(Boolean(a.resumen)) || b.corte.localeCompare(a.corte));
    }

    function publicarPartes() {
        visor.dispatchEvent(new CustomEvent('observatorio:partes', { detail: combinarReportes(false) }));
        dibujar();
    }

    function anunciarTerritorio(estado, nombre) {
        visor.dispatchEvent(new CustomEvent('observatorio:cobertura', { detail: { nombre, estado } }));
    }

    function buscarArchivo(parametros) {
        const url = new URL(visor.dataset.actualidad, window.location.origin);
        for (const [clave, valor] of Object.entries(parametros)) if (valor) url.searchParams.set(clave, valor);
        const clave = url.toString();
        const previo = reportesTerritoriales.get(clave);
        if (previo && previo.hasta > Date.now()) return Promise.resolve(previo);
        if (!solicitudesTerritoriales.has(clave)) {
            const solicitud = pedir(clave).then(datos => {
                const resultado = {
                    estado: datos.disponible && !datos.desactualizado ? 'disponible' : datos.consultado_en ? 'guardado' : 'indisponible',
                    partes: convertirPartes(datos.reportes),
                    hasta: Date.now() + (datos.disponible ? 300_000 : 60_000),
                };
                if (reportesTerritoriales.size >= 30) reportesTerritoriales.delete(reportesTerritoriales.keys().next().value);
                reportesTerritoriales.set(clave, resultado);
                return resultado;
            }).catch(() => ({ estado: previo ? 'guardado' : 'indisponible' }))
                .finally(() => solicitudesTerritoriales.delete(clave));
            solicitudesTerritoriales.set(clave, solicitud);
        }
        return solicitudesTerritoriales.get(clave);
    }

    function seleccionarTerritorio(seleccion) {
        seleccionTerritorial = seleccion;
        clearTimeout(relojTerritorio);
        const { regionCodigo, provinciaCodigo, distrito, regionNombre, provinciaNombre, distritoNombre } = seleccion;
        const nombre = distritoNombre || provinciaNombre || regionNombre;
        const consultable = Boolean(nombre && (regionCodigo || provinciaCodigo || distrito));
        estadoTerritorial = consultable ? 'consultando' : '';
        dibujar();
        if (!consultable) return;
        anunciarTerritorio('consultando', nombre);
        relojTerritorio = setTimeout(async () => {
            const local = buscarArchivo({ region: regionCodigo, provincia: provinciaCodigo, distrito });
            if (regionCodigo && (provinciaCodigo || distrito)) {
                buscarArchivo({ region: regionCodigo }).then(() => publicarPartes());
            }
            const resultado = await local;
            if (seleccionTerritorial === seleccion) {
                estadoTerritorial = resultado.estado;
                anunciarTerritorio(resultado.estado, nombre);
            }
            publicarPartes();
        }, 240);
    }

    async function cargarCoen(comprobarRenovacion = true) {
        if (consultandoCoen) return;
        consultandoCoen = true;
        ultimaConsulta = Date.now();
        actualizar.disabled = true;
        try {
            const datos = await pedir(visor.dataset.actualidad, { signal: AbortSignal.timeout(12_000) });
            const firma = JSON.stringify(datos.reportes);
            const firmaNoticias = JSON.stringify(datos.noticias ?? []);
            let cambio = false;
            if (firma !== firmaRecientes && (datos.disponible || datos.consultado_en)) {
                recientes = convertirPartes(datos.reportes);
                firmaRecientes = firma;
                cambio = true;
            }
            if (firmaNoticias !== firmaPrensa && (datos.prensa_disponible || datos.prensa_consultada_en)) {
                noticiasRecientes = (datos.noticias ?? []).filter(item => !conocidos.has(item.url));
                firmaPrensa = firmaNoticias;
                cambio = true;
            }
            if (cambio) publicarPartes();
            conexion.dataset.estado = datos.disponible && !datos.desactualizado ? 'disponible' : 'guardado';
            estado.textContent = datos.consultado_en
                ? (datos.disponible && !datos.desactualizado ? 'COEN · consulta ' : 'COEN · copia de ') + fechaCorte.format(new Date(datos.consultado_en))
                : 'Mostrando reportes documentados';
            estadoPrensa.hidden = false;
            estadoPrensa.textContent = datos.prensa_consultada_en
                ? (datos.prensa_disponible && !datos.prensa_desactualizada ? 'RPP · consulta ' : 'RPP · copia de ') + fechaCorte.format(new Date(datos.prensa_consultada_en))
                : 'RPP · noticias automáticas pendientes de consulta';
            if (comprobarRenovacion && (datos.desactualizado || !datos.prensa_disponible)) {
                setTimeout(() => { if (!document.hidden) cargarCoen(false); }, 6_000);
            }
        } catch {
            conexion.dataset.estado = 'guardado';
            estado.textContent = 'COEN sin respuesta · reportes documentados disponibles';
            estadoPrensa.hidden = false;
            estadoPrensa.textContent = 'RPP · mostrando las noticias disponibles';
        } finally {
            consultandoCoen = false;
            actualizar.disabled = false;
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
        actualizarRegiones();
    }

    for (const accion of visor.querySelectorAll('[data-observatorio]')) {
        accion.addEventListener('click', () => activar(accion.dataset.observatorio));
    }
    for (const control of [region, filtroFecha, filtroTipo]) {
        control.addEventListener('change', evento => {
            if (!evento.detail?.ubicarReporte) {
                cantidad = 8;
                cerrarDetalle();
                limpiarAmbito();
            }
            dibujar();
        });
    }
    piura?.addEventListener('click', () => {
        const opcion = [...region.options].find(item => normalizar(item.text) === 'piura');
        if (!opcion) return;
        region.value = opcion.value;
        region.dispatchEvent(new Event('change'));
    });
    restablecer.addEventListener('click', () => {
        filtroTipo.value = '';
        filtroFecha.value = '';
        region.value = '';
        region.dispatchEvent(new Event('change'));
        region.focus();
    });
    mas.addEventListener('click', () => { cantidad += 8; dibujar(); });
    anio.addEventListener('change', () => { limpiarArchivo(); mostrarArchivo(); });
    actualizar.addEventListener('click', () => {
        cargarCoen();
        if (estadoTerritorial) seleccionarTerritorio(seleccionTerritorial);
    });

    visor.addEventListener('territorio:seleccion', evento => seleccionarTerritorio(evento.detail));
    dibujar();
    cargarCoen();
    function consultarSiCorresponde() {
        if (document.hidden || Date.now() - ultimaConsulta < 4 * 60_000) return;
        cargarCoen();
        if (modo === 'actualidad' && estadoTerritorial && detalle.hidden) seleccionarTerritorio(seleccionTerritorial);
    }
    setInterval(consultarSiCorresponde, 5 * 60_000);
    document.addEventListener('visibilitychange', consultarSiCorresponde);
    return { conectar };
}
