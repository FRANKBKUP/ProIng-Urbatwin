(() => {
    const dialogo = document.getElementById('guia-panel');
    const bienvenida = document.getElementById('guia-bienvenida');
    const botonGuia = document.getElementById('guia-abrir');
    if (!dialogo || !bienvenida || !botonGuia) return;

    const { guiaRuta, usuarioTema } = document.documentElement.dataset;
    const titulo = document.getElementById('guia-titulo');
    const avance = document.getElementById('guia-avance');
    const progreso = document.getElementById('guia-progreso');
    const pasoTitulo = document.getElementById('guia-paso-titulo');
    const pasoDetalle = document.getElementById('guia-paso-detalle');
    const probar = document.getElementById('guia-probar');
    const anterior = document.getElementById('guia-anterior');
    const siguiente = document.getElementById('guia-siguiente');
    const acompanamiento = document.getElementById('guia-acompanamiento');
    const mensaje = document.getElementById('guia-acompanamiento-texto');
    const continuar = document.getElementById('guia-continuar');
    const barra = botonGuia.closest('.workbar');
    let botonOrigen, temaActual, paso, proximaAccion, destacado;

    const temas = {
        panel: {
            titulo: 'Panel territorial',
            avisos: [
                ['Empieza por el visor', 'Abre el visor para filtrar incidentes por región, explorar lluvias y consultar el histórico.'],
                ['Revisa el período', 'Las tarjetas indican qué datos están disponibles para el lugar y el período que muestran.'],
                ['Guarda tus lugares', 'En el visor puedes seleccionar un punto y guardarlo para volver a consultarlo.'],
            ],
        },
        visor: {
            titulo: 'Explorar el visor',
            avisos: [
                ['Encuentra una localidad', 'Busca una región, provincia o distrito. También puedes tocar el mapa para consultar el territorio bajo el cursor.',
                    { etiqueta: 'Probar la búsqueda', abrir: '[data-observatorio="actualidad"]', foco: '#geo-buscar-ambito', desplegar: true,
                        aviso: 'Escribe el nombre de un distrito, por ejemplo Castilla, y elige una coincidencia.' }],
                ['Consulta cuánto llovió', 'Los acumulados indican la lluvia de un intervalo en milímetros. Un milímetro equivale a un litro por metro cuadrado.',
                    { etiqueta: 'Ver lluvia acumulada', abrir: '#geo-lluvia-acumulada-abrir', foco: '#geo-lluvia-acumulados, #geo-lluvia-dialogo-titulo',
                        aviso: 'Revisa la localidad, el intervalo y la fuente junto al gráfico.' }],
                ['Revisa las próximas horas', 'El pronóstico muestra lluvia prevista y las señales de tormenta disponibles para la localidad elegida.',
                    { etiqueta: 'Abrir pronóstico', abrir: '#geo-pronostico-abrir', foco: '#geo-pronostico-region, #geo-lluvia-dialogo-titulo',
                        aviso: 'Comprueba la localidad y la hora antes de comparar el pronóstico.' }],
                ['Explora las zonas con aniegos', 'Consulta los puntos críticos de Piura y revisa qué vías tienen afectaciones documentadas.',
                    { etiqueta: 'Abrir aniegos y accesos', abrir: '#geo-aniegos-abrir', foco: '#geo-aniegos-titulo, #geo-aniegos-abrir',
                        aviso: 'Cada referencia indica si proviene de un estudio de riesgo o de un reporte de afectación.' }],
                ['Lee reportes y fotos', 'En los reportes recientes, usa los filtros y abre una tarjeta para consultar sus fuentes.',
                    { etiqueta: 'Ver reportes recientes', abrir: '[data-observatorio="actualidad"]', foco: '#geo-region',
                        aviso: 'Elige una región y abre un reporte para ver la información disponible.' }],
            ],
        },
        reportes: {
            titulo: 'Reportes recientes',
            avisos: [
                ['Elige qué buscar', 'Filtra por región, fecha y tipo de reporte. Usa Limpiar filtros para volver al listado general.'],
                ['Localiza el incidente', 'Selecciona un reporte y usa Ver en el mapa para ubicar el ámbito que indica la fuente.'],
                ['Comprueba la fecha', 'Lee el corte y la fuente antes de interpretar una afectación como vigente.'],
            ],
        },
        capas: {
            titulo: 'Leer el mapa de lluvias',
            avisos: [
                ['Lluvia satelital', 'El color representa intensidad estimada en milímetros por hora. Usa la leyenda para comparar zonas.'],
                ['Agua superficial', 'La leyenda distingue agua habitual, detección de inundación y cobertura insuficiente.',
                    { etiqueta: 'Ver agua superficial', abrir: '[data-lluvia-modo="inundacion"]', foco: '#geo-tiempo-leyenda-titulo',
                        aviso: 'Observa los colores de la leyenda y confirma la fecha de la imagen.' }],
                ['Fecha en el mapa', 'El deslizador cambia la imagen visible. Abre Opacidad y fuentes para consultar su origen o ajustar el color.',
                    { etiqueta: 'Ir al selector de fecha', foco: '#geo-hora', aviso: 'Mueve el deslizador o usa las flechas del teclado.' }],
            ],
        },
        historico: {
            titulo: 'Consultar el histórico',
            avisos: [
                ['Selecciona un episodio', 'El selector cambia el período y las fuentes de la ficha histórica.'],
                ['Consulta la evidencia', 'Abre los mapas e informes asociados al episodio. Cada fuente describe su ámbito y fecha.'],
            ],
        },
        ficha: {
            titulo: 'Entender la ficha de la zona',
            avisos: [
                ['Ubica el punto', 'El nombre y el distrito corresponden al punto seleccionado en el mapa.'],
                ['Consulta las noticias', 'En Reportes, fotos y noticias puedes leer los datos disponibles y abrir el enlace de la fuente.',
                    { etiqueta: 'Ir a noticias y fotos', foco: '#geo-ficha-evidencia', aviso: 'Cada tarjeta muestra la fecha y un enlace a la fuente original.' }],
                ['Lee el período y la cobertura', 'Revisa la fecha de cada fuente. La disponibilidad varía según la zona y el período.'],
            ],
        },
        pronostico: {
            titulo: 'Interpretar el pronóstico',
            avisos: [
                ['Ubicación de referencia', 'El pronóstico corresponde a la localidad indicada.'],
                ['Precipitación estimada', 'Los valores describen lo previsto para cada hora o día. La fecha de consulta aparece junto a la fuente.'],
            ],
        },
        lugares: {
            titulo: 'Lugares y grupos',
            avisos: [
                ['Guarda un lugar', 'Selecciona un punto en el visor y usa Guardar punto para añadirlo a tus lugares.'],
                ['Organiza tus lugares', 'Desde esta pantalla puedes cambiar el nombre de un lugar o gestionar con qué grupo lo compartes.'],
            ],
        },
        perfil: {
            titulo: 'Mi perfil',
            avisos: [
                ['Datos y foto', 'Revisa cómo aparece tu perfil y actualiza los campos que necesitas.'],
                ['Privacidad en el mapa', 'Revisa si compartes tu región y guarda tus preferencias.'],
            ],
        },
        analisis: {
            titulo: 'Análisis y reportes',
            avisos: [
                ['Define la consulta', 'Elige el lugar y el período de los datos que necesitas revisar.'],
                ['Lee las unidades y fuentes', 'El informe muestra los valores y las fuentes utilizadas para el análisis.'],
            ],
        },
        catalogo: {
            titulo: 'Catálogo geoespacial',
            avisos: [
                ['Revisa la cobertura', 'Consulta la descripción, la fuente y el estado de cada capa antes de usarla.'],
                ['Consulta las versiones', 'Abre la ficha de una capa para ver sus versiones y sus datos asociados.'],
            ],
        },
        administracion: {
            titulo: 'Administración',
            avisos: [
                ['Consulta lo disponible', 'El menú muestra las secciones a las que tiene acceso tu cuenta.'],
                ['Revisa el cambio', 'Verifica los datos y el acceso asignado antes de guardar.'],
            ],
        },
    };

    function contextoActual() {
        if (guiaRuta === 'geo.portal') {
            if (document.querySelector('#geo-ficha-dialogo[open]')) return 'ficha';
            if (document.querySelector('#geo-lluvia-dialogo[open]')) return 'pronostico';
            if (document.querySelector('#geo-tiempo:not([hidden])')) return 'capas';
            const historico = document.getElementById('geo-historico');
            if (historico && !historico.hidden && !historico.closest('[inert]')) return 'historico';
            return 'visor';
        }
        if (guiaRuta?.startsWith('geo.pronostico')) return 'pronostico';
        if (guiaRuta?.startsWith('geo.lugares')) return 'lugares';
        if (guiaRuta?.startsWith('geo.perfil')) return 'perfil';
        if (guiaRuta?.startsWith('geo.reportes')) return 'analisis';
        if (guiaRuta?.startsWith('geo.catalogo')) return 'catalogo';
        if (guiaRuta?.startsWith('admin.') || guiaRuta?.startsWith('geo.superusuarios')) return 'administracion';
        return 'panel';
    }

    function estaVisible(elemento) {
        return elemento?.getClientRects().length > 0 && !elemento.closest('[hidden], [inert], dialog:not([open])');
    }

    function elegirFoco(selector) {
        for (const parte of selector.split(',')) {
            const elemento = document.querySelector(parte.trim());
            if (estaVisible(elemento) && !elemento.matches(':disabled')) return elemento;
        }
        return null;
    }

    function mostrarPaso(moverFoco = false) {
        const total = temaActual.avisos.length;
        const [encabezado, detalle, accion] = temaActual.avisos[paso];
        pasoTitulo.textContent = encabezado;
        pasoDetalle.textContent = detalle;
        avance.textContent = 'Paso ' + (paso + 1) + ' de ' + total;
        progreso.max = total;
        progreso.value = paso + 1;
        anterior.disabled = paso === 0;
        siguiente.textContent = paso + 1 === total ? 'Terminar' : 'Siguiente';
        probar.hidden = !accion || !elegirFoco(accion.abrir ?? accion.foco);
        probar.textContent = accion?.etiqueta ?? '';
        if (moverFoco) pasoTitulo.focus({ preventScroll: true });
    }

    function limpiarAcompanamiento() {
        acompanamiento.hidden = true;
        destacado?.classList.remove('guia-destacado');
        destacado = null;
    }

    function abrirGuia(contexto, origen, retomar = false) {
        if (dialogo.open) return;
        limpiarAcompanamiento();
        if (!retomar) {
            temaActual = Object.hasOwn(temas, contexto) ? temas[contexto] : temas[contextoActual()];
            paso = 0;
        }
        botonOrigen = origen;
        titulo.textContent = temaActual.titulo;
        mostrarPaso();
        dialogo.showModal();
        bienvenida.hidden = true;
        titulo.focus({ preventScroll: true });
    }

    function realizarAccion(accion) {
        const boton = accion.abrir ? elegirFoco(accion.abrir) : null;
        const dialogoAnterior = document.querySelector('dialog[open]');
        if (boton && dialogoAnterior && !dialogoAnterior.contains(boton)) {
            dialogoAnterior.addEventListener('close', () => realizarAccion(accion), { once: true });
            dialogoAnterior.close();
            return;
        }
        if (boton && boton.getAttribute('aria-expanded') !== 'true') boton.click();
        const primerDestino = document.querySelector(accion.foco);
        if (accion.desplegar && primerDestino) {
            const desplegable = primerDestino.closest('details');
            if (desplegable) desplegable.open = true;
        }
        const destino = elegirFoco(accion.foco) ?? boton;
        if (!destino) {
            botonGuia.focus();
            return;
        }
        const ultimoPaso = paso + 1 === temaActual.avisos.length;
        const panelAbierto = destino.closest('dialog[open]');
        const cabecera = panelAbierto?.querySelector('header');
        if (cabecera) cabecera.after(acompanamiento);
        else (panelAbierto ?? barra).append(acompanamiento);

        mensaje.textContent = accion.aviso;
        continuar.textContent = ultimoPaso ? 'Terminar guía' : 'Continuar guía';
        acompanamiento.hidden = false;
        destacado = destino;
        destacado.classList.add('guia-destacado');
        if (!destino.matches('button, a, input, select, textarea, [tabindex]')) destino.tabIndex = -1;
        destino.focus();
        panelAbierto?.addEventListener('close', () => {
            if (panelAbierto.contains(acompanamiento)) barra.append(acompanamiento);
        }, { once: true });
    }

    anterior.addEventListener('click', () => {
        paso -= 1;
        mostrarPaso(true);
    });
    siguiente.addEventListener('click', () => {
        if (paso + 1 === temaActual.avisos.length) dialogo.close();
        else {
            paso += 1;
            mostrarPaso(true);
        }
    });
    probar.addEventListener('click', () => {
        proximaAccion = temaActual.avisos[paso][2];
        dialogo.close();
    });
    document.getElementById('guia-finalizar').addEventListener('click', () => {
        const destino = destacado;
        limpiarAcompanamiento();
        (estaVisible(destino) ? destino : botonGuia).focus({ preventScroll: true });
    });
    continuar.addEventListener('click', () => {
        if (paso + 1 === temaActual.avisos.length) {
            const destino = destacado;
            limpiarAcompanamiento();
            (estaVisible(destino) ? destino : botonGuia).focus({ preventScroll: true });
        } else {
            paso += 1;
            abrirGuia('', estaVisible(destacado) ? destacado : botonGuia, true);
        }
    });

    document.addEventListener('click', evento => {
        const boton = evento.target.closest('button[data-guia-contexto]');
        if (boton) abrirGuia(boton.dataset.guiaContexto, boton);
    });
    dialogo.addEventListener('close', () => {
        if (proximaAccion) {
            const accion = proximaAccion;
            proximaAccion = null;
            realizarAccion(accion);
            return;
        }
        (estaVisible(botonOrigen) ? botonOrigen : botonGuia).focus({ preventScroll: true });
    });
    document.getElementById('guia-omitir').addEventListener('click', () => {
        bienvenida.hidden = true;
        botonGuia.focus({ preventScroll: true });
    });

    if (usuarioTema) {
        try {
            const clave = 'urbantwin:guia-v1:' + usuarioTema;
            if (!localStorage.getItem(clave)) {
                localStorage.setItem(clave, 'vista');
                bienvenida.hidden = false;
            }
        } catch {
            // La guía manual sigue disponible cuando el navegador bloquea el almacenamiento.
        }
    }
})();
