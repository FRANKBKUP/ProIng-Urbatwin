import { boton, enlace, fechaPeru, mensaje, nodo, escribir } from './geo-ciudadania-dom.js';

const avisosSenamhi = 'https://www.senamhi.gob.pe/?p=aviso-meteorologico';

export function iniciarMiZona(visor, pedir, seleccionar, fijarZona, verZona) {
    const el = id => visor.querySelector('#geo-' + id);
    const dialogo = el('mi-zona');
    if (!dialogo) return;
    const url = visor.dataset.miZona;
    const buscar = el('zona-buscar');
    const guardar = el('zona-guardar');
    const resultados = el('zona-resultados');
    const resumen = el('zona-resumen');
    const estado = el('zona-estado');
    const prevencion = el('zona-prevencion');
    const insignia = el('zona-insignia');
    const confirmarEliminar = el('zona-eliminar-confirmar');
    let punto, evaluacion, guardada;
    let listaCargada = false;
    let consulta;
    let ultimo = 0;
    let revision = 0;
    let mapaActivo = false;

    el('mi-zona-abrir').addEventListener('click', () => {
        const region = el('region').value;
        if (!buscar.elements.departamento.value && region) buscar.elements.departamento.value = region;
        if (!dialogo.open) dialogo.showModal();
        ultimaConsulta();
    });
    el('zona-actualizar').addEventListener('click', () => ultimaConsulta(true));
    el('zona-ver-mapa').addEventListener('click', () => {
        if (!punto) return;
        if (fijarZona(punto, evaluacion)) {
            mapaActivo = true;
            dialogo.close();
            verZona(punto, evaluacion);
        } else estado.textContent = 'El mapa no está disponible. Puedes leer la evaluación en este panel.';
    });
    el('zona-ubicar').addEventListener('click', () => {
        if (punto) fijarZona(punto, null);
        if (!seleccionar(dialogo, {
            limite: 1, indicacion: 'Toca la calle o el entorno de tu dirección.', puntos: [],
            alTerminar: ([[longitud, latitud]]) => elegir({ longitud, latitud,
                nombre: buscar.elements.referencia.value.trim() }),
        })) estado.textContent = 'El mapa no está disponible. Busca una referencia pública para continuar.';
    });
    el('zona-eliminar').addEventListener('click', () => {
        confirmarEliminar.hidden = false;
        el('zona-eliminar-no').focus();
    });
    el('zona-eliminar-no').addEventListener('click', () => {
        confirmarEliminar.hidden = true;
        el('zona-eliminar').focus();
    });
    el('zona-eliminar-si').addEventListener('click', eliminar);
    dialogo.addEventListener('close', () => { confirmarEliminar.hidden = true; });

    buscar.addEventListener('submit', async evento => {
        evento.preventDefault();
        const botonBuscar = evento.submitter;
        botonBuscar.disabled = true;
        resultados.replaceChildren();
        estado.textContent = 'Buscando calles y referencias públicas…';
        try {
            const valores = Object.fromEntries(new FormData(buscar));
            const datos = await escribir(pedir, url + '/buscar', 'POST', valores);
            for (const item of datos.resultados) {
                const fila = nodo('li', null, 'geo-via-item');
                fila.append(boton(item.nombre, () => elegir(item)));
                resultados.append(fila);
            }
            estado.textContent = datos.resultados.length
                ? 'Selecciona la referencia que corresponda. Puedes ajustar la ubicación en el mapa.'
                : 'La búsqueda no devolvió referencias. Prueba con el distrito o usa Ubicar en el mapa.';
        } catch (error) {
            estado.textContent = mensaje(error, 'El buscador no respondió. Puedes ubicar la dirección en el mapa.');
        } finally {
            botonBuscar.disabled = false;
        }
    });

    guardar.addEventListener('submit', async evento => {
        evento.preventDefault();
        if (!punto) return;
        const accion = evento.submitter;
        accion.disabled = true;
        const control = ++revision;
        estado.textContent = 'Guardando tu dirección privada…';
        try {
            const datos = await escribir(pedir, url, 'PUT', {
                direccion: guardar.elements.direccion.value, longitud: punto.longitud, latitud: punto.latitud,
            });
            guardada = datos.zona;
            if (control === revision) aplicar(datos);
            actualizarInsignia(datos.evaluacion);
            estado.textContent = 'Dirección guardada en tu cuenta.';
        } catch (error) {
            estado.textContent = mensaje(error, 'No se pudo guardar tu dirección.');
        } finally {
            accion.disabled = false;
        }
    });

    async function elegir(item) {
        const { longitud, latitud } = item;
        if (!Number.isFinite(Number(longitud)) || !Number.isFinite(Number(latitud))) return;
        punto = { longitud: Number(longitud), latitud: Number(latitud) };
        guardar.elements.direccion.value = (item.nombre || guardar.elements.direccion.value).slice(0, 180);
        guardar.hidden = false;
        resultados.replaceChildren();
        estado.textContent = 'Cruzando el distrito con avisos y capas de referencia…';
        resumen.hidden = true;
        evaluacion = null;
        const control = ++revision;
        try {
            const datos = await escribir(pedir, url + '/evaluar', 'POST', punto);
            if (control !== revision) return;
            evaluacion = datos;
            renderizar();
            estado.textContent = 'Revisa la ubicación antes de guardarla.';
        } catch (error) {
            if (control === revision) estado.textContent = mensaje(error, 'La evaluación está temporalmente indisponible. Puedes guardar la dirección y consultar más tarde.');
        }
    }

    async function ultimaConsulta(forzar = false, silenciosa = false) {
        if (consulta || (listaCargada && !forzar && Date.now() - ultimo < 300_000)) return;
        if (forzar && !silenciosa) estado.textContent = 'Actualizando avisos de tu dirección guardada…';
        const control = revision;
        consulta = pedir(url);
        try {
            const datos = await consulta;
            listaCargada = true;
            ultimo = Date.now();
            if (control === revision) {
                const vistaGuardada = guardada && punto?.longitud === guardada.longitud && punto?.latitud === guardada.latitud;
                guardada = datos.zona;
                actualizarInsignia(datos.evaluacion);
                if ((forzar && !silenciosa) || !punto) aplicar(datos);
                else if (vistaGuardada && datos.zona) {
                    evaluacion = datos.evaluacion;
                    renderizar();
                }
            }
            if (forzar && !silenciosa) estado.textContent = 'Consulta actualizada.';
        } catch (error) {
            if (dialogo.open) estado.textContent = mensaje(error, 'No se pudo consultar tu dirección guardada.');
        } finally {
            consulta = null;
        }
    }

    function aplicar(datos) {
        punto = datos.zona;
        evaluacion = datos.evaluacion;
        guardar.hidden = !punto;
        el('zona-acciones').hidden = !guardada;
        if (punto) guardar.elements.direccion.value = punto.direccion;
        renderizar();
    }

    function actualizarInsignia(datos) {
        const total = datos?.avisos?.length ?? 0;
        insignia.hidden = !total;
        insignia.textContent = total === 1 ? 'Aviso vigente' : total + ' avisos vigentes';
        el('mi-zona-abrir').classList.toggle('geo-zona-alerta', total > 0);
    }

    function tarjeta(titulo, texto) {
        const item = nodo('article', null, 'geo-zona-ficha');
        item.append(nodo('h3', titulo), nodo('p', texto));
        return item;
    }

    function renderizar() {
        resumen.replaceChildren();
        resumen.hidden = !evaluacion;
        if (!evaluacion) return;
        const { territorio, riesgo, avisos, avisos_estado: estadoAviso, evaluado_en: corte } = evaluacion;
        const nombres = [...new Set([territorio?.distrito, territorio?.provincia, territorio?.region].filter(Boolean))];
        const instante = fechaPeru(corte);
        resumen.append(tarjeta(nombres.join(' · ') || 'Ubicación de referencia', instante ? 'Consultado el ' + instante + ' · hora de Perú' : 'Consulta territorial'));
        for (const aviso of avisos ?? []) {
            const texto = [aviso.ambito, aviso.nivel ? 'Nivel ' + aviso.nivel : '', aviso.hasta ? 'Vigente hasta ' + fechaPeru(aviso.hasta) : '']
                .filter(Boolean).join(' · ');
            const item = tarjeta(aviso.titulo, texto);
            if (typeof aviso.coincide_punto === 'boolean') item.append(nodo('p', aviso.coincide_punto
                ? 'La referencia se cruza con un sector del aviso de quebradas.'
                : 'Los sectores del aviso de quebradas están en otra parte del distrito.'));
            item.dataset.aviso = '';
            item.append(enlace(aviso.fuente ?? 'Fuente oficial', aviso.url));
            resumen.append(item);
        }
        if (!avisos?.length) {
            const texto = estadoAviso === 'fuente_no_disponible' ? 'La fuente no respondió. Revisa el portal oficial.'
                : estadoAviso === 'sin_cobertura' ? 'La ubicación está fuera de la cobertura identificada de avisos.'
                    : 'No se encontró un aviso vigente asociado a esta zona en la fuente consultada.';
            const item = tarjeta('Avisos de prevención', texto);
            item.append(enlace('Consultar avisos de SENAMHI', avisosSenamhi));
            resumen.append(item);
        }
        const exposicion = tarjeta('Escenario distrital de inundación', riesgo
            ? [riesgo.nivel, riesgo.periodo].filter(Boolean).join(' · ')
            : 'Esta ubicación no tiene una clasificación en la capa consultada.');
        exposicion.append(nodo('p', 'El nivel corresponde al distrito. La afectación de una vivienda depende del evento y de las condiciones locales.'));
        if (riesgo?.url) exposicion.append(enlace(riesgo.fuente ?? 'Consultar escenario de CENEPRED', riesgo.url));
        resumen.append(exposicion);
        if (avisos?.length) prevencion.open = true;
    }

    async function eliminar() {
        const accion = el('zona-eliminar-si');
        accion.disabled = true;
        try {
            await escribir(pedir, url, 'DELETE');
            revision++;
            guardada = null;
            aplicar({ zona: null, evaluacion: null });
            actualizarInsignia(null);
            if (mapaActivo) fijarZona(null);
            mapaActivo = false;
            estado.textContent = 'Dirección eliminada.';
            confirmarEliminar.hidden = true;
            buscar.elements.referencia.focus();
        } catch (error) {
            estado.textContent = mensaje(error, 'No se pudo eliminar la dirección.');
        } finally {
            accion.disabled = false;
        }
    }

    // Refresca los avisos de la cuenta mientras el visor está a la vista.
    setTimeout(() => ultimaConsulta(), 420);
    setInterval(() => { if (!document.hidden && guardada) ultimaConsulta(true, true); }, 5 * 60_000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) ultimaConsulta();
    });
}
