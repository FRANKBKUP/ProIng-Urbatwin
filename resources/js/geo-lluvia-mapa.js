import { mostrarBarras, mostrarTramos } from './geo-lluvia-grafico.js';
import { episodioPiura } from './geo-lluvia-piura.js';
import { capasSatelitales, dimensionesTesela, escalasSatelitales, observaciones, teselaSatelital } from './geo-lluvia-satelite.js';
import './geo-lluvia-render.js';

const vacio = { type: 'FeatureCollection', features: [] };
const horaPeru = new Intl.DateTimeFormat('es-PE', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima' });
const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const fuentePuntos = 'precipitacion-mapa';
const capaMuestras = 'precipitacion-muestras';
const capaRaster = 'precipitacion-satelital';
const centroPiura = [-80.6328, -5.1945];
const modosLluvia = {
    satelite: {
        titulo: 'Precipitación satelital',
        unidad: 'Intensidad estimada en mm/h a escala de unos 10 km, con bordes suavizados. Hora de Perú.',
        escala: escalasSatelitales.satelite,
    },
    inundacion: {
        titulo: 'Agua superficial',
        unidad: 'Observaciones de dos días a escala aproximada de 375 m. Las nubes limitan la cobertura.',
        escala: escalasSatelitales.inundacion,
    },
    pronostico: {
        titulo: 'Pronóstico por localidad',
        unidad: 'Acumulados estimados para cada localidad y hora.',
        escala: [],
    },
    episodio: {
        titulo: 'Lluvia medida en Piura',
        unidad: 'Acumulado en 24 h en estaciones. Episodio del 26 al 29 de noviembre de 2026.',
        escala: [['#2387bd', '< 25 mm'], ['#137b72', '25–< 60 mm'], ['#c26a20', '60–< 100 mm'], ['#b6214c', '≥ 100 mm']],
    },
};
const maximoObservado = Math.ceil(Math.max(...episodioPiura.pasos.flatMap(paso => paso.muestras.map(punto => punto.mm))) / 10) * 10;

export function iniciarLluviaMapa(visor, pedir) {
    const el = id => visor.querySelector('#geo-' + id);
    const abrir = el('lluvia-abrir');
    const pronostico = el('pronostico-abrir');
    const regionPronostico = el('pronostico-region');
    const irPiura = el('lluvia-ciudad');
    const regionAtlas = el('region');
    const regionLluvia = el('lluvia-region');
    const cerrar = el('cerrar-tiempo');
    const casilla = el('lluvia-mapa');
    const lineaTiempo = el('tiempo');
    const estado = el('tiempo-estado');
    const errorTeselas = el('tiempo-error-mapa');
    const hora = el('hora');
    const anterior = el('hora-anterior');
    const siguiente = el('hora-siguiente');
    const reproducir = el('reproducir');
    const reintentar = el('intentar-tiempo');
    const opacidad = el('lluvia-opacidad');
    const modos = [...visor.querySelectorAll('[data-lluvia-modo]')];
    const dialogo = el('lluvia-dialogo');
    const grafico = el('lluvia-grafico');
    const tramos = el('lluvia-tramos');
    const elegirPunto = el('lluvia-punto');
    const fuentes = el('lluvia-fuentes');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    const inicio = new URLSearchParams(window.location.search).get('lluvia');
    const seriesConsultadas = new Map();
    let mapa, solicitud, reloj, refresco;
    let modo = 'satelite';
    let region = regionAtlas.value || 'PE';
    let pasos = [];
    let urlSatelital = '';
    let revisionSatelital = 0;
    let faltanTeselas = false;
    let faltaConsulta = false;
    let fotograma = 0;
    let claveCargada = '';
    let consultaPronostico = '';

    function conectar(instancia) {
        mapa = instancia;
        mapa.addSource(fuentePuntos, { type: 'geojson', data: vacio });
        const colorObservado = ['step', ['get', 'mm'], '#2387bd', 25, '#137b72', 60, '#c26a20', 100, '#b6214c'];
        mapa.addLayer({
            id: capaMuestras, type: 'circle', source: fuentePuntos, layout: { visibility: 'none' },
            paint: {
                'circle-radius': ['interpolate', ['linear'], ['get', 'mm'], 0, 5, 150, 11],
                'circle-color': colorObservado,
                'circle-stroke-width': 1.7,
                'circle-stroke-color': '#fff',
            },
        }, 'puntos-lugares');
        el('ayuda-lluvia').textContent = 'Satélite y agua superficial';
        abrir.disabled = casilla.disabled = false;
        mapa.on('error', ({ sourceId, error }) => {
            if (sourceId !== capaRaster || !urlSatelital) return;
            if (error?.revisionSatelital && error.revisionSatelital !== String(revisionSatelital)) return;
            faltanTeselas = true;
            mostrarEstadoCarga();
        });
    }

    function mostrarEstadoCarga() {
        errorTeselas.hidden = !faltanTeselas;
        reintentar.hidden = !faltanTeselas && !faltaConsulta;
        reintentar.textContent = faltanTeselas ? 'Reintentar este fotograma' : 'Volver a consultar';
    }

    errorTeselas.textContent = 'NASA aún no muestra todos los sectores de este fotograma. En las zonas sin imagen, la cobertura es desconocida. Puedes reintentar o revisar la imagen anterior.';

    function cambiarRegion(codigo) {
        const siguiente = codigo || 'PE';
        regionLluvia.value = codigo || '';
        regionPronostico.value = codigo || '';
        if (region === siguiente) return;
        region = siguiente;
        if (modo === 'pronostico' && dialogo.open) {
            cargar();
            return;
        }
        if (lineaTiempo.hidden) return;
        if (modo === 'episodio' && region !== episodioPiura.region) elegirModo('satelite');
    }

    function marcarModo() {
        lineaTiempo.dataset.fuente = modo;
        const { titulo, unidad, escala } = modosLluvia[modo];
        const satelite = capasSatelitales[modo];
        el('tiempo-titulo').textContent = titulo;
        el('tiempo-unidad').textContent = unidad;
        for (const boton of modos) boton.setAttribute('aria-pressed', String(boton.dataset.lluviaModo === modo));
        el('tiempo-escala').replaceChildren(...escala.map(([color, nombre]) => {
            const item = document.createElement('li');
            const muestra = document.createElement('i');
            muestra.style.backgroundColor = color;
            muestra.setAttribute('aria-hidden', 'true');
            item.append(muestra, nombre);
            return item;
        }));
        const fuente = el('lluvia-fuente-mapa');
        fuente.hidden = modo === 'episodio';
        fuente.textContent = satelite?.nombre ?? 'Open-Meteo';
        fuente.href = satelite?.pagina ?? 'https://open-meteo.com/en/docs';
        const leyenda = el('lluvia-leyenda-nasa');
        leyenda.hidden = !satelite;
        if (satelite) leyenda.href = satelite.leyenda;
    }

    function mostrarPanel(visible) {
        const cambio = lineaTiempo.hidden === visible;
        lineaTiempo.hidden = !visible;
        visor.classList.toggle('geo-lluvia-abierta', visible);
        casilla.checked = visible;
        abrir.setAttribute('aria-expanded', String(visible));
        if (cambio) {
            visor.dispatchEvent(new Event('lluvia:panel'));
            if (visible) el('tiempo-titulo').focus({ preventScroll: true });
        }
    }

    function iniciar() {
        const enMapa = modo !== 'pronostico';
        if (!mapa && enMapa) return;
        marcarModo();
        mostrarPanel(enMapa);
        cargar();
        clearInterval(refresco);
        if (capasSatelitales[modo]) {
            refresco = setInterval(() => { if (!document.hidden) cargar(true); }, 10 * 60_000);
        }
    }

    function detener() {
        solicitud?.abort();
        pausar();
        clearInterval(refresco);
        restablecer();
        mostrarPanel(false);
    }

    function encuadrarEpisodio() {
        if (!mapa) return;
        mapa.fitBounds(episodioPiura.limites, {
            padding: { top: 46, right: 32, bottom: 38, left: 32 },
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
        if (mapa?.getLayer(capaRaster)) {
            mapa.removeLayer(capaRaster);
        }
        if (mapa?.getSource(capaRaster)) {
            mapa.removeSource(capaRaster);
        }
        urlSatelital = '';
        faltanTeselas = faltaConsulta = false;
        mostrarEstadoCarga();
        reproducir.disabled = hora.disabled = true;
        el('hora-actual').textContent = '';
        el('tiempo-controles').hidden = el('lluvia-datos').hidden = el('lluvia-boletin').hidden = true;
        actualizarApariencia();
    }

    function cambiarCapas(visible) {
        mapa?.setLayoutProperty(capaMuestras, 'visibility', visible ? 'visible' : 'none');
    }

    async function consultarPronostico(codigo, signal) {
        const anterior = seriesConsultadas.get(codigo);
        if (anterior && Date.now() - anterior.consultado < 5 * 60_000) return anterior.datos;
        const url = visor.dataset.lluvia.replace('__producto__', 'mapa').replace('__codigo__', encodeURIComponent(codigo));
        const datos = await pedir(url, { signal });
        if (!datos.desactualizado && datos.pasos?.length) seriesConsultadas.set(codigo, { datos, consultado: Date.now() });
        return datos;
    }

    async function cargar(conservar = false) {
        pausar();
        solicitud?.abort();
        const control = new AbortController();
        solicitud = control;
        const clave = modo === 'pronostico' ? modo + '/' + region : modo;
        const satelite = capasSatelitales[modo];
        conservar = conservar && claveCargada === clave && pasos.length > 0;
        if (!conservar) restablecer();
        faltaConsulta = false;
        mostrarEstadoCarga();
        estado.textContent = satelite ? 'Buscando imágenes de NASA…'
            : modo === 'pronostico' ? 'Actualizando el pronóstico…' : '';
        if (modo === 'pronostico') {
            el('lluvia-dialogo-titulo').textContent = 'Pronóstico de 24 horas';
            el('lluvia-dialogo-periodo').textContent = 'Consultando Open-Meteo…';
            el('pronostico-region-etiqueta').hidden = false;
            el('lluvia-punto-etiqueta').hidden = tramos.hidden = true;
            grafico.replaceChildren();
            fuentes.replaceChildren();
            if (!dialogo.open) dialogo.showModal();
        }
        try {
            const datos = modo === 'episodio' ? episodioPiura : satelite
                ? await observaciones(satelite, control.signal)
                : await consultarPronostico(region, control.signal);
            if (control.signal.aborted) return;
            if (!datos.pasos?.length) throw new Error('sin datos');
            const seguirUltimo = satelite && fotograma === pasos.length - 1;
            const pasoAnterior = conservar && !seguirUltimo ? pasos[fotograma]?.fecha : null;
            pasos = datos.pasos;
            claveCargada = clave;
            if (modo === 'pronostico') {
                consultaPronostico = (datos.desactualizado ? 'Última serie disponible' : 'Open-Meteo')
                    + ' · consulta ' + horaPeru.format(new Date(datos.consultado_en)) + ' (hora de Perú).';
                mostrarGrafico();
                return;
            }
            cambiarCapas(!satelite);
            visor.classList.add('geo-lluvia-activa');
            if (satelite) {
                const ultimo = pasos.at(-1);
                estado.textContent = satelite.nombre + ' · último fotograma anunciado: ' + (ultimo.etiqueta ?? fechaLocal(ultimo.fecha))
                    + (datos.desactualizado ? ' · actualización pendiente.' : '.');
            }
            faltaConsulta = Boolean(datos.desactualizado);
            mostrarEstadoCarga();
            hora.max = pasos.length - 1;
            hora.disabled = reproducir.disabled = pasos.length < 2;
            el('tiempo-controles').hidden = false;
            el('lluvia-datos').hidden = Boolean(satelite);
            el('lluvia-datos').textContent = 'Ver datos y gráfico';
            const indiceAnterior = pasos.findIndex(paso => paso.fecha === pasoAnterior);
            dibujar(indiceAnterior >= 0 ? indiceAnterior : satelite ? pasos.length - 1 : 0);
            actualizarApariencia();
        } catch (error) {
            if (control.signal.aborted) return;
            estado.textContent = error.status === 429 ? 'Se alcanzó el límite de consultas. Intenta en un minuto.'
                : conservar ? 'La actualización falló. Sigue disponible la última serie consultada.'
                    : 'Esta fuente no respondió. Puedes elegir otra fuente o volver a consultar.';
            faltaConsulta = true;
            mostrarEstadoCarga();
            if (modo === 'pronostico') {
                el('lluvia-dialogo-periodo').textContent = estado.textContent;
                const intentar = document.createElement('button');
                intentar.type = 'button';
                intentar.className = 'btn-sec';
                intentar.textContent = 'Volver a consultar';
                intentar.addEventListener('click', () => cargar());
                grafico.replaceChildren(intentar);
            }
        }
    }

    function mostrarSatelite(capa, fecha, reintento = false) {
        const url = teselaSatelital(capa, fecha);
        if (!reintento && url === urlSatelital) return;
        urlSatelital = url;
        faltanTeselas = false;
        mostrarEstadoCarga();
        const tesela = url + '?vista=' + ++revisionSatelital;
        const fuente = mapa.getSource(capaRaster);
        if (fuente) {
            fuente.setTiles([tesela]);
            return;
        }

        mapa.addSource(capaRaster, {
            type: 'raster', tiles: [tesela], tileSize: dimensionesTesela.lado, maxzoom: capa.zoom, bounds: [-84, -20, -67, 2],
            attribution: '<a href="' + capa.pagina + '">' + capa.nombre + ' · GIBS</a>',
        });
        mapa.addLayer({
            id: capaRaster, type: 'raster', source: capaRaster,
            paint: {
                'raster-opacity': opacidadSatelital(capa, Number(opacidad.value) / 100),
                'raster-fade-duration': reducir.matches ? 0 : 120,
                'raster-resampling': capa.diario ? 'nearest' : 'linear',
            },
        }, 'urbano-nombres-vias');
    }

    function opacidadSatelital(capa, alpha) {
        return ['interpolate', ['linear'], ['zoom'], capa.zoom + 4, alpha, capa.zoom + 8, alpha * .48];
    }

    function actualizarApariencia() {
        const alpha = Number(opacidad.value) / 100;
        mapa?.setPaintProperty(capaMuestras, 'circle-opacity', alpha);
        if (mapa?.getLayer(capaRaster)) mapa.setPaintProperty(capaRaster, 'raster-opacity', opacidadSatelital(capasSatelitales[modo], alpha));
    }

    function dibujar(indice) {
        const paso = pasos[indice];
        if (!paso) return;
        fotograma = indice;
        const satelite = capasSatelitales[modo];
        if (satelite) {
            mostrarSatelite(satelite, paso.fecha);
        } else {
            mapa?.getSource(fuentePuntos)?.setData({
                type: 'FeatureCollection',
                features: paso.muestras.map(p => ({
                    type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
                    properties: { codigo: p.codigo, nombre: p.nombre, mm: p.mm },
                })),
            });
        }
        hora.value = indice;
        const texto = paso.etiqueta ?? fechaLocal(paso.fecha);
        el('hora-actual').textContent = texto;
        hora.setAttribute('aria-valuetext', texto);
        anterior.disabled = indice === 0;
        siguiente.disabled = indice === pasos.length - 1;
        if (modo === 'episodio') {
            const mayor = [...paso.muestras].sort((a, b) => b.mm - a.mm)[0];
            estado.textContent = 'SENAMHI / COEN · ' + (paso.muestras.length === 1 ? '1 estación del boletín' : paso.muestras.length + ' estaciones del boletín') + ' · Mayor valor mostrado: ' +
                numero.format(mayor.mm) + ' mm en ' + mayor.nombre + '.';
            el('lluvia-boletin').href = paso.fuente;
            el('lluvia-boletin').hidden = false;
        }
    }

    function fechaLocal(fecha) {
        return horaPeru.format(new Date(modo === 'pronostico' ? fecha + '-05:00' : fecha));
    }

    function pausar() {
        clearInterval(reloj);
        reloj = null;
        reproducir.textContent = 'Reproducir';
    }

    function muestraEn(punto) {
        if (!mapa || lineaTiempo.hidden || capasSatelitales[modo] || !pasos.length) return null;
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
        if (!pasos.length || capasSatelitales[modo]) return;
        pausar();
        const paso = pasos[fotograma];
        const esObservado = modo === 'episodio';
        const puntos = new Map(pasos.flatMap(item => item.muestras).map(item => [item.codigo, item]));
        const muestra = puntos.get(codigo);
        el('pronostico-region-etiqueta').hidden = esObservado;
        el('lluvia-punto-etiqueta').hidden = esObservado;
        tramos.hidden = esObservado;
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
            el('lluvia-dialogo-periodo').textContent = consultaPronostico;
            elegirPunto.replaceChildren(...[...puntos.values()]
                .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
                .map(punto => new Option(punto.nombre, punto.codigo)));
            elegirPunto.value = muestra?.codigo ?? elegirPunto.options[0]?.value ?? '';
            dibujarPronostico();
            fuentes.append(enlace('Fuente del pronóstico', 'https://open-meteo.com/en/docs'));
        }
        if (!dialogo.open) dialogo.showModal();
    }

    function dibujarPronostico() {
        const serie = pasos.map(paso => ({
            fecha: paso.fecha,
            nombre: fechaLocal(paso.fecha),
            mm: paso.muestras.find(muestra => muestra.codigo === elegirPunto.value)?.mm ?? null,
        }));
        mostrarTramos(tramos, serie);
        mostrarBarras(grafico, serie, Math.max(1, Math.ceil(Math.max(...serie.map(item => item.mm ?? 0)))), 'mm');
    }

    function seleccionarRegion(codigo, encuadrar = true) {
        if (regionAtlas.value === codigo) return;
        regionAtlas.value = codigo;
        regionAtlas.dispatchEvent(new CustomEvent('change', { detail: { encuadrar } }));
    }

    function elegirModo(nuevo) {
        if (nuevo === modo && !lineaTiempo.hidden) return;
        modo = nuevo;
        if (modo === 'episodio') seleccionarRegion(episodioPiura.region, false);
        iniciar();
        if (modo === 'episodio') encuadrarEpisodio();
    }

    casilla.addEventListener('change', () => casilla.checked ? elegirModo('satelite') : detener());
    abrir.addEventListener('click', () => lineaTiempo.hidden ? elegirModo('satelite') : detener());
    pronostico.addEventListener('click', () => elegirModo('pronostico'));
    regionPronostico.replaceChildren(...[...regionAtlas.options].map(opcion => opcion.cloneNode(true)));
    regionPronostico.addEventListener('change', () => seleccionarRegion(regionPronostico.value, false));
    pronostico.disabled = false;
    regionLluvia.addEventListener('change', () => seleccionarRegion(regionLluvia.value));
    irPiura.addEventListener('click', () => {
        seleccionarRegion(episodioPiura.region, false);
        mapa.easeTo({
            center: centroPiura,
            zoom: modo === 'satelite' ? 8 : 10.5,
            duration: reducir.matches ? 0 : 650,
        });
    });
    cerrar.addEventListener('click', () => { detener(); abrir.focus(); });
    reintentar.addEventListener('click', () => {
        const capa = capasSatelitales[modo];
        const paso = pasos[fotograma];
        if (faltanTeselas && capa && paso) {
            pausar();
            mostrarSatelite(capa, paso.fecha, true);
        } else {
            cargar(true);
        }
    });
    opacidad.addEventListener('input', actualizarApariencia);
    el('lluvia-datos').addEventListener('click', () => mostrarGrafico());
    elegirPunto.addEventListener('change', dibujarPronostico);
    for (const boton of modos) {
        boton.addEventListener('click', () => elegirModo(boton.dataset.lluviaModo));
    }
    reproducir.addEventListener('click', () => {
        if (reloj) { pausar(); return; }
        reproducir.textContent = 'Pausar';
        const duracion = modo === 'episodio' ? 1900 : 1050;
        reloj = setInterval(() => {
            if (capasSatelitales[modo] && !mapa.isSourceLoaded(capaRaster)) return;
            dibujar((fotograma + 1) % pasos.length);
        }, duracion);
    });
    hora.addEventListener('input', () => {
        pausar();
        if (!capasSatelitales[modo]) dibujar(Number(hora.value));
        else {
            const paso = pasos[Number(hora.value)];
            if (paso) hora.setAttribute('aria-valuetext', paso.etiqueta ?? fechaLocal(paso.fecha));
        }
    });
    hora.addEventListener('change', () => {
        if (capasSatelitales[modo]) dibujar(Number(hora.value));
    });
    anterior.addEventListener('click', () => { pausar(); dibujar(fotograma - 1); });
    siguiente.addEventListener('click', () => { pausar(); dibujar(fotograma + 1); });
    dialogo.addEventListener('close', () => {
        if (modo === 'pronostico') {
            detener();
            pronostico.focus();
        } else {
            el('lluvia-datos').focus();
        }
    });
    regionLluvia.value = regionAtlas.value;
    regionPronostico.value = regionAtlas.value;

    return { conectar, cambiarRegion, inspeccionar, detener, encuadrarSiActivo(encuadrarAtlas) {
        if (inicio === 'piura') elegirModo('episodio');
        else if (inicio === 'peru') {
            iniciar();
            encuadrarAtlas();
        }
    }, abrirPunto(punto) {
        const muestra = muestraEn(punto);
        if (!muestra) return false;
        mostrarGrafico(muestra.codigo);
        return true;
    } };
}
