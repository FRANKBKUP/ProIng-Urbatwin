import { mostrarBarras, mostrarTramos } from './geo-lluvia-grafico.js';
import { episodioPiura } from './geo-lluvia-piura.js';
import { complementarLluvia, consultarLluviaDirecta } from './geo-lluvia-respaldo.js';
import { escalaObservada, iniciarLluviaObservada } from './geo-lluvia-observada.js';
import { capasSatelitales, dimensionesTesela, escalasSatelitales, observaciones, teselaSatelital } from './geo-lluvia-satelite.js';
import './geo-lluvia-render.js';
import '../css/geo-lluvia-horaria.css';

const vacio = { type: 'FeatureCollection', features: [] };
const horaPeru = new Intl.DateTimeFormat('es-PE', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima' });
const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const intervaloHorario = 5 * 60_000;
const intervaloSatelital = 10 * 60_000;
const fuentePuntos = 'precipitacion-mapa';
const capaMuestras = 'precipitacion-muestras';
const capaRaster = 'precipitacion-satelital';
const centroPiura = [-80.6328, -5.1945];
const modosLluvia = {
    observada: {
        titulo: 'Tiempo observado en estaciones',
        unidad: 'Observaciones en aeropuertos publicadas por NOAA (METAR).',
        orientacion: 'Cada círculo es una estación. Su color indica el fenómeno reportado cerca de ese punto. Toca el círculo para leer cuándo se observó.',
        escala: escalaObservada,
    },
    satelite: {
        titulo: 'Precipitación satelital',
        unidad: 'Intensidad estimada en milímetros por hora (mm/h), a escala de unos 10 km.',
        orientacion: 'Los colores más oscuros marcan mayor intensidad. Cada imagen tiene su propia hora y NASA suele publicarla unas cuatro horas después. Consulta el acumulado si quieres saber cuánto llovió en 24 o 72 horas.',
        escala: escalasSatelitales.satelite,
    },
    inundacion: {
        titulo: 'Agua superficial',
        unidad: 'Detección satelital sobre dos días, a escala aproximada de 375 m.',
        orientacion: 'Compara las categorías de agua con la leyenda. El gris marca datos insuficientes. Para ver cierres y restricciones reportados, usa Vías y zonas afectadas.',
        escala: escalasSatelitales.inundacion,
    },
    pronostico: {
        titulo: 'Pronóstico por localidad',
        unidad: 'Acumulados estimados para cada localidad y hora.',
        orientacion: '',
        escala: [],
    },
    episodio: {
        titulo: 'Lluvia medida en Piura',
        unidad: 'Acumulado en 24 h en estaciones. Episodio del 26 al 29 de noviembre de 2026.',
        orientacion: 'Toca una estación para ver la medición y su boletín. Usa el control de fechas para comparar los días del episodio.',
        escala: [['#2387bd', '< 25 mm'], ['#137b72', '25–< 60 mm'], ['#c26a20', '60–< 100 mm'], ['#b6214c', '≥ 100 mm']],
    },
};
const reporteEstacionesDiciembre = 'https://andina.pe/agencia/noticia-lluvias-piura-volvieron-a-inundar-calles-y-rio-chira-esta-alerta-roja-1102694.aspx';
const avisoDiciembre = 'https://portal.indeci.gob.pe/wp-content/uploads/2026/12/BOLETIN-INFORMATIVO-DE-AVISO-DE-CORTO-PLAZO-ANTE-LLUVIAS-INTENSAS-N%C2%B0338-2026-DEL-05-11-2026.pdf';
const maximoObservado = Math.ceil(Math.max(...episodioPiura.pasos.flatMap(paso => paso.muestras.map(punto => punto.mm))) / 10) * 10;

export function iniciarLluviaMapa(visor, pedir) {
    const el = id => visor.querySelector('#geo-' + id);
    const abrir = el('lluvia-abrir');
    const botonPiura = el('piura-medicion');
    const observada = iniciarLluviaObservada(visor, pedir);
    const pronostico = el('pronostico-abrir');
    const lluviaAcumulada = el('lluvia-acumulada-abrir');
    const acumuladaNacional = el('acumulada-nacional');
    const acumulados = el('lluvia-acumulados');
    const tormentas = el('lluvia-tormenta');
    const regionPronostico = el('pronostico-region');
    const puntoPronostico = el('lluvia-punto');
    const provincias = JSON.parse(document.getElementById('provincias-atlas').textContent);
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
    const fuentes = el('lluvia-fuentes');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    const inicio = new URLSearchParams(window.location.search).get('lluvia');
    const seriesConsultadas = new Map();
    let mapa, solicitud, reloj, refresco;
    let ultimaConsulta = 0;
    let modo = 'satelite';
    let region = regionAtlas.value || 'PE';
    let pasos = [];
    let urlSatelital = '';
    let revisionSatelital = 0;
    let faltanTeselas = false;
    let faltaConsulta = false;
    let fotograma = 0;
    let claveCargada = '';
    let territorioSeleccionado;
    let seleccionPronostico;
    let catalogoDistritos;
    let distritos = [];
    let abrirAcumulados = false;
    let activadorMeteorologia;
    let claveHorariaActiva;

    function conectar(instancia) {
        mapa = instancia;
        observada.conectar(instancia);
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
        el('ayuda-lluvia').textContent = 'Estaciones, satélite y agua superficial';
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
        if (!dialogo.open) regionPronostico.value = codigo || '';
        if (region === siguiente) return;
        region = siguiente;
        if (modo === 'pronostico' && dialogo.open) return;
        if (lineaTiempo.hidden) return;
        if (modo === 'episodio' && region !== episodioPiura.region) elegirModo('satelite');
        if (modo === 'observada') observada.mostrar(true, region);
    }

    function marcarModo() {
        lineaTiempo.dataset.fuente = modo;
        const { titulo, unidad, orientacion, escala } = modosLluvia[modo];
        const satelite = capasSatelitales[modo];
        el('tiempo-titulo').textContent = titulo;
        el('tiempo-unidad').textContent = unidad;
        el('tiempo-interpretacion').textContent = orientacion;
        el('lluvia-lectura-titulo').textContent = titulo;
        el('lluvia-lectura-corte').textContent = modo === 'observada' ? 'Toca una estación para ver su hora.' : '';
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
        fuente.hidden = modo === 'episodio' || modo === 'observada';
        fuente.textContent = satelite?.nombre ?? 'Open-Meteo';
        fuente.href = satelite?.pagina ?? 'https://open-meteo.com/en/docs';
        const leyenda = el('lluvia-leyenda-nasa');
        leyenda.hidden = !satelite;
        if (satelite) leyenda.href = satelite.leyenda;
    }

    function mostrarPanel(visible) {
        const cambio = lineaTiempo.hidden === visible;
        lineaTiempo.hidden = !visible;
        el('lluvia-lectura-mapa').hidden = !visible;
        visor.classList.toggle('geo-lluvia-abierta', visible);
        casilla.checked = visible;
        abrir.setAttribute('aria-expanded', String(visible));
        botonPiura.setAttribute('aria-expanded', String(visible && modo === 'observada'));
        if (cambio) {
            visor.dispatchEvent(new Event('lluvia:panel'));
            if (visible) el('tiempo-titulo').focus({ preventScroll: true });
        }
    }

    function iniciar() {
        const enMapa = modo !== 'pronostico';
        if (!mapa && enMapa && modo !== 'observada') return;
        marcarModo();
        mostrarPanel(enMapa);
        if (!enMapa) restablecer();
        cargar();
        clearInterval(refresco);
        if (capasSatelitales[modo] || !enMapa) refresco = setInterval(actualizarSiVisible, intervaloHorario);
    }

    function actualizarSiVisible() {
        if (document.hidden || reloj) return;
        const horarioVisible = modo === 'pronostico' && dialogo.open && regionPronostico.value;
        const sateliteVisible = capasSatelitales[modo] && !lineaTiempo.hidden;
        if ((horarioVisible || sateliteVisible)
            && Date.now() - ultimaConsulta >= (horarioVisible ? intervaloHorario : intervaloSatelital)) cargar(true);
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
        observada.mostrar(false);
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

    function referenciaPronostico() {
        const codigo = regionPronostico.value;
        const seleccion = seleccionPronostico?.regionCodigo === codigo ? seleccionPronostico : undefined;
        const url = new URL(visor.dataset.pronostico + '/' + encodeURIComponent(codigo), window.location.origin);
        url.searchParams.set('horario', '1');
        if (Number.isFinite(seleccion?.lat) && Number.isFinite(seleccion?.lon)) {
            url.searchParams.set('latitud', seleccion.lat.toFixed(2));
            url.searchParams.set('longitud', seleccion.lon.toFixed(2));
        } else if (seleccion?.provinciaCodigo) {
            url.searchParams.set('provincia', seleccion.provinciaCodigo);
        }
        return { codigo, seleccion, url };
    }

    async function actualizarLocalidades(codigo) {
        puntoPronostico.disabled = true;
        if (!codigo) {
            puntoPronostico.replaceChildren(new Option('Elige primero una región', ''));
            return;
        }
        catalogoDistritos ??= pedir(visor.dataset.distritos).then(datos => { distritos = datos.distritos; }).catch(() => { catalogoDistritos = null; });
        await catalogoDistritos;
        if (!dialogo.open || codigo !== regionPronostico.value) return;
        const opcionRegional = new Option(codigo === episodioPiura.region ? 'Piura ciudad' : 'Referencia de la región', '');
        const opciones = [opcionRegional];
        const opcionMapa = territorioSeleccionado?.regionCodigo === codigo && (territorioSeleccionado.distritoNombre
            || territorioSeleccionado.provinciaNombre || Number.isFinite(territorioSeleccionado.lat));
        if (opcionMapa) {
            opciones.push(new Option('Selección del mapa · ' + (territorioSeleccionado.distritoNombre ?? territorioSeleccionado.provinciaNombre ?? 'Punto'), 'mapa'));
        }
        const grupoProvincias = document.createElement('optgroup');
        grupoProvincias.label = 'Provincias';
        for (const provincia of provincias.filter(item => item.departamento === codigo)) {
            grupoProvincias.append(new Option(provincia.nombre, 'p-' + provincia.codigo));
        }
        const grupoDistritos = document.createElement('optgroup');
        grupoDistritos.label = 'Distritos';
        for (const distrito of distritos.filter(item => item.region === codigo)) {
            grupoDistritos.append(new Option([distrito.nombre, distrito.provincia].filter(Boolean).join(' · '), 'd-' + distrito.ubigeo));
        }
        if (grupoProvincias.children.length) opciones.push(grupoProvincias);
        if (grupoDistritos.children.length) opciones.push(grupoDistritos);
        puntoPronostico.replaceChildren(...opciones);
        puntoPronostico.value = seleccionPronostico?.opcion ?? (opcionMapa && seleccionPronostico === territorioSeleccionado ? 'mapa' : '');
        puntoPronostico.disabled = puntoPronostico.options.length < 2;
    }

    function cambiarLocalidad() {
        const opcion = puntoPronostico.value;
        const codigo = regionPronostico.value;
        const provincia = provincias.find(item => opcion === 'p-' + item.codigo);
        const distrito = distritos.find(item => opcion === 'd-' + item.ubigeo);
        seleccionPronostico = opcion === 'mapa' ? territorioSeleccionado : undefined;
        if (provincia) {
            seleccionPronostico = { opcion, regionCodigo: codigo, provinciaCodigo: provincia.codigo, provinciaNombre: provincia.nombre };
        }
        if (distrito) {
            seleccionPronostico = { opcion, regionCodigo: codigo, distritoNombre: distrito.nombre, lat: distrito.lat, lon: distrito.lon };
        }
        cargar();
    }

    async function consultarPronostico(url, signal) {
        const clave = String(url);
        const anterior = seriesConsultadas.get(clave);
        if (anterior && Date.now() - anterior.consultado < intervaloHorario
            && Date.now() - Date.parse(anterior.datos.acumulados[1].hasta) < 60 * 60_000) return anterior.datos;
        let datos = await pedir(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(13000)]) });
        const completas = () => datos.acumulados?.length === 2 && datos.acumulados.every(ventana => ventana.mm !== null);
        if (datos.desactualizado || datos.horasPrevistas < 24 || !completas()) {
            const directo = await consultarLluviaDirecta(datos.punto, signal).catch(() => null);
            datos = complementarLluvia(datos, directo);
        }
        if (!signal.aborted && datos.horasPrevistas === 24 && completas()) {
            seriesConsultadas.set(clave, { datos, consultado: Date.now() });
        }
        return datos;
    }

    async function cargarPronostico(control, conservar) {
        const { codigo, seleccion, url } = referenciaPronostico();
        conservar = conservar && dialogo.open && claveHorariaActiva === String(url);
        claveHorariaActiva = String(url);
        if (!conservar) {
            el('lluvia-dialogo-titulo').textContent = abrirAcumulados ? 'Precipitación acumulada' : 'Pronóstico de 24 horas';
            el('lluvia-dialogo-periodo').textContent = 'Consultando datos horarios…';
            el('pronostico-region-etiqueta').hidden = false;
            el('lluvia-punto-etiqueta').hidden = false;
            el('lluvia-frecuencia').hidden = false;
            tramos.hidden = tormentas.hidden = true;
            acumulados.hidden = !abrirAcumulados;
            grafico.replaceChildren();
            fuentes.replaceChildren();
            if (codigo) mostrarAcumulados([], codigo);
            if (!dialogo.open) dialogo.showModal();
            actualizarLocalidades(codigo);
        }
        if (!codigo) {
            acumulados.hidden = true;
            el('lluvia-dialogo-periodo').textContent = 'Elige una región y una localidad para consultar sus datos.';
            return;
        }

        try {
            const datos = await consultarPronostico(url, control.signal);
            if (control.signal.aborted) return;
            const lugar = seleccion?.distritoNombre ?? seleccion?.provinciaNombre ?? datos.lugar;
            const consulta = datos.consulta_directa_en || datos.consultado_en;
            const hora = consulta ? horaPeru.format(new Date(consulta)) : '';
            el('lluvia-dialogo-periodo').textContent = [lugar, datos.disponible ? datos.fuente : '', hora ? 'consulta ' + hora + ' · hora de Perú' : '',
                datos.desactualizado ? 'última serie guardada' : ''].filter(Boolean).join(' · ');
            mostrarAcumulados(datos.acumulados, codigo);
            acumulados.hidden = false;
            if (!datos.disponible) {
                mostrarTormentas([], codigo);
                mostrarFalloPronostico('Aún no hay un pronóstico horario disponible para esta ubicación.');
                return;
            }
            const serie = datos.pasos.map(paso => ({ ...paso, nombre: fechaLocal(paso.fecha) }));
            tramos.hidden = false;
            mostrarTramos(tramos, serie);
            mostrarTormentas(serie, codigo);
            const detalle = document.createElement('details');
            detalle.className = 'geo-horaria-detalle';
            const titulo = document.createElement('summary');
            titulo.textContent = 'Precipitación por hora';
            const barras = document.createElement('div');
            mostrarBarras(barras, serie, Math.max(1, Math.ceil(Math.max(...serie.map(item => item.mm ?? 0)))), 'mm');
            detalle.append(titulo, barras);
            grafico.replaceChildren(detalle);
            fuentes.replaceChildren(enlace('Datos y metodología de Open-Meteo', 'https://open-meteo.com/en/docs'),
                enlace('Avisos oficiales de SENAMHI', 'https://www.senamhi.gob.pe/?p=aviso-meteorologico'));
            if (abrirAcumulados && !conservar) acumulados.scrollIntoView({ block: 'nearest' });
        } catch (error) {
            if (control.signal.aborted) return;
            if (conservar) {
                const periodo = el('lluvia-dialogo-periodo');
                const aviso = ' · actualización pendiente';
                if (!periodo.textContent.endsWith(aviso)) periodo.textContent += aviso;
                return;
            }
            el('lluvia-dialogo-periodo').textContent = seleccion?.distritoNombre ?? seleccion?.provinciaNombre
                ?? regionPronostico.selectedOptions[0]?.textContent ?? '';
            mostrarAcumulados(null, codigo);
            mostrarTormentas([], codigo);
            mostrarFalloPronostico(error.status === 429 ? 'Se alcanzó el límite de consultas. Intenta de nuevo en un minuto.'
                : 'La consulta meteorológica no respondió. Puedes abrir los avisos oficiales o volver a consultar.');
        }
    }

    function mostrarFalloPronostico(mensaje) {
        acumulados.hidden = false;
        const texto = document.createElement('p');
        texto.className = 'geo-ficha-contexto';
        texto.textContent = mensaje;
        const intentar = document.createElement('button');
        intentar.type = 'button';
        intentar.className = 'btn-sec';
        intentar.textContent = 'Volver a consultar';
        intentar.addEventListener('click', () => cargar());
        grafico.replaceChildren(texto, intentar);
        fuentes.replaceChildren(enlace('Avisos oficiales de SENAMHI', 'https://www.senamhi.gob.pe/?p=aviso-meteorologico'));
    }

    function mostrarAcumulados(ventanas = [], codigo) {
        const titulo = document.createElement('h3');
        titulo.textContent = 'Cuánto llovió';
        const tarjetas = document.createElement('div');
        tarjetas.className = 'geo-horaria-tarjetas';
        for (const item of ventanas ?? []) {
            const tarjeta = document.createElement('article');
            const periodo = document.createElement('span');
            periodo.textContent = 'Últimas ' + item.horas + ' horas';
            const valor = document.createElement('strong');
            valor.textContent = item.mm === null ? 'Sin total' : numero.format(item.mm) + ' mm';
            const detalle = document.createElement('small');
            detalle.textContent = item.mm === null ? item.completas + ' de ' + item.horas + ' horas con datos'
                : horaPeru.format(new Date(item.desde)) + ' – ' + horaPeru.format(new Date(item.hasta));
            tarjeta.append(periodo, valor, detalle);
            if (item.fuente) {
                const origen = document.createElement('small');
                origen.textContent = item.fuente;
                tarjeta.append(origen);
            }
            tarjetas.append(tarjeta);
        }
        const fuente = document.createElement('p');
        fuente.textContent = ventanas?.length ? 'Estimación de lluvia hasta la hora de corte, en este punto. 1 mm equivale a 1 litro por m². Un total de 0 mm corresponde a horas con datos y sin precipitación estimada.'
            : ventanas ? 'Consultando el acumulado reciente del modelo…' : 'Acumulado reciente del modelo sin datos disponibles.';
        acumulados.replaceChildren(titulo, tarjetas, fuente);
        if (codigo !== episodioPiura.region) return;
        const episodio = episodioPiura.pasos[0];
        const estacion = episodio.muestras.find(item => item.codigo === 'miraflores');
        const medicion = document.createElement('aside');
        medicion.className = 'geo-horaria-estacion';
        const valor = document.createElement('strong');
        valor.textContent = numero.format(estacion.mm) + ' mm medidos';
        const contexto = document.createElement('p');
        contexto.textContent = 'Estación Miraflores, Castilla · episodio del ' + episodio.etiqueta + '.';
        medicion.append(valor, contexto, enlace('Boletín de la medición · SENAMHI / COEN', episodio.fuente));
        const reciente = document.createElement('aside');
        reciente.className = 'geo-horaria-estacion';
        const recienteValor = document.createElement('strong');
        recienteValor.textContent = '102,8 mm medidos';
        const recienteContexto = document.createElement('p');
        recienteContexto.textContent = 'Estación automática Piura · episodio del 4–5 dic. 2026.';
        reciente.append(recienteValor, recienteContexto, enlace('SENAMHI · dato publicado por Andina', reporteEstacionesDiciembre));
        acumulados.append(reciente, medicion);
    }

    function mostrarTormentas(serie, codigo) {
        tormentas.hidden = false;
        const titulo = document.createElement('h3');
        titulo.textContent = 'Tormenta eléctrica prevista';
        const horas = serie.filter(item => item.tormenta).map(item => item.nombre);
        const datos = serie.filter(item => item.tormenta !== null).length;
        const texto = document.createElement('p');
        texto.textContent = horas.length ? 'Horas con señal de tormenta · ' + horas.join(' · ')
            : !serie.length ? 'El modelo horario no está disponible.'
                : datos === serie.length ? 'El modelo no indica tormentas en la ventana consultada.'
                    : 'Datos de tormenta incompletos (' + datos + ' de ' + serie.length + ' horas).';
        const nota = document.createElement('small');
        nota.textContent = 'Señal por código meteorológico WMO. La ubicación y hora exactas de una descarga quedan fuera de este pronóstico.';
        tormentas.replaceChildren(titulo, texto, nota);
        const ahora = Date.now();
        if (ahora >= Date.parse('2026-12-05T13:00:00-05:00') && ahora < Date.parse('2026-12-06T13:00:00-05:00')) {
            const aviso = document.createElement('p');
            aviso.textContent = codigo === episodioPiura.region
                ? 'SENAMHI advierte descargas en sectores de la sierra de Piura hasta las 13:00 del 6 de diciembre.'
                : 'Aviso de corto plazo de SENAMHI vigente hasta las 13:00 del 6 de diciembre. Consulta el mapa de zonas expuestas.';
            tormentas.append(aviso, enlace('Ver boletín oficial y mapa', avisoDiciembre));
        }
        tormentas.classList.toggle('geo-horaria-con-tormenta', horas.length > 0);
    }

    async function cargar(conservar = false) {
        pausar();
        solicitud?.abort();
        if (modo === 'observada') {
            restablecer();
            estado.textContent = '';
            observada.mostrar(true, region);
            return;
        }
        const control = new AbortController();
        solicitud = control;
        ultimaConsulta = Date.now();
        if (modo === 'pronostico') return cargarPronostico(control, conservar);
        const clave = modo;
        const satelite = capasSatelitales[modo];
        conservar = conservar && claveCargada === clave && pasos.length > 0;
        if (!conservar) restablecer();
        faltaConsulta = false;
        mostrarEstadoCarga();
        estado.textContent = satelite ? 'Buscando imágenes de NASA…' : '';
        try {
            const datos = modo === 'episodio' ? episodioPiura : await observaciones(satelite, control.signal);
            if (control.signal.aborted) return;
            if (!datos.pasos?.length) throw new Error('sin datos');
            const seguirUltimo = satelite && fotograma === pasos.length - 1;
            const pasoAnterior = conservar && !seguirUltimo ? pasos[fotograma]?.fecha : null;
            pasos = datos.pasos;
            claveCargada = clave;
            cambiarCapas(!satelite);
            visor.classList.add('geo-lluvia-activa');
            if (satelite) {
                const ultimo = pasos.at(-1);
                estado.textContent = satelite.nombre + ' · último fotograma anunciado: ' + (ultimo.etiqueta ?? fechaLocal(ultimo.fecha))
                    + (datos.consultado ? ' · fuente consultada ' + horaPeru.format(datos.consultado) : '')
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
        el('lluvia-lectura-corte').textContent = satelite?.diario ? 'Fecha de la imagen · ' + texto : 'Corte mostrado · ' + texto;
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
        const puntos = new Map(pasos.flatMap(item => item.muestras).map(item => [item.codigo, item]));
        const muestra = puntos.get(codigo);
        el('pronostico-region-etiqueta').hidden = el('lluvia-punto-etiqueta').hidden = true;
        el('lluvia-frecuencia').hidden = true;
        tramos.hidden = acumulados.hidden = tormentas.hidden = true;
        fuentes.replaceChildren();
        el('lluvia-dialogo-titulo').textContent = muestra ? 'Lluvia en ' + muestra.nombre : 'Precipitación por estación';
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
        if (!dialogo.open) dialogo.showModal();
    }

    function seleccionarRegion(codigo, encuadrar = true) {
        if (regionAtlas.value === codigo) return;
        regionAtlas.value = codigo;
        regionAtlas.dispatchEvent(new CustomEvent('change', { detail: { encuadrar } }));
    }

    function elegirModo(nuevo) {
        if (!mapa && nuevo !== 'observada' && nuevo !== 'pronostico') return;
        if (nuevo === modo && !lineaTiempo.hidden) return;
        modo = nuevo;
        if (modo === 'episodio') seleccionarRegion(episodioPiura.region, false);
        iniciar();
        if (modo === 'episodio') encuadrarEpisodio();
    }

    casilla.addEventListener('change', () => casilla.checked ? elegirModo('satelite') : detener());
    abrir.addEventListener('click', () => lineaTiempo.hidden ? elegirModo('satelite') : detener());
    botonPiura.disabled = false;
    botonPiura.addEventListener('click', () => {
        seleccionarRegion(episodioPiura.region, false);
        cambiarRegion(episodioPiura.region);
        elegirModo('observada');
        mapa?.easeTo({ center: centroPiura, zoom: 9, duration: reducir.matches ? 0 : 420 });
        el('tiempo-titulo').focus({ preventScroll: true });
    });
    function abrirMeteorologia(boton, mostrarAcumulado, soloPiura = false) {
        activadorMeteorologia = boton;
        abrirAcumulados = mostrarAcumulado;
        seleccionPronostico = soloPiura ? undefined : territorioSeleccionado;
        regionPronostico.value = soloPiura ? episodioPiura.region : territorioSeleccionado?.regionCodigo || regionAtlas.value;
        elegirModo('pronostico');
    }

    pronostico.addEventListener('click', () => abrirMeteorologia(pronostico, false));
    if (lluviaAcumulada) {
        lluviaAcumulada.disabled = false;
        lluviaAcumulada.addEventListener('click', () => abrirMeteorologia(lluviaAcumulada, true, true));
    }
    acumuladaNacional.disabled = false;
    acumuladaNacional.addEventListener('click', () => abrirMeteorologia(acumuladaNacional, true));
    regionPronostico.replaceChildren(new Option('Elige una región', ''),
        ...[...regionAtlas.options].filter(opcion => opcion.value).map(opcion => opcion.cloneNode(true)));
    document.addEventListener('visibilitychange', actualizarSiVisible);
    regionPronostico.addEventListener('change', () => {
        seleccionPronostico = undefined;
        cargar();
    });
    puntoPronostico.addEventListener('change', cambiarLocalidad);
    visor.addEventListener('territorio:seleccion', evento => {
        territorioSeleccionado = evento.detail;
        seleccionPronostico = territorioSeleccionado;
        regionPronostico.value = territorioSeleccionado.regionCodigo || regionAtlas.value;
        if (modo === 'pronostico' && dialogo.open && claveHorariaActiva !== String(referenciaPronostico().url)) cargar();
    });
    pronostico.disabled = false;
    regionLluvia.addEventListener('change', () => {
        seleccionarRegion(regionLluvia.value);
        cambiarRegion(regionLluvia.value);
    });
    irPiura.addEventListener('click', () => {
        seleccionarRegion(episodioPiura.region, false);
        mapa?.easeTo({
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
            (activadorMeteorologia ?? pronostico).focus();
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
        if (modo === 'observada') return observada.abrirPunto(punto);
        const muestra = muestraEn(punto);
        if (!muestra) return false;
        mostrarGrafico(muestra.codigo);
        return true;
    } };
}
