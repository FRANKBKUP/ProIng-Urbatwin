import '../css/geo-lluvia-observada.css';

const intervalo = 5 * 60_000;
const vigencia = 90 * 60_000;
const limite = 6 * 60 * 60_000;
const capa = 'metar-estaciones';
const filtroVacio = ['==', ['get', 'region'], ''];
const fechaPeru = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone: 'America/Lima',
});

export const escalaObservada = [
    ['#226aa3', 'Lluvia informada'],
    ['#864385', 'Tormenta informada'],
    ['#597682', 'Otras condiciones'],
    ['#a99a83', 'Observación de hace más de 90 min'],
];

function nodo(tipo, texto) {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    return elemento;
}

function momento(valor) {
    return fechaPeru.format(new Date(valor));
}

function tipo(estacion) {
    if (Date.now() - Date.parse(estacion.observado_en) >= vigencia) return 3;
    return estacion.tormenta ? 1 : estacion.lluvia ? 0 : 2;
}

function lluviaPrevia(estacion) {
    const instante = Date.parse(estacion.ultima_lluvia_en);
    return !estacion.lluvia && Number.isFinite(instante) && Date.now() - instante < limite
        ? momento(estacion.ultima_lluvia_en) : null;
}

export function iniciarLluviaObservada(visor, pedir) {
    const el = id => visor.querySelector('#geo-' + id);
    const panel = el('estaciones-observadas');
    const lista = el('estaciones-lista');
    const estado = el('estaciones-estado');
    const botonActualizar = el('estaciones-actualizar');
    const valorPiura = el('observada-piura-valor');
    const cortePiura = el('observada-piura-hora');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    let mapa, consulta, datos;
    let solicitadoEn = 0;
    let firmaLista = '';
    let firmaMapa = '';
    let region = 'PE';

    function filtrarMapa() {
        if (!mapa) return;
        mapa.setFilter(capa, panel.hidden ? filtroVacio : region === 'PE' ? null : ['==', ['get', 'region'], region]);
    }

    function conectar(instancia) {
        mapa = instancia;
        mapa.addSource(capa, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        mapa.addLayer({
            id: capa, type: 'circle', source: capa, filter: filtroVacio,
            paint: {
                'circle-color': ['match', ['get', 'tipo'], 0, escalaObservada[0][0], 1, escalaObservada[1][0], 3, escalaObservada[3][0], escalaObservada[2][0]],
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 5, 11, 9],
                'circle-stroke-color': '#fff', 'circle-stroke-width': 1.8,
            },
        }, 'puntos-lugares');
        dibujar();
    }

    function dibujar() {
        const estaciones = (datos?.estaciones ?? []).filter(estacion => {
            const antiguedad = Date.now() - Date.parse(estacion.observado_en);
            return antiguedad >= -5 * 60_000 && antiguedad < limite;
        });
        const piura = estaciones.find(estacion => estacion.codigo === 'SPUR');
        if (piura) {
            const lluvia = lluviaPrevia(piura);
            valorPiura.textContent = lluvia && !piura.tormenta ? 'Lluvia reciente en Piura' : piura.condicion;
            cortePiura.textContent = 'Aeropuerto de Piura · ' + (lluvia && !piura.tormenta ? 'lluvia ' + lluvia : momento(piura.observado_en))
                + (tipo(piura) === 3 || datos.desactualizado ? ' · dato guardado' : '');
        } else if (datos) {
            valorPiura.textContent = 'Piura sin observación reciente';
            cortePiura.textContent = 'Ver estaciones y cobertura';
        }

        if (panel.hidden) return;
        const visibles = estaciones.filter(estacion => region === 'PE' || estacion.region === region);
        const firma = JSON.stringify(estaciones.map(item => [item.codigo, item.observado_en, item.condicion, lluviaPrevia(item), tipo(item)]));
        if (mapa && firma !== firmaMapa) {
            mapa.getSource(capa).setData({ type: 'FeatureCollection', features: estaciones.map(estacion => ({
                type: 'Feature', geometry: { type: 'Point', coordinates: [estacion.lon, estacion.lat] },
                properties: { codigo: estacion.codigo, region: estacion.region, tipo: tipo(estacion) },
            })) });
            firmaMapa = firma;
        }
        const texto = !datos ? 'Consultando estaciones…'
            : !datos.disponible && !estaciones.length ? 'La fuente no entregó observaciones recientes. Vuelve a consultar en unos minutos.'
                : !visibles.length ? 'Sin observaciones de aeropuertos para la región elegida. Cambia a Todo el Perú para consultar la cobertura.'
                    : (datos.desactualizado ? 'Última consulta disponible · ' : 'Fuente consultada · ') + momento(datos.consultado_en) + ' (hora de Perú).';
        if (estado.textContent !== texto) estado.textContent = texto;
        const firmaRegional = region + firma;
        if (firmaRegional === firmaLista) return;
        const enfocado = lista.contains(document.activeElement) ? document.activeElement.dataset.estacion : null;
        firmaLista = firmaRegional;
        lista.replaceChildren(...visibles.map(estacion => {
            const item = nodo('li', '');
            const accion = nodo('button', '');
            const indicador = nodo('i', '');
            const tipoEstacion = tipo(estacion);
            indicador.style.backgroundColor = escalaObservada[tipoEstacion][0];
            indicador.setAttribute('aria-hidden', 'true');
            const contenido = nodo('span', '');
            contenido.append(nodo('strong', estacion.nombre), nodo('small', estacion.condicion + ' · ' + momento(estacion.observado_en)
                + (tipoEstacion === 3 ? ' · observación antigua' : '')));
            const lluvia = lluviaPrevia(estacion);
            if (lluvia) contenido.append(nodo('small', 'Última lluvia reportada · ' + lluvia));
            accion.type = 'button';
            accion.dataset.estacion = estacion.codigo;
            accion.title = 'Centrar el mapa en ' + estacion.nombre;
            accion.append(indicador, contenido);
            accion.addEventListener('click', () => mapa?.easeTo({
                center: [estacion.lon, estacion.lat], zoom: Math.max(mapa.getZoom(), 10),
                duration: reducir.matches ? 0 : 420,
            }));
            item.append(accion);
            return item;
        }));
        if (enfocado) [...lista.querySelectorAll('button')].find(boton => boton.dataset.estacion === enfocado)?.focus({ preventScroll: true });
    }

    function actualizar(forzar = false, comprobarRenovacion = true) {
        if (consulta) return consulta;
        if (!forzar && Date.now() - solicitadoEn < intervalo) return;
        solicitadoEn = Date.now();
        botonActualizar.disabled = true;
        consulta = pedir(visor.dataset.lluviaObservada, { signal: AbortSignal.timeout(10_000) })
            .then(resultado => {
                datos = resultado;
                if (comprobarRenovacion && resultado.disponible && resultado.desactualizado) {
                    setTimeout(() => { if (!document.hidden) actualizar(true, false); }, 6_000);
                }
            })
            .catch(() => { datos = datos ? { ...datos, desactualizado: true } : { disponible: false }; })
            .finally(() => {
                consulta = null;
                botonActualizar.disabled = false;
                dibujar();
            });
        return consulta;
    }

    function mostrar(visible, codigo = region) {
        panel.hidden = !visible;
        region = codigo;
        filtrarMapa();
        dibujar();
        if (visible) actualizar();
    }

    function abrirPunto(punto) {
        if (panel.hidden || !mapa) return false;
        const resultado = mapa.queryRenderedFeatures(punto, { layers: [capa] })[0];
        const boton = resultado && [...lista.querySelectorAll('button')].find(item => item.dataset.estacion === resultado.properties.codigo);
        if (!boton) return false;
        boton.focus({ preventScroll: true });
        boton.scrollIntoView({ block: 'nearest' });
        return true;
    }

    botonActualizar.addEventListener('click', () => actualizar(true));
    setTimeout(() => { if (!document.hidden) actualizar(); }, 750);
    setInterval(() => { if (!document.hidden) actualizar(); }, intervalo);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) actualizar(); });
    return { conectar, mostrar, abrirPunto };
}
