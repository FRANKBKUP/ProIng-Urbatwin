import { boton, enlace, fechaPeru, mensaje, nodo, escribir } from './geo-ciudadania-dom.js';

const fuente = 'vias-ciudadanas';
const grupos = ['zona', 'tramo', 'punto'];
const capas = grupos.map(grupo => fuente + '-' + grupo);
const color = ['match', ['get', 'afectacion'], 'bloqueada', '#ad233b', 'restringida', '#aa6012', '#0d7594'];
const estados = { bloqueada: 'Vía bloqueada', restringida: 'Paso restringido', zona_afectada: 'Zona afectada' };
const causas = { lluvia: 'Lluvia o aniego', desborde: 'Desborde', derrumbe: 'Derrumbe o huaico', obra: 'Obras', accidente: 'Accidente', manifestacion: 'Manifestación', otro: 'Otra causa' };

export function iniciarViasCiudadanas(visor, pedir, abrirPanel, seleccionar, encuadrar) {
    const el = id => visor.querySelector('#geo-' + id);
    const urlMapa = visor.dataset.viasUrl;
    const panel = el('vias-panel');
    const abrir = el('vias-abrir');
    const filtro = el('vias-filtro');
    const visible = el('vias-visible');
    const lista = el('vias-lista');
    const estado = el('vias-estado');
    const dialogo = el('vias-detalle');
    let mapa, consulta, reloj;
    let elementos = [];
    let cargado = false;
    let hayMas = false;
    let masSolicitado = false;
    let claveConsultada = '';
    let consultaAnterior = 0;

    function conectar(instancia) {
        mapa = instancia;
        mapa.addSource(fuente, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        mapa.addLayer({ id: capas[0], type: 'fill', source: fuente, filter: ['==', ['geometry-type'], 'Polygon'],
            paint: { 'fill-color': color, 'fill-opacity': .25, 'fill-outline-color': color } });
        mapa.addLayer({ id: capas[1], type: 'line', source: fuente, filter: ['!=', ['geometry-type'], 'Point'],
            layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': 4, 'line-opacity': .85 } });
        mapa.addLayer({ id: capas[2], type: 'circle', source: fuente, filter: ['==', ['geometry-type'], 'Point'],
            paint: { 'circle-color': color, 'circle-radius': 6.5, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.6 } });
        mapa.on('moveend', () => {
            clearTimeout(reloj);
            if (visible.checked || !panel.hidden) reloj = setTimeout(cargar, 320);
        });
        cargar();
    }

    function urlPagina(pagina) {
        const url = new URL(urlMapa, window.location.origin);
        if (mapa) {
            const limites = mapa.getBounds();
            for (const [campo, valor, min, max] of [
                ['oeste', limites.getWest(), -180, 180], ['este', limites.getEast(), -180, 180],
                ['sur', limites.getSouth(), -90, 90], ['norte', limites.getNorth(), -90, 90],
            ]) url.searchParams.set(campo, Math.min(max, Math.max(min, valor)).toFixed(5));
        }
        url.searchParams.set('pagina', String(pagina));
        if (filtro.value) url.searchParams.set('afectacion', filtro.value);
        return url;
    }

    async function cargar() {
        if (!urlMapa) return;
        const url = urlPagina(1);
        consultaAnterior = Date.now();
        consulta?.abort();
        const control = new AbortController();
        consulta = control;
        if (!cargado) estado.textContent = 'Consultando incidencias…';
        try {
            const datos = await pedir(url, { signal: AbortSignal.any([control.signal, AbortSignal.timeout(10_000)]) });
            if (control.signal.aborted) return;
            const nuevoAmbito = claveConsultada !== url.href;
            const cambio = nuevoAmbito || hayMas !== datos.hay_mas || JSON.stringify(elementos) !== JSON.stringify(datos.features);
            claveConsultada = url.href;
            elementos = datos.features;
            hayMas = datos.hay_mas;
            if (nuevoAmbito) masSolicitado = false;
            cargado = true;
            if (cambio || estado.dataset.desactualizado) dibujar();
        } catch (error) {
            if (control.signal.aborted) return;
            if (claveConsultada !== url.href) {
                claveConsultada = '';
                cargado = false;
                elementos = [];
                hayMas = false;
                dibujar();
            }
            estado.dataset.desactualizado = '1';
            estado.textContent = mensaje(error, cargado ? 'Mostrando la última consulta disponible de este encuadre.'
                : 'No se pudo actualizar el mapa de incidencias.');
        }
    }

    function dibujar() {
        delete estado.dataset.desactualizado;
        const seleccion = elementos.filter(item => !filtro.value || item.properties.afectacion === filtro.value);
        mapa?.getSource(fuente).setData({ type: 'FeatureCollection', features: visible.checked ? seleccion : [] });
        estado.textContent = cargado
            ? seleccion.length ? seleccion.length + (seleccion.length === 1 ? ' incidencia visible.' : ' incidencias visibles.')
                : 'No encontramos incidencias publicadas en este encuadre. Confirma el paso con fuentes locales.'
            : 'Consultando incidencias…';
        if (hayMas) estado.append(' Acerca el mapa para acotar la consulta.');
        lista.replaceChildren(...seleccion.slice(0, masSolicitado ? 100 : 12).map(item => {
            const detalles = item.properties;
            const accion = boton(detalles.referencia, () => mostrarDetalle(item));
            const fila = nodo('li', null, 'geo-via-item');
            fila.append(accion, nodo('small', estados[detalles.afectacion] + ' · ' + fuenteIncidencia(detalles)));
            return fila;
        }));
        if (!masSolicitado && seleccion.length > 12) {
            const resto = nodo('li');
            resto.append(boton('Ver más incidencias', () => { masSolicitado = true; dibujar(); }));
            lista.append(resto);
        }
    }

    function fuenteIncidencia(item) {
        return item.origen === 'ciudadano' ? 'Reporte ciudadano revisado' : item.fuente ?? 'Reporte de referencia';
    }

    function mostrarDetalle(item) {
        const datos = item.properties;
        const cuerpo = el('vias-detalle-cuerpo');
        el('vias-detalle-titulo').textContent = datos.referencia;
        cuerpo.replaceChildren(nodo('p', estados[datos.afectacion] + ' · ' + (causas[datos.causa] ?? 'Causa por confirmar')),
            nodo('p', fuenteIncidencia(datos)), nodo('p', 'Observado el ' + fechaPeru(datos.observado_en)));
        if (datos.vence_en) cuerpo.append(nodo('p', 'Visible hasta ' + fechaPeru(datos.vence_en) + ' · hora de Perú'));
        if (datos.url) cuerpo.append(enlace('Ver la fuente de esta incidencia', datos.url));
        if (mapa) cuerpo.append(boton('Centrar en el mapa', () => { dialogo.close(); abrirPanel(false); encuadrar(item.geometry); }));
        if (!dialogo.open) dialogo.showModal();
    }

    function abrirDetalle(punto) {
        if (!visible.checked || !mapa?.getLayer(capas[0])) return false;
        const cruce = mapa.queryRenderedFeatures(punto, { layers: capas })[0];
        const item = cruce && elementos.find(feature => String(feature.id) === String(cruce.id));
        if (!item) return false;
        mostrarDetalle(item);
        return true;
    }

    function cerrarPanel() {
        panel.hidden = true;
        abrir.setAttribute('aria-expanded', 'false');
    }

    abrir.addEventListener('click', () => {
        if (!panel.hidden && !panel.closest('[inert]')) { cerrarPanel(); return; }
        abrirPanel(true);
        panel.hidden = false;
        abrir.setAttribute('aria-expanded', 'true');
        el('vias-titulo').focus({ preventScroll: true });
        if (!cargado) cargar();
        else dibujar();
    });
    el('vias-cerrar').addEventListener('click', () => { cerrarPanel(); abrir.focus(); });
    filtro.addEventListener('change', () => { dibujar(); cargar(); });
    visible.addEventListener('change', () => { dibujar(); if (visible.checked) cargar(); });
    function refrescar() {
        if (mapa && !document.hidden && (visible.checked || !panel.hidden) && Date.now() - consultaAnterior >= 4 * 60_000) cargar();
    }
    setInterval(refrescar, 5 * 60_000);
    document.addEventListener('visibilitychange', refrescar);

    const reporte = el('reportar-dialogo');
    if (reporte) prepararReporte(reporte);
    const revision = el('vias-revision');
    if (revision) prepararRevision(revision);
    return { conectar, abrirDetalle, cerrarPanel };

    function prepararReporte(reporte) {
        const form = el('reportar-form');
        const salida = el('reportar-estado');
        const rotulo = el('reportar-ubicacion');
        let ubicacion = [];
        el('reportar-via').addEventListener('click', () => {
            if (!reporte.open) reporte.showModal();
        });
        el('reportar-ubicar').addEventListener('click', () => {
            const poligono = form.elements.afectacion.value === 'zona_afectada';
            const listo = seleccionar(reporte, {
                puntos: ubicacion, poligono, limite: poligono ? 8 : 20,
                indicacion: poligono ? 'Toca un punto o marca al menos tres bordes en orden.' : 'Toca el incidente o sigue el tramo con varios puntos.',
                alTerminar: puntos => {
                    ubicacion = puntos;
                    rotulo.textContent = ubicacion.length === 1 ? 'Punto elegido' : poligono ? 'Zona delimitada' : 'Tramo marcado';
                    salida.textContent = '';
                },
            });
            if (!listo) salida.textContent = 'El mapa no está disponible para ubicar la incidencia.';
        });
        form.elements.afectacion.addEventListener('change', () => {
            ubicacion = [];
            rotulo.textContent = 'Elige la ubicación para este tipo de reporte.';
        });
        form.addEventListener('submit', async evento => {
            evento.preventDefault();
            if (!ubicacion.length) { salida.textContent = 'Marca la incidencia en el mapa antes de enviarla.'; return; }
            const guardar = evento.submitter;
            guardar.disabled = true;
            salida.textContent = 'Enviando…';
            try {
                const valores = Object.fromEntries(new FormData(form));
                await escribir(pedir, urlMapa, 'POST', { ...valores, puntos: ubicacion });
                form.reset();
                ubicacion = [];
                rotulo.textContent = 'Ubicación pendiente';
                salida.textContent = 'Reporte recibido. Aparecerá en el mapa si se confirma durante su vigencia.';
            } catch (error) {
                salida.textContent = mensaje(error, 'No se pudo enviar la incidencia.');
            } finally {
                guardar.disabled = false;
            }
        });
    }

    function prepararRevision(revision) {
        const filtroRevision = el('vias-revision-filtro');
        const estadoRevision = el('vias-revision-estado');
        const listaRevision = el('vias-revision-lista');
        const mas = el('vias-revision-mas');
        let pagina = 1;
        let controlRevision;

        el('vias-revisar').addEventListener('click', () => { revision.showModal(); listar(); });
        filtroRevision.addEventListener('change', () => listar());
        mas.addEventListener('click', () => listar(pagina + 1));

        async function listar(numero = 1) {
            controlRevision?.abort();
            const control = new AbortController();
            controlRevision = control;
            estadoRevision.textContent = 'Consultando bandeja…';
            mas.hidden = true;
            const url = new URL(visor.dataset.viasRevision, window.location.origin);
            url.searchParams.set('estado', filtroRevision.value);
            url.searchParams.set('pagina', String(numero));
            try {
                const datos = await pedir(url, { signal: control.signal });
                if (control.signal.aborted) return;
                if (numero === 1) listaRevision.replaceChildren();
                listaRevision.append(...datos.reportes.map(dibujarRevision));
                estadoRevision.textContent = listaRevision.children.length ? '' : 'La bandeja está vacía.';
                pagina = numero;
                mas.hidden = !datos.hay_mas;
            } catch (error) {
                if (!control.signal.aborted) estadoRevision.textContent = mensaje(error, 'La bandeja no está disponible.');
            }
        }

        function dibujarRevision(item) {
            const fila = nodo('li', null, 'geo-via-item');
            fila.append(nodo('strong', item.referencia), nodo('small', estados[item.afectacion] + ' · ' + causas[item.causa] + ' · ' + fechaPeru(item.observado_en)));
            if (item.detalle) fila.append(nodo('p', item.detalle));
            if (mapa) fila.append(boton('Revisar ubicación en el mapa', () => { revision.close(); abrirPanel(false); encuadrar(item.geometry); }));
            const referencia = nodo('input');
            referencia.maxLength = 120;
            referencia.required = true;
            const etiqueta = nodo('label', 'Referencia para publicar');
            etiqueta.append(referencia);
            const grupo = nodo('div', null, 'geo-civico-punto');
            if (item.estado === 'pendiente') {
                fila.append(etiqueta);
                grupo.append(boton('Confirmar y publicar', () => {
                    if (!referencia.reportValidity()) return;
                    resolver('confirmar', referencia.value);
                }), boton('Rechazar', () => resolver('rechazar')));
            } else grupo.append(boton('Cerrar incidencia', () => resolver('cerrar')));
            const error = nodo('p');
            error.setAttribute('role', 'status');
            fila.append(grupo, error);
            return fila;

            async function resolver(accion, referenciaPublica) {
                for (const boton of grupo.querySelectorAll('button')) boton.disabled = true;
                try {
                    await escribir(pedir, visor.dataset.viasResolver.replace('__reporte__', encodeURIComponent(item.id)), 'PATCH',
                        { accion, referencia_publica: referenciaPublica });
                    listar();
                    cargar();
                } catch (fallo) {
                    error.textContent = mensaje(fallo, 'No se pudo actualizar el estado.');
                    for (const boton of grupo.querySelectorAll('button')) boton.disabled = false;
                }
            }
        }
    }
}
