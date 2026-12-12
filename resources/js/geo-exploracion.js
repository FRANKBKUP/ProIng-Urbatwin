import { imagenes, incidentes, noticias } from './geo-evidencia.js';
import { mostrarDia, tarjetaNoticia } from './geo-noticias.js';
import { reportesDocumentados } from './geo-observatorio-datos.js';

function crear(etiqueta, texto, clase) {
    const elemento = document.createElement(etiqueta);
    if (texto !== undefined) elemento.textContent = texto;
    if (clase) elemento.className = clase;
    return elemento;
}

const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const nombrar = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function iniciarExploracion(visor, pedir, alElegirRegion, alElegirDistrito) {
    const el = id => visor.querySelector('#geo-' + id);
    const region = el('region');
    const provincia = el('provincia');
    const selectorDistrito = el('distrito');
    const ubicacion = el('ficha-ubicacion');
    const estado = el('ficha-estado');
    const dialogo = el('ficha-dialogo');
    const filtros = [...visor.querySelectorAll('[data-consulta-geo]')];
    const buscar = el('buscar-ambito');
    const sugerencias = el('sugerencias');
    const regiones = [...region.options].filter(opcion => opcion.value);
    const provincias = JSON.parse(document.getElementById('provincias-atlas').textContent);
    const ambitos = [
        ...regiones.map(opcion => ({ codigo: opcion.value, nombre: opcion.textContent.trim(), region: opcion.value, detalle: 'Región' })),
        ...provincias.map(p => ({ ...p, region: p.departamento, detalle: 'Provincia · ' + regiones.find(r => r.value === p.departamento)?.textContent.trim() })),
    ];
    const pronosticos = new Map();
    const pendientes = new Map();
    let ficha, ambito, consulta, meteorologia, objeto, distritoReferencia;
    let conectado = false;
    let busquedaPendiente;
    let partesOficiales = [];
    let estadoCobertura;
    let distritos = [];
    let cargaDistritos;
    let puntoReferencia;
    function renovarPronostico() {
        if (dialogo.open && !document.hidden && ambito && meteorologia
            && !el('ficha-pronostico').hidden) {
            cargarClima('pronostico', ambito, el('ficha-pronostico'), meteorologia.signal, true);
        }
    }
    setInterval(renovarPronostico, 5 * 60_000);
    document.addEventListener('visibilitychange', renovarPronostico);
    visor.addEventListener('observatorio:partes', evento => {
        partesOficiales = evento.detail;
        const cobertura = el('ficha-evidencia').querySelector('.geo-cobertura');
        if (cobertura && !cobertura.contains(document.activeElement)) mostrarCobertura(cobertura, contextoEvidencia());
    });

    visor.addEventListener('observatorio:cobertura', evento => {
        estadoCobertura = evento.detail.estado;
        const cobertura = el('ficha-evidencia').querySelector('.geo-cobertura');
        if (cobertura && !cobertura.contains(document.activeElement)) mostrarCobertura(cobertura, contextoEvidencia());
    });

    visor.addEventListener('observatorio:distrito', evento => seleccionarDistrito(evento.detail));

    function cargarDistritos() {
        cargaDistritos ??= pedir(visor.dataset.distritos).then(datos => {
            distritos = datos.distritos;
        }).catch(error => {
            cargaDistritos = null;
            throw error;
        });
        return cargaDistritos;
    }

    async function cargarOpcionesDistrito() {
        selectorDistrito.disabled = true;
        selectorDistrito.replaceChildren(new Option(region.value ? 'Cargando distritos…' : 'Elige una región', ''));
        if (!region.value) return;
        try {
            await cargarDistritos();
            const disponibles = distritos.filter(item => item.region === region.value
                && (!provincia.value || item.provinciaCodigo === provincia.value));
            selectorDistrito.replaceChildren(new Option(disponibles.length ? 'Todos los distritos' : 'Sin distritos en el catálogo', ''),
                ...disponibles.map(item => new Option(item.nombre, item.ubigeo)));
            selectorDistrito.disabled = !disponibles.length;
            if (disponibles.some(item => item.ubigeo === distritoReferencia?.ubigeo)) selectorDistrito.value = distritoReferencia.ubigeo;
        } catch {
            selectorDistrito.replaceChildren(new Option('Catálogo temporalmente no disponible', ''));
        }
    }

    function publicarSeleccion(zona, distrito, referencia) {
        const codigoDistrito = distrito?.ubigeo;
        const codigoProvincia = codigoDistrito?.slice(0, 4)
            ?? distritos.find(item => item.provinciaCodigo === ambito?.codigo)?.ubigeo.slice(0, 4);
        const codigoRegion = codigoProvincia?.slice(0, 2)
            ?? distritos.find(item => item.region === ambito?.region)?.ubigeo.slice(0, 2);
        visor.dispatchEvent(new CustomEvent('territorio:seleccion', { detail: {
            departamento: codigoRegion,
            provincia: codigoProvincia,
            distrito: codigoDistrito,
            regionCodigo: ficha?.departamento?.codigo ?? ambito?.region,
            provinciaCodigo: ficha?.provincia?.codigo ?? (ambito?.codigo !== ambito?.region ? ambito?.codigo : undefined),
            regionNombre: zona.region,
            provinciaNombre: zona.provincia,
            distritoNombre: zona.distrito,
            ...referencia,
        } }));
    }

    const url = (producto, codigo) => visor.dataset.lluvia.replace('__producto__', producto)
        .replace('__codigo__', encodeURIComponent(codigo));

    async function filtrar() {
        const texto = nombrar(buscar.value);
        sugerencias.replaceChildren();
        sugerencias.hidden = !texto;
        if (!texto) return;
        try { await cargarDistritos(); } catch { /* El buscador mantiene regiones y provincias. */ }
        if (nombrar(buscar.value) !== texto || !buscar.closest('.geo-localizar').contains(document.activeElement)) return;
        const opciones = [
            ...ambitos,
            ...distritos.map(item => ({ ...item, detalle: 'Distrito · ' + [item.provincia, item.departamento].filter(Boolean).join(', ') })),
        ].filter(item => nombrar(item.nombre).includes(texto) || item.ubigeo?.startsWith(texto))
            .sort((a, b) => Number(nombrar(b.nombre) === texto) - Number(nombrar(a.nombre) === texto)).slice(0, 8);
        for (const item of opciones) {
            const boton = crear('button');
            boton.type = 'button';
            boton.append(crear('strong', item.nombre), crear('small', item.detalle));
            boton.addEventListener('click', () => {
                buscar.value = item.nombre;
                if (conectado) {
                    aplicarBusqueda(item);
                } else {
                    busquedaPendiente = item;
                    if (item.ubigeo) elegirDistritoCatalogo(item);
                    else seleccionarAmbito(item.codigo, item.region);
                }
                buscar.focus();
                sugerencias.hidden = true;
            });
            const li = crear('li');
            li.append(boton);
            sugerencias.append(li);
        }
        if (!opciones.length) sugerencias.append(crear('li', 'No encontramos una región, provincia ni distrito.'));
    }
    buscar.addEventListener('input', filtrar);
    buscar.addEventListener('focus', filtrar);
    buscar.addEventListener('keydown', evento => {
        if (evento.key === 'ArrowDown') {
            const primero = sugerencias.querySelector('button');
            if (primero) {
                evento.preventDefault();
                primero.focus();
            }
        }
    });
    buscar.closest('.geo-localizar').addEventListener('focusout', evento => {
        if (!evento.currentTarget.contains(evento.relatedTarget)) sugerencias.hidden = true;
    });
    sugerencias.addEventListener('keydown', evento => {
        if (evento.key === 'Escape') { buscar.focus(); sugerencias.hidden = true; }
    });

    region.addEventListener('change', () => {
        seleccionarAmbito(region.value, region.value);
        cargarOpcionesDistrito();
    });
    provincia.addEventListener('change', () => {
        seleccionarAmbito(provincia.value || region.value, region.value);
        cargarOpcionesDistrito();
    });
    selectorDistrito.addEventListener('change', () => {
        const item = distritos.find(zona => zona.ubigeo === selectorDistrito.value);
        if (item) elegirDistritoCatalogo(item);
        else provincia.dispatchEvent(new Event('change'));
    });
    for (const filtro of filtros) filtro.addEventListener('change', mostrarFicha);

    function aplicarBusqueda(item) {
        if (item.ubigeo) {
            region.value = item.region ?? '';
            region.dispatchEvent(new CustomEvent('change', { detail: { encuadrar: false } }));
            if (item.provinciaCodigo) provincia.value = item.provinciaCodigo;
            elegirDistritoCatalogo(item);
            cargarOpcionesDistrito();
            return;
        }
        region.value = item.region;
        region.dispatchEvent(new Event('change'));
        if (item.codigo !== item.region) {
            provincia.value = item.codigo;
            provincia.dispatchEvent(new Event('change'));
        }
    }

    function conectar() {
        conectado = true;
        if (busquedaPendiente) {
            aplicarBusqueda(busquedaPendiente);
            busquedaPendiente = null;
        }
    }

    function seleccionarAmbito(codigo, departamento) {
        consulta?.abort();
        ficha = null;
        objeto = null;
        distritoReferencia = null;
        puntoReferencia = null;
        ambito = ambitos.find(item => item.codigo === codigo);
        const acceso = el('ver-punto');
        acceso.textContent = 'Ver ficha de la zona';
        acceso.hidden = !ambito;
        estado.textContent = '';
        alElegirRegion(departamento);
        mostrarFicha();
        publicarSeleccion(contextoEvidencia());
    }

    function elegirDistritoCatalogo(item) {
        seleccionarDistrito({ distrito: item.nombre, ubigeo: item.ubigeo, region: item.departamento,
            regionCodigo: item.region, provincia: item.provincia, provinciaCodigo: item.provinciaCodigo,
            lon: item.lon, lat: item.lat });
        alElegirDistrito(item);
        seleccionarPunto(item.lon, item.lat, null, distritoReferencia);
    }

    function seleccionarDistrito(distrito) {
        consulta?.abort();
        ficha = null;
        objeto = null;
        distritoReferencia = distrito;
        puntoReferencia = Number.isFinite(distrito.lon) ? { lon: distrito.lon, lat: distrito.lat } : null;
        const departamento = regiones.find(item => item.value === distrito.regionCodigo || nombrar(item.textContent) === nombrar(distrito.region));
        ambito = ambitos.find(item => item.region === departamento?.value && item.codigo !== item.region
            && distrito.provincia && nombrar(item.nombre) === nombrar(distrito.provincia))
            ?? ambitos.find(item => item.codigo === departamento?.value);
        const acceso = el('ver-punto');
        acceso.textContent = 'Ver ficha de ' + distrito.distrito;
        acceso.hidden = false;
        estado.textContent = '';
        mostrarFicha();
        publicarSeleccion(contextoEvidencia(), distrito, puntoReferencia);
    }

    async function seleccionarPunto(lon, lat, rasgo, distritoElegido = null) {
        consulta?.abort();
        const control = new AbortController();
        consulta = control;
        ficha = null;
        if (!distritoElegido) ambito = null;
        distritoReferencia = distritoElegido;
        puntoReferencia = { lon, lat };
        objeto = rasgo;
        const acceso = el('ver-punto');
        acceso.textContent = distritoElegido ? 'Ver ficha de ' + distritoElegido.distrito : 'Ver ficha del punto';
        acceso.hidden = false;
        meteorologia?.abort();
        ubicacion.textContent = numero.format(lat) + '°, ' + numero.format(lon) + '°';
        estado.textContent = 'Cruzando capas territoriales…';
        mostrarFicha();
        try {
            const resultado = await pedir(visor.dataset.ficha, { method: 'POST', signal: control.signal,
                body: JSON.stringify({ longitud: lon, latitud: lat }) });
            if (control.signal.aborted) return;
            ficha = resultado;
            ambito = ambitos.find(item => item.codigo === (ficha.provincia?.codigo || ficha.departamento?.codigo)) ?? ambito;
            const distrito = distritoElegido ?? ficha.capas.find(capa => capa.ubigeo);
            if (distrito?.distrito) acceso.textContent = 'Ver ficha de ' + distrito.distrito;
            estado.textContent = '';
            mostrarFicha();
            publicarSeleccion(contextoEvidencia(), distrito, puntoReferencia);
        } catch (error) {
            if (error.name !== 'AbortError') estado.textContent = 'No se pudo consultar el punto. Intenta seleccionarlo de nuevo.';
        }
    }

    function mostrarFicha() {
        meteorologia?.abort();
        const control = new AbortController();
        meteorologia = control;
        const distrito = distritoReferencia ?? ficha?.capas.find(capa => capa.distrito);
        const titulo = objeto?.titulo ?? ambito?.nombre ?? distritoReferencia?.region ?? (ficha ? 'Punto fuera de los límites disponibles' : puntoReferencia ? 'Punto seleccionado' : 'Elige una región, provincia o distrito.');
        ubicacion.textContent = [distrito?.distrito && distrito.distrito !== titulo ? distrito.distrito : null, titulo].filter(Boolean).join(' · ');

        for (const filtro of filtros) {
            const tipo = filtro.dataset.consultaGeo;
            const contenedor = el('ficha-' + tipo);
            contenedor.hidden = !filtro.checked;
            contenedor.replaceChildren();
            if (!filtro.checked) continue;

            if (tipo === 'territorio' && (ambito || ficha || objeto)) {
                const territorio = [distrito?.ubigeo ? 'UBIGEO ' + distrito.ubigeo : null, ambito?.detalle,
                    distrito?.km2 != null ? numero.format(distrito.km2) + ' km² en la capa distrital' : null].filter(Boolean);
                if (objeto) {
                    contenedor.append(crear('p', objeto.detalle + ' · ' + objeto.fuente, 'geo-ficha-contexto'));
                    if (objeto.url) contenedor.append(enlace('Ver fuente del elemento seleccionado', objeto.url));
                }
                contenedor.append(crear('p', territorio.join(' · ') || 'Sin identificación territorial para este punto.'));
            } else if (tipo === 'capas') {
                if (!ficha) {
                    contenedor.append(crear('p', 'Toca un punto del mapa para comparar las capas que lo cubren.'));
                } else {
                    contenedor.append(...ficha.capas.map(tarjetaCapa));
                    if (!ficha.capas.length) contenedor.append(crear('p', 'Aún no hay capas temáticas publicadas.'));
                }
            } else if (tipo === 'pronostico' || tipo === 'historico') {
                if (ambito) cargarClima(tipo, ambito, contenedor, control.signal);
                else contenedor.append(crear('p', 'Selecciona una región o provincia para consultar su punto de referencia.'));
            } else if (tipo === 'evidencia') {
                mostrarEvidencia(contenedor);
            }
        }
    }

    function tarjetaCapa(capa) {
        const tarjeta = crear('article', undefined, 'geo-ficha-tarjeta');
        const categoria = capa.categoria?.replace(/\bmm\b/g, 'milímetros');
        tarjeta.append(crear('strong', capa.titulo), crear('span', categoria || 'Sin cobertura en este punto'));
        const fuente = crear('a', capa.periodo + ' · Fuente');
        if (/^https:\/\//i.test(capa.ficha_url ?? '')) {
            fuente.href = capa.ficha_url;
            fuente.target = '_blank';
            fuente.rel = 'noopener noreferrer';
            tarjeta.append(fuente);
        } else {
            tarjeta.append(crear('small', capa.periodo));
        }
        return tarjeta;
    }

    async function cargarClima(tipo, lugar, contenedor, signal, conservar = false) {
        const clave = tipo + '/' + lugar.codigo;
        const guardado = pronosticos.get(clave);
        if (conservar && guardado?.vence > Date.now()) return;
        if (!conservar) contenedor.append(crear('p', tipo === 'historico' ? 'Consultando años completos…' : 'Consultando el pronóstico…'));
        try {
            let copia = pronosticos.get(clave);
            if (!copia || copia.vence < Date.now()) {
                if (!pendientes.has(clave)) {
                    pendientes.set(clave, pedir(url(tipo, lugar.codigo)).finally(() => pendientes.delete(clave)));
                }
                const datos = await pendientes.get(clave);
                copia = { datos, vence: Date.now() + (datos.desactualizado ? 60_000 : 5 * 60_000) };
                if (datos.disponible) pronosticos.set(clave, copia);
            }
            if (signal.aborted) return;
            const { datos } = copia;
            contenedor.replaceChildren();
            if (!datos.disponible) {
                mostrarReintento(contenedor, 'La fuente aún no devolvió datos para esta consulta.');
                return;
            }
            if (tipo === 'historico') mostrarAnual(contenedor, datos);
            else mostrarPronostico(contenedor, datos);
        } catch (error) {
            if (!signal.aborted && error.name !== 'AbortError') {
                mostrarReintento(contenedor, error.status === 429
                    ? 'Se alcanzó el límite de consultas meteorológicas. Intenta en un minuto.'
                    : 'La conexión con la fuente no respondió.');
            }
        }
    }

    function mostrarReintento(contenedor, texto) {
        const boton = crear('button', 'Volver a consultar', 'btn-sec');
        boton.type = 'button';
        boton.addEventListener('click', mostrarFicha);
        contenedor.replaceChildren(crear('p', texto), boton);
    }

    function mostrarPronostico(contenedor, datos) {
        contenedor.append(crear('h4', 'Pronóstico de 7 días'));
        const maximo = Math.max(0, ...datos.dias.map(dia => dia.mm));
        const total = datos.dias.reduce((suma, dia) => suma + dia.mm, 0);
        contenedor.append(tarjetas([
            [datos.dias.length + ' días', 'Con datos de pronóstico'],
            [litros(total), datos.dias.length < (datos.dias_esperados ?? 7) ? 'Suma de los días disponibles' : 'Precipitación total estimada'],
            [litros(maximo), 'Mayor cantidad en un día'],
        ]));
        const lista = crear('ul', undefined, 'geo-dias');
        for (const dia of datos.dias) {
            const fila = crear('li');
            const etiqueta = new Date(dia.fecha + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
            const barra = crear('span', undefined, 'geo-anual-barra');
            barra.setAttribute('aria-hidden', 'true');
            barra.style.setProperty('--anual', dia.mm / Math.max(1, maximo) * 100 + '%');
            fila.append(crear('span', etiqueta), barra, crear('strong', litros(dia.mm)),
                crear('small', dia.probabilidad == null ? 'Probabilidad s/d' : dia.probabilidad + ' % máx.'));
            lista.append(fila);
        }
        const horario = new Date(datos.consultado_en).toLocaleString('es-PE', { timeZone: 'America/Lima' });
        contenedor.append(lista, crear('small', (datos.desactualizado ? 'Última respuesta guardada. ' : '') +
            (datos.fuente ?? 'Open-Meteo') + ' · Estimación para un punto de ' + datos.lugar +
            ' · fuente consultada ' + horario + ' (Perú).'));
    }

    function mostrarAnual(contenedor, datos) {
        const grafico = crear('ul', undefined, 'geo-historico');
        const maximo = Math.max(1, ...datos.anios.map(anio => anio.mm ?? 0));
        for (const anio of datos.anios) {
            const fila = crear('li');
            const barra = crear('span', undefined, 'geo-anual-barra');
            barra.setAttribute('aria-hidden', 'true');
            barra.style.setProperty('--anual', (anio.mm ?? 0) / maximo * 100 + '%');
            fila.append(crear('strong', anio.anio), barra,
                crear('span', anio.mm == null ? anio.dias + '/' + anio.esperados + ' días' : litros(anio.mm)));
            grafico.append(fila);
        }
        const completos = datos.anios.filter(anio => anio.mm !== null);
        const media = completos.reduce((suma, anio) => suma + anio.mm, 0) / completos.length;
        contenedor.append(crear('h4', 'Precipitación por año'),
            tarjetas([[completos.length + ' años', 'Con cobertura completa'], [litros(media), 'Promedio anual']]), grafico,
            histograma(completos.map(anio => anio.mm)), crear('small',
            datos.fuente + ' · Acumulados en un punto de ' + datos.lugar + '. Los años incompletos se muestran sin total.'));
    }

    function litros(mm) {
        return numero.format(mm) + ' L/m²';
    }

    function tarjetas(metricas) {
        const caja = crear('div', undefined, 'geo-estadisticas');
        for (const [valor, leyenda] of metricas) {
            const tarjeta = crear('div');
            tarjeta.append(crear('strong', valor), crear('span', leyenda));
            caja.append(tarjeta);
        }
        return caja;
    }

    function histograma(valores) {
        const ancho = Math.max(10, Math.ceil(Math.max(...valores) / 50) * 10);
        const clases = Array.from({ length: 5 }, (_, i) => ({ desde: ancho * i, hasta: ancho * (i + 1), total: 0 }));
        for (const valor of valores) clases[Math.min(4, Math.floor(valor / ancho))].total++;
        const grupo = crear('div', undefined, 'geo-histograma');
        grupo.append(crear('h4', 'Distribución de años por cantidad de lluvia'));
        const lista = crear('ul');
        for (const clase of clases) {
            const fila = crear('li');
            const barra = crear('span', undefined, 'geo-anual-barra');
            barra.setAttribute('aria-hidden', 'true');
            barra.style.setProperty('--anual', clase.total / valores.length * 100 + '%');
            fila.append(crear('span', numero.format(clase.desde) + '–' + numero.format(clase.hasta) + ' L/m²'),
                barra, crear('strong', clase.total + (clase.total === 1 ? ' año' : ' años')));
            lista.append(fila);
        }
        grupo.append(lista);
        return grupo;
    }

    function enlace(texto, url) {
        const link = crear('a', texto);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
    }

    function contextoEvidencia() {
        const capa = ficha?.capas.find(item => item.distrito);
        const ubigeo = objeto?.ubigeo || distritoReferencia?.ubigeo || capa?.ubigeo;
        const referencia = incidentes.find(item => item.ubigeo === ubigeo);
        const regionSeleccionada = regiones.find(opcion => opcion.value === ambito?.region);
        return {
            ubigeo,
            distrito: distritoReferencia?.distrito ?? capa?.distrito ?? referencia?.distrito,
            provincia: ficha?.provincia?.nombre ?? referencia?.provincia ?? (ambito?.codigo !== ambito?.region ? ambito?.nombre : null),
            region: ficha?.departamento?.nombre ?? distritoReferencia?.region ?? regionSeleccionada?.textContent.trim(),
            regionCompleta: Boolean(ambito && ambito.codigo === ambito.region && !ficha && !ubigeo),
            referencia,
        };
    }

    function parteDeLaLocalidad(reporte, nivel, nombre) {
        if (!nombre || !reporte.soloParte) return false;
        const patron = new RegExp('\\b' + nivel + '\\s+de\\s+(.+?)(?:\\s*[–—,]|\\s+-\\s+|$)', 'i');
        const local = reporte.titulo.match(patron)?.[1];
        return Boolean(local && nombrar(local) === nombrar(nombre));
    }

    function mostrarCobertura(contenedor, zona) {
        if (!zona.region) {
            contenedor.replaceChildren(crear('p', 'Selecciona un punto o una región en el mapa para ver su cobertura.', 'geo-cobertura-aviso'));
            return;
        }
        const relacionados = [...reportesDocumentados, ...partesOficiales]
            .filter(item => item.region && nombrar(item.region) === nombrar(zona.region))
            .sort((a, b) => b.corte.localeCompare(a.corte));
        const mismaZona = reporte => {
            if (zona.regionCompleta) return true;
            if (zona.ubigeo || zona.distrito) {
                return reporte.distritos?.includes(zona.ubigeo) || parteDeLaLocalidad(reporte, 'distrito', zona.distrito);
            }
            return zona.provincia && ((reporte.provincia && nombrar(reporte.provincia) === nombrar(zona.provincia))
                || parteDeLaLocalidad(reporte, 'provincia', zona.provincia));
        };
        const locales = relacionados.filter(mismaZona);
        const nombre = zona.distrito ?? zona.provincia ?? zona.region;
        const resultado = document.createDocumentFragment();
        if (locales.length) {
            const noticias = crear('div', undefined, 'geo-reportajes');
            noticias.append(...locales.slice(0, 6).map(item => tarjetaNoticia(item, visor.dataset.img)));
            resultado.append(crear('h5', 'Cobertura de ' + nombre), noticias);
        } else {
            const mensaje = estadoCobertura === 'consultando' ? 'Consultando el archivo de COEN para esta ubicación…'
                : estadoCobertura === 'indisponible' ? 'El archivo de COEN no respondió. Puedes consultar las fuentes disponibles.'
                : 'Aún no encontramos un reporte publicado para esta ubicación.';
            resultado.append(crear('p', mensaje, 'geo-cobertura-aviso'));
        }
        if (!zona.regionCompleta && locales.length === 0 && relacionados.length) {
            const caja = crear('section', undefined, 'geo-cobertura-regional');
            caja.append(crear('h5', 'Reportes en la región ' + zona.region),
                crear('p', 'Estos reportes corresponden a otras zonas de la región.'));
            const lista = crear('ul');
            for (const item of relacionados.slice(0, 4)) {
                const li = crear('li');
                li.append(enlace(item.titulo, item.fuentes[0].url), crear('small', mostrarDia(item.corte.slice(0, 10))));
                lista.append(li);
            }
            caja.append(lista);
            resultado.append(caja);
        }
        if (!locales.length) {
            const archivo = new URL('https://portal.indeci.gob.pe/informe/reportes-preliminares-complementarios-emergencias/');
            archivo.searchParams.set('title', nombre);
            resultado.append(enlace('Buscar ' + nombre + ' en el archivo oficial de COEN', archivo.href));
        }
        contenedor.replaceChildren(resultado);
    }

    function mostrarEvidencia(contenedor) {
        const zona = contextoEvidencia();
        contenedor.append(crear('h4', 'Noticias y reportes'));
        const cobertura = crear('div', undefined, 'geo-cobertura');
        mostrarCobertura(cobertura, zona);
        contenedor.append(cobertura);
        if (!zona.region || nombrar(zona.region) !== 'piura') return;

        const filas = zona.referencia ? [zona.referencia] : !zona.ubigeo ? incidentes.filter(item => zona.regionCompleta
            || (zona.provincia && nombrar(item.provincia) === nombrar(zona.provincia))) : [];
        if (filas.length) {
            const partes = crear('details', undefined, 'geo-evidencia-archivo');
            partes.append(crear('summary', 'Informes anteriores de INDECI'), tablaIncidentes(filas));
            contenedor.append(partes);
        }
        const archivo = crear('details', undefined, 'geo-evidencia-archivo');
        archivo.append(crear('summary', 'Archivo satelital de Piura · 2017'));
        const galeria = crear('div', undefined, 'geo-evidencia-galeria');
        for (const foto of imagenes) {
            const link = enlace('', foto.url);
            const img = crear('img');
            img.src = visor.dataset.img + '/' + foto.archivo;
            img.alt = foto.nombre;
            img.loading = 'lazy';
            link.append(img, crear('strong', foto.nombre), crear('small', foto.fuente + ' · ' + foto.fecha));
            galeria.append(link);
        }
        const referencias = crear('ul', undefined, 'geo-evidencia-enlaces');
        for (const noticia of noticias) {
            const item = crear('li');
            item.append(enlace(noticia.titulo + ' · ' + noticia.fuente, noticia.url));
            referencias.append(item);
        }
        archivo.append(galeria, referencias);
        contenedor.append(archivo);
    }

    function tablaIncidentes(filas) {
        const caja = crear('div', undefined, 'geo-tabla-incidentes');
        caja.tabIndex = 0;
        caja.setAttribute('aria-label', 'Resultados de los informes de daños');
        const tabla = crear('table');
        tabla.append(crear('caption', 'Cifras por distrito y por informe · COEN–INDECI'));
        const cabecera = tabla.createTHead().insertRow();
        for (const nombre of ['Distrito', 'Corte', 'Afectadas', 'Fuente y fotos']) {
            const th = crear('th', nombre);
            th.scope = 'col';
            cabecera.append(th);
        }
        const cuerpo = tabla.createTBody();
        for (const dato of filas) {
            const fila = cuerpo.insertRow();
            fila.insertCell().textContent = dato.distrito;
            fila.insertCell().textContent = dato.fecha;
            fila.insertCell().textContent = numero.format(dato.personas) + ' personas';
            const fuente = fila.insertCell();
            fuente.append(enlace('Reporte', dato.url));
            if (dato.fotos) fuente.append(' · ', enlace('Fotos', dato.fotos));
        }
        caja.append(tabla);
        return caja;
    }

    mostrarFicha();

    return { conectar, seleccionarPunto };
}
