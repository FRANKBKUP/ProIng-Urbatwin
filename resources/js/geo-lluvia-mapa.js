import { mostrarBarras } from './geo-lluvia-grafico.js';
import { episodioPiura } from './geo-lluvia-piura.js';

const vacio = { type: 'FeatureCollection', features: [] };
const gibs = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best';
const imerg = 'IMERG_Precipitation_Rate_30min';
const matriz = 'GoogleMapsCompatible_Level6';
const horaPeru = new Intl.DateTimeFormat('es-PE', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima' });
const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const fuentePuntos = 'precipitacion-mapa';
const capaCalor = 'precipitacion-calor';
const capaHalos = 'precipitacion-estaciones-halos';
const capaMuestras = 'precipitacion-muestras';
const titulos = { episodio: 'Lluvia medida en Piura', pronostico: 'Pronóstico de lluvia', satelite: 'Precipitación por satélite' };
const maximoObservado = Math.ceil(Math.max(...episodioPiura.pasos.flatMap(paso => paso.muestras.map(punto => punto.mm))) / 10) * 10;

export function iniciarLluviaMapa(visor, pedir) {
    const el = id => visor.querySelector('#geo-' + id);
    const abrir = el('lluvia-abrir');
    const episodio = el('lluvia-piura');
    const cerrar = el('cerrar-tiempo');
    const casilla = el('lluvia-mapa');
    const lineaTiempo = el('tiempo');
    const estado = el('tiempo-estado');
    const hora = el('hora');
    const reproducir = el('reproducir');
    const reintentar = el('intentar-tiempo');
    const opacidad = el('lluvia-opacidad');
    const modos = [...visor.querySelectorAll('[data-lluvia-modo]')];
    const dialogo = el('lluvia-dialogo');
    const grafico = el('lluvia-grafico');
    const elegirPunto = el('lluvia-punto');
    const fuentes = el('lluvia-fuentes');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    let mapa, solicitud, reloj, refresco;
    let modo = 'pronostico';
    let region = 'PE';
    let pasos = [], capasSatelite = [];
    let fotograma = 0;
    let claveCargada = '';

    function conectar(instancia) {
        mapa = instancia;
        mapa.addSource(fuentePuntos, { type: 'geojson', data: vacio });
        mapa.addLayer({
            id: capaCalor, type: 'heatmap', source: fuentePuntos,
            layout: { visibility: 'none' },
            paint: {
                'heatmap-weight': ['interpolate', ['linear'], ['get', 'peso'], 0, 0, 2, .33, 12, 1],
                'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 26, 8, 49, 12, 70],
                'heatmap-intensity': 1.15,
                'heatmap-opacity': Number(opacidad.value) / 100,
                'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(23,82,206,0)',
                    .15, '#4365e3', .38, '#18b8dc', .58, '#5bd2a2', .77, '#ffd46b', 1, '#ff6657'],
            },
        }, 'puntos-lugares');
        const colorObservado = ['step', ['get', 'mm'], '#2387bd', 25, '#137b72', 60, '#c26a20', 100, '#b6214c'];
        mapa.addLayer({
            id: capaHalos, type: 'circle', source: fuentePuntos, layout: { visibility: 'none' },
            paint: { 'circle-color': colorObservado, 'circle-blur': .8,
                'circle-radius': ['interpolate', ['linear'], ['get', 'mm'], 0, 13, 150, 51],
                'circle-opacity': .24 },
        }, 'puntos-lugares');
        mapa.addLayer({
            id: capaMuestras, type: 'circle', source: fuentePuntos, layout: { visibility: 'none' },
            paint: {
                'circle-radius': ['case', ['boolean', ['get', 'observado'], false],
                    ['interpolate', ['linear'], ['get', 'mm'], 0, 6, 150, 13],
                    ['interpolate', ['linear'], ['get', 'mm'], 0, 2.4, 10, 5.5]],
                'circle-color': ['case', ['boolean', ['get', 'observado'], false], colorObservado, '#f4fcff'],
                'circle-stroke-width': 1.7,
                'circle-stroke-color': ['case', ['boolean', ['get', 'observado'], false], '#fff', '#23578c'],
            },
        }, 'puntos-lugares');
        abrir.disabled = casilla.disabled = false;
        modos.forEach(boton => { boton.disabled = false; });
        if (!lineaTiempo.hidden && modo === 'episodio') dibujar(fotograma);
    }

    function cambiarRegion(codigo) {
        const siguiente = codigo || 'PE';
        if (region === siguiente) return;
        region = siguiente;
        if (!lineaTiempo.hidden && modo === 'pronostico') cargar();
    }

    function marcarModo() {
        lineaTiempo.dataset.fuente = modo;
        el('tiempo-titulo').textContent = titulos[modo];
        for (const boton of modos) boton.setAttribute('aria-pressed', String(boton.dataset.lluviaModo === modo));
        episodio.setAttribute('aria-expanded', String(!lineaTiempo.hidden && modo === 'episodio'));
        el('tiempo-unidad').textContent = modo === 'episodio'
            ? 'Acumulado en 24 h. 1 mm = 1 litro de agua por m².'
            : modo === 'satelite' ? 'Estimación satelital de la intensidad en el momento indicado.'
                : 'Acumulado estimado por hora. 1 mm = 1 litro de agua por m².';
        el('tiempo-escala').textContent = modo === 'episodio'
            ? 'Estaciones (mm): <25 · 25 a <60 · 60 a <100 · ≥100'
            : 'Distribución estimada · de menor a mayor';
    }

    function iniciar() {
        if (!mapa && modo !== 'episodio') return;
        lineaTiempo.hidden = false;
        casilla.checked = true;
        abrir.setAttribute('aria-expanded', 'true');
        marcarModo();
        cargar();
        clearInterval(refresco);
        refresco = setInterval(() => { if (!document.hidden && modo !== 'episodio' && !dialogo.open) cargar(true); }, 10 * 60_000);
    }

    function detener() {
        solicitud?.abort();
        pausar();
        clearInterval(refresco);
        restablecer();
        lineaTiempo.hidden = true;
        casilla.checked = false;
        abrir.setAttribute('aria-expanded', 'false');
        episodio.setAttribute('aria-expanded', 'false');
    }

    function encuadrarEpisodio() {
        if (!mapa) return;
        const alto = mapa.getContainer().clientHeight;
        mapa.fitBounds(episodioPiura.limites, {
            padding: { top: Math.min(115, alto * .26), right: 28, bottom: Math.min(alto * .45, lineaTiempo.offsetHeight + 28), left: 30 },
            maxZoom: 10, duration: reducir.matches ? 0 : 650,
        });
    }

    function restablecer() {
        pasos = [];
        fotograma = 0;
        claveCargada = '';
        visor.classList.remove('geo-lluvia-activa');
        mapa?.getSource(fuentePuntos)?.setData(vacio);
        cambiarCapas(false);
        for (const id of capasSatelite) {
            if (mapa.getLayer(id)) mapa.removeLayer(id);
            if (mapa.getSource(id)) mapa.removeSource(id);
        }
        capasSatelite = [];
        reproducir.disabled = hora.disabled = true;
        el('hora-actual').textContent = '';
        el('tiempo-controles').hidden = el('lluvia-datos').hidden = el('lluvia-boletin').hidden = true;
        actualizarApariencia();
    }

    function cambiarCapas(visible) {
        mapa?.setLayoutProperty(capaCalor, 'visibility', visible && modo === 'pronostico' ? 'visible' : 'none');
        mapa?.setLayoutProperty(capaHalos, 'visibility', visible && modo === 'episodio' ? 'visible' : 'none');
        mapa?.setLayoutProperty(capaMuestras, 'visibility', visible ? 'visible' : 'none');
    }

    async function cargar(conservar = false) {
        pausar();
        solicitud?.abort();
        const control = new AbortController();
        solicitud = control;
        const clave = modo === 'pronostico' ? modo + '/' + region : modo;
        conservar = conservar && claveCargada === clave && pasos.length > 0;
        if (!conservar) restablecer();
        reintentar.hidden = true;
        estado.textContent = modo === 'satelite' ? 'Buscando imágenes de NASA…'
            : modo === 'pronostico' ? 'Actualizando el pronóstico…' : '';
        try {
            const datos = modo === 'episodio' ? episodioPiura : modo === 'satelite'
                ? await observaciones(control.signal)
                : await pedir(visor.dataset.lluvia.replace('__producto__', 'mapa').replace('__codigo__', encodeURIComponent(region)), { signal: control.signal });
            if (control.signal.aborted) return;
            if (!datos.pasos?.length) throw new Error('sin datos');
            const pasoAnterior = conservar ? pasos[fotograma]?.fecha : null;
            restablecer();
            pasos = datos.pasos;
            claveCargada = clave;
            if (modo === 'satelite') prepararSatelite();
            else cambiarCapas(true);
            visor.classList.add('geo-lluvia-activa');
            if (modo === 'satelite') estado.textContent = 'NASA IMERG · última imagen ' +
                horaPeru.format(new Date(pasos.at(-1).fecha)) + ' (Perú). La publicación tiene retraso.';
            if (modo === 'pronostico') estado.textContent = (datos.desactualizado ? 'Última serie disponible · ' : 'Open-Meteo · ') +
                datos.puntos + ' puntos de referencia. Consulta: ' + horaPeru.format(new Date(datos.consultado_en)) + ' (Perú).';
            reintentar.hidden = !datos.desactualizado;
            hora.max = pasos.length - 1;
            hora.disabled = reproducir.disabled = pasos.length < 2;
            el('tiempo-controles').hidden = false;
            el('lluvia-datos').hidden = modo === 'satelite';
            const indiceAnterior = pasos.findIndex(paso => paso.fecha === pasoAnterior);
            dibujar(indiceAnterior >= 0 ? indiceAnterior : modo === 'satelite' ? pasos.length - 1 : 0);
            actualizarApariencia();
        } catch (error) {
            if (control.signal.aborted) return;
            estado.textContent = error.status === 429 ? 'Se alcanzó el límite de consultas. Intenta en un minuto.'
                : conservar ? 'La actualización falló. Sigue disponible la última serie consultada.'
                    : 'Esta fuente no respondió. Puedes elegir otra fuente o volver a consultar.';
            reintentar.hidden = false;
        }
    }

    function prepararSatelite() {
        pasos.forEach(({ fecha }, indice) => {
            const id = 'imerg-hora-' + indice;
            capasSatelite.push(id);
            mapa.addSource(id, {
                type: 'raster', tiles: [gibs + '/' + imerg + '/default/' + fecha + '/' + matriz + '/{z}/{y}/{x}.png'],
                tileSize: 256, maxzoom: 6, bounds: [-84, -20, -67, 2],
                attribution: '<a href="https://worldview.earthdata.nasa.gov/">NASA GPM IMERG · GIBS</a>',
            });
            mapa.addLayer({ id, type: 'raster', source: id,
                paint: { 'raster-opacity': 0, 'raster-fade-duration': 0,
                    'raster-opacity-transition': { duration: reducir.matches ? 0 : 230 } } }, 'puntos-lugares');
        });
    }

    function actualizarApariencia() {
        const alpha = Number(opacidad.value) / 100;
        mapa?.setPaintProperty(capaCalor, 'heatmap-opacity', alpha);
        mapa?.setPaintProperty(capaHalos, 'circle-opacity', alpha * .56);
        for (const [i, id] of capasSatelite.entries()) {
            mapa.setPaintProperty(id, 'raster-opacity', i === fotograma ? alpha : 0);
        }
        visor.dispatchEvent(new Event('lluvia:visualizacion'));
    }

    function dibujar(indice, fraccion = 0) {
        const paso = pasos[indice];
        if (!paso) return;
        fotograma = indice;
        if (modo === 'satelite') {
            actualizarApariencia();
        } else {
            const siguiente = new Map(pasos[indice + 1]?.muestras.map(p => [p.codigo, p.mm]));
            mapa?.getSource(fuentePuntos)?.setData({
                type: 'FeatureCollection',
                features: paso.muestras.map(p => ({
                    type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
                    properties: { codigo: p.codigo, nombre: p.nombre, mm: p.mm, observado: modo === 'episodio',
                        peso: p.mm + ((siguiente.get(p.codigo) ?? p.mm) - p.mm) * fraccion },
                })),
            });
        }
        if (fraccion !== 0) return;
        hora.value = indice;
        const texto = paso.etiqueta ?? fechaLocal(paso.fecha);
        el('hora-actual').textContent = texto;
        hora.setAttribute('aria-valuetext', texto + ' · hora de Perú');
        if (modo === 'episodio') {
            const mayor = [...paso.muestras].sort((a, b) => b.mm - a.mm)[0];
            estado.textContent = 'SENAMHI / COEN · ' + (paso.muestras.length === 1 ? '1 estación del boletín' : paso.muestras.length + ' estaciones del boletín') + ' · Mayor valor mostrado: ' +
                numero.format(mayor.mm) + ' mm en ' + mayor.nombre + '.';
            el('lluvia-boletin').href = paso.fuente;
            el('lluvia-boletin').hidden = false;
        }
    }

    function fechaLocal(fecha) {
        return horaPeru.format(new Date(modo === 'satelite' ? fecha : fecha + '-05:00'));
    }

    function pausar() {
        clearInterval(reloj);
        reloj = null;
        reproducir.textContent = 'Reproducir';
    }

    function muestraEn(punto) {
        if (!mapa || lineaTiempo.hidden || modo === 'satelite' || !pasos.length) return null;
        return mapa.queryRenderedFeatures([[punto.x - 7, punto.y - 7], [punto.x + 7, punto.y + 7]], { layers: [capaMuestras] })[0]?.properties;
    }

    function inspeccionar(punto) {
        const datos = muestraEn(punto);
        if (!datos) return null;
        return { titulo: datos.nombre,
            detalle: numero.format(datos.mm) + ' litros de agua por m² ' + (modo === 'episodio' ? 'en 24 horas' : 'en esa hora'),
            fuente: modo === 'episodio' ? 'SENAMHI / COEN · medición en estación' : 'Open-Meteo · estimación del modelo' };
    }

    function enlace(texto, href) {
        const link = document.createElement('a');
        link.textContent = texto;
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
    }

    function mostrarGrafico(codigo) {
        if (!pasos.length || modo === 'satelite') return;
        pausar();
        const paso = pasos[fotograma];
        const esObservado = modo === 'episodio';
        const puntos = new Map(pasos.flatMap(item => item.muestras).map(item => [item.codigo, item]));
        const muestra = puntos.get(codigo);
        el('lluvia-punto-etiqueta').hidden = esObservado;
        fuentes.replaceChildren();
        el('lluvia-dialogo-titulo').textContent = esObservado
            ? (muestra ? 'Lluvia en ' + muestra.nombre : 'Precipitación por estación') : 'Precipitación estimada por hora';
        if (esObservado) {
            el('lluvia-dialogo-periodo').textContent = muestra ? muestra.zona + ' · ventanas de 24 h · hora de Perú'
                : paso.etiqueta + ' · hora de Perú. Elige una estación para comparar períodos.';
            if (muestra) {
                mostrarBarras(grafico, pasos.map(item => ({ nombre: item.etiqueta,
                    mm: item.muestras.find(p => p.codigo === codigo)?.mm ?? null })), maximoObservado, 'mm/24 h');
                for (const item of pasos) fuentes.append(enlace('Boletín · ' + item.etiqueta.split(' · ')[0], item.fuente));
            } else {
                mostrarBarras(grafico, [...paso.muestras].sort((a, b) => b.mm - a.mm),
                    maximoObservado, 'mm/24 h', dato => mostrarGrafico(dato.codigo));
                fuentes.append(enlace('Boletín de la medición', paso.fuente));
            }
            fuentes.append(enlace('Ver estaciones de SENAMHI', episodioPiura.catalogo),
                enlace('Reporte de inundación en Piura', episodioPiura.incidente),
                enlace('Aviso oficial · ' + horaPeru.format(new Date(episodioPiura.avisoDesde)) + ' a ' +
                    horaPeru.format(new Date(episodioPiura.avisoHasta)), episodioPiura.aviso));
        } else {
            el('lluvia-dialogo-periodo').textContent = 'Open-Meteo · estimación por punto, en hora de Perú.';
            elegirPunto.replaceChildren(...[...puntos.values()]
                .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
                .map(punto => new Option(punto.nombre, punto.codigo)));
            elegirPunto.value = muestra?.codigo ?? elegirPunto.options[0]?.value ?? '';
            dibujarPronostico();
            fuentes.append(enlace('Fuente del pronóstico', 'https://open-meteo.com/'));
        }
        if (!dialogo.open) dialogo.showModal();
    }

    function dibujarPronostico() {
        const serie = pasos.map(paso => ({
            nombre: fechaLocal(paso.fecha),
            mm: paso.muestras.find(muestra => muestra.codigo === elegirPunto.value)?.mm ?? null,
        }));
        mostrarBarras(grafico, serie, Math.max(1, Math.ceil(Math.max(...serie.map(item => item.mm ?? 0)))), 'mm/h');
    }

    for (const boton of modos) boton.disabled = boton.dataset.lluviaModo !== 'episodio';
    casilla.addEventListener('change', () => casilla.checked ? iniciar() : detener());
    abrir.addEventListener('click', () => lineaTiempo.hidden ? iniciar() : detener());
    function abrirEpisodio() {
        if (!lineaTiempo.hidden && modo === 'episodio') {
            encuadrarEpisodio();
            return;
        }
        modo = 'episodio';
        region = episodioPiura.region;
        iniciar();
        encuadrarEpisodio();
    }
    episodio.addEventListener('click', abrirEpisodio);
    if (new URLSearchParams(window.location.search).get('lluvia') === 'piura') abrirEpisodio();
    cerrar.addEventListener('click', () => { detener(); (modo === 'episodio' ? episodio : abrir).focus(); });
    reintentar.addEventListener('click', () => cargar(true));
    opacidad.addEventListener('input', actualizarApariencia);
    el('lluvia-datos').addEventListener('click', () => mostrarGrafico());
    elegirPunto.addEventListener('change', dibujarPronostico);
    for (const boton of modos) {
        boton.addEventListener('click', () => {
            if (boton.dataset.lluviaModo === modo) return;
            modo = boton.dataset.lluviaModo;
            marcarModo();
            cargar();
            if (modo === 'episodio') encuadrarEpisodio();
        });
    }
    reproducir.addEventListener('click', () => {
        if (reloj) { pausar(); return; }
        reproducir.textContent = 'Pausar';
        const partes = modo === 'pronostico' && !reducir.matches ? 5 : 1;
        const duracion = modo === 'episodio' ? 1900 : modo === 'satelite' ? 1050 : 730;
        let frame = Number(hora.value) * partes;
        reloj = setInterval(() => {
            frame = (frame + 1) % ((pasos.length - 1) * partes + 1);
            dibujar(Math.floor(frame / partes), (frame % partes) / partes);
        }, duracion / partes);
    });
    hora.addEventListener('input', () => { pausar(); dibujar(Number(hora.value)); });
    new ResizeObserver(() => visor.style.setProperty('--geo-tiempo-alto', lineaTiempo.offsetHeight + 'px')).observe(lineaTiempo);

    return { conectar, cambiarRegion, inspeccionar, encuadrarSiActivo() {
        if (!lineaTiempo.hidden && modo === 'episodio') encuadrarEpisodio();
    }, abrirPunto(punto) {
        const muestra = muestraEn(punto);
        if (!muestra) return false;
        mostrarGrafico(muestra.codigo);
        return true;
    } };
}

