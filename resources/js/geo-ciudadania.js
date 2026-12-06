import { iniciarViasCiudadanas } from './geo-vias-ciudadanas.js';
import { iniciarMiZona } from './geo-mi-zona.js';

const distritoId = 'ciudadania-distrito';
const avisosId = 'ciudadania-aviso-quebradas';
const puntoId = 'ciudadania-punto';
const datosVacios = { type: 'FeatureCollection', features: [] };
const entidad = (geometry, properties = {}) => ({ type: 'Feature', geometry, properties });

export function iniciarCiudadania(visor, pedir, abrirPanel, mostrarEscenario) {
    const el = id => visor.querySelector('#geo-' + id);
    const aviso = el('ciudadania-mapa');
    const instruccion = el('ciudadania-instruccion');
    const notaZona = el('zona-mapa-nota');
    el('zona-ocultar-mapa').addEventListener('click', () => fijarZona(null));
    let ocultarEscenario;
    const terminar = el('ciudadania-terminar');
    const deshacer = el('ciudadania-deshacer');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    let mapa;
    let seleccion = null;

    function conectar(instancia) {
        mapa = instancia;
        mapa.addSource(distritoId, { type: 'geojson', data: datosVacios });
        mapa.addLayer({ id: distritoId + '-relleno', type: 'fill', source: distritoId, paint: {
            'fill-color': '#b56a1c', 'fill-opacity': .09,
        } }, 'urbano-nombres');
        mapa.addLayer({ id: distritoId + '-borde', type: 'line', source: distritoId, paint: {
            'line-color': '#9b5110', 'line-width': 2, 'line-dasharray': [4, 2],
        } });
        mapa.addSource(avisosId, { type: 'geojson', data: datosVacios });
        mapa.addLayer({ id: avisosId + '-relleno', type: 'fill', source: avisosId,
            paint: { 'fill-color': '#dc8d1d', 'fill-opacity': .35 } }, 'urbano-nombres');
        mapa.addLayer({ id: avisosId + '-borde', type: 'line', source: avisosId,
            paint: { 'line-color': '#a45108', 'line-width': 1.7 } });
        mapa.addSource(puntoId, { type: 'geojson', data: datosVacios });
        mapa.addLayer({ id: puntoId + '-zona', type: 'fill', source: puntoId, filter: ['==', ['geometry-type'], 'Polygon'],
            paint: { 'fill-color': '#0b6d8b', 'fill-opacity': .23 } });
        mapa.addLayer({ id: puntoId + '-linea', type: 'line', source: puntoId,
            paint: { 'line-color': '#0b6d8b', 'line-width': 3 } });
        mapa.addLayer({ id: puntoId + '-sitio', type: 'circle', source: puntoId, filter: ['==', ['geometry-type'], 'Point'],
            paint: { 'circle-color': '#087996', 'circle-opacity': .18, 'circle-radius': 12, 'circle-stroke-color': '#0b6d8b', 'circle-stroke-width': 2 } });
        vias.conectar(mapa);
    }

    function encuadrar(geometria, zoom = 14) {
        if (!mapa || !geometria) return false;
        const pares = [];
        function recoger(coordenadas) {
            if (typeof coordenadas?.[0] === 'number' && Number.isFinite(coordenadas[1])) pares.push(coordenadas);
            else for (const item of coordenadas ?? []) recoger(item);
        }
        recoger(geometria.coordinates);
        if (pares.length === 1) mapa.easeTo({ center: pares[0], zoom, duration: reducir.matches ? 0 : 420 });
        else if (pares.length > 1) {
            const lon = pares.map(par => par[0]);
            const lat = pares.map(par => par[1]);
            mapa.fitBounds([[Math.min(...lon), Math.min(...lat)], [Math.max(...lon), Math.max(...lat)]],
                { padding: 45, maxZoom: zoom, duration: reducir.matches ? 0 : 420 });
        }
        return pares.length > 0;
    }

    function dibujar(coordenadas, poligono = false) {
        const elementos = coordenadas.map(par => entidad({ type: 'Point', coordinates: par }));
        if (coordenadas.length > 1) {
            const area = poligono && coordenadas.length > 2;
            elementos.push(entidad(area
                ? { type: 'Polygon', coordinates: [[...coordenadas, coordenadas[0]]] }
                : { type: 'LineString', coordinates: coordenadas }));
        }
        mapa?.getSource(puntoId).setData({ ...datosVacios, features: elementos });
    }

    function fijarZona(punto, evaluacion) {
        if (!punto) {
            dibujar([]);
            notaZona.hidden = true;
            ocultarEscenario?.();
            ocultarEscenario = null;
            mapa?.getSource(distritoId).setData(datosVacios);
            mapa?.getSource(avisosId).setData(datosVacios);
            return false;
        }
        const coordinates = [punto.longitud, punto.latitud];
        const geometria = evaluacion?.territorio?.geometria;
        const areas = (evaluacion?.avisos ?? []).filter(item => item.geometria).map(item => entidad(item.geometria));
        mapa?.getSource(avisosId).setData({ ...datosVacios, features: areas });
        dibujar([coordinates]);
        mapa?.getSource(distritoId).setData(geometria ? entidad(geometria) : datosVacios);
        return encuadrar({ type: 'Point', coordinates }, 14.4);
    }

    function comenzar(dialogo, opciones) {
        if (!mapa) return false;
        fijarZona(null);
        seleccion = { dialogo, ...opciones, puntos: [...(opciones.puntos ?? [])] };
        aviso.hidden = false;
        dialogo.close();
        abrirPanel(false);
        actualizar();
        el('ciudadania-cancelar').focus();
        return true;
    }

    function actualizar() {
        const { puntos, indicacion, limite, poligono } = seleccion;
        instruccion.textContent = indicacion + (puntos.length ? ' · ' + puntos.length + ' seleccionados' : '');
        terminar.disabled = !puntos.length || (poligono && puntos.length === 2);
        deshacer.disabled = !puntos.length;
        dibujar(puntos, poligono);
        if (puntos.length >= limite) instruccion.textContent = 'Seleccionados ' + puntos.length + '. Confirma la ubicación.';
    }

    function elegir(lngLat) {
        if (!seleccion) return false;
        if (seleccion.puntos.length < seleccion.limite) {
            const par = [Number(lngLat.lng.toFixed(6)), Number(lngLat.lat.toFixed(6))];
            if (!seleccion.puntos.some(item => item[0] === par[0] && item[1] === par[1])) seleccion.puntos.push(par);
            actualizar();
        }
        return true;
    }

    function acabar(aplicar) {
        if (!seleccion) return;
        const { dialogo, puntos, alTerminar } = seleccion;
        seleccion = null;
        aviso.hidden = true;
        dibujar([]);
        dialogo.showModal();
        if (aplicar) alTerminar(puntos);
    }

    el('ciudadania-cancelar').addEventListener('click', () => acabar(false));
    terminar.addEventListener('click', () => acabar(true));
    deshacer.addEventListener('click', () => { seleccion.puntos.pop(); actualizar(); });
    document.addEventListener('keydown', evento => {
        if (seleccion && evento.key === 'Escape') { evento.preventDefault(); acabar(false); }
    });

    const vias = iniciarViasCiudadanas(visor, pedir, abrirPanel, comenzar, encuadrar);
    iniciarMiZona(visor, pedir, comenzar, fijarZona, (punto, evaluacion) => {
        abrirPanel(false);
        ocultarEscenario?.();
        ocultarEscenario = mostrarEscenario(punto, evaluacion);
        const estado = evaluacion?.avisos?.length ? 'Aviso oficial vigente en tu zona' : 'Ubicación de referencia';
        el('zona-mapa-texto').textContent = estado + ' · ' + (evaluacion?.riesgo?.nivel
            ? 'Escenario distrital ' + evaluacion.riesgo.nivel : 'Ver avisos y recomendaciones en Mi zona');
        el('zona-mapa-quebradas').hidden = !evaluacion?.avisos?.some(item => item.geometria);
        notaZona.hidden = false;
    });

    return { conectar, elegir, abrirDetalle: vias.abrirDetalle, cerrarPanel: vias.cerrarPanel };
}