async function observaciones(signal) {
    const parametros = new URLSearchParams({ SERVICE: 'WMTS', REQUEST: 'DescribeDomains', VERSION: '1.0.0',
        LAYER: imerg, TILEMATRIXSET: matriz });
    const respuesta = await fetch(gibs + '/wmts.cgi?' + parametros, { signal, credentials: 'omit' });
    if (!respuesta.ok) throw new Error('NASA');
    const xml = new DOMParser().parseFromString(await respuesta.text(), 'application/xml');
    const dominio = [...xml.getElementsByTagNameNS('*', 'Domain')].map(nodo => nodo.textContent).join(',');
    const fechas = new Set();
    for (const tramo of dominio.split(',').slice(-12)) {
        const [desde, hasta = desde, intervalo] = tramo.trim().split('/');
        const minutos = Number(intervalo?.match(/^PT(\d+)M$/)?.[1] ?? 30);
        const tope = Date.parse(hasta);
        const piso = Date.parse(desde);
        if (minutos < 1 || !Number.isFinite(tope) || !Number.isFinite(piso)) continue;
        for (let i = 0; i < 6 && tope - i * minutos * 60_000 >= piso; i++) {
            const fecha = tope - i * minutos * 60_000;
            if (fecha <= Date.now()) fechas.add(fecha);
        }
    }
    return { pasos: [...fechas].sort((a, b) => a - b).slice(-6).map(fecha => ({
        fecha: new Date(fecha).toISOString().replace('.000Z', 'Z'),
    })) };
}
