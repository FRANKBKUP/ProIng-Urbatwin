(() => {
    const dialogo = document.getElementById('guia-panel');
    const bienvenida = document.getElementById('guia-bienvenida');
    const botonGuia = document.getElementById('guia-abrir');
    if (!dialogo || !bienvenida || !botonGuia) return;

    const { guiaRuta, usuarioTema } = document.documentElement.dataset;
    const titulo = document.getElementById('guia-titulo');
    const pasos = document.getElementById('guia-pasos');
    let botonOrigen;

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
                ['Encuentra reportes', 'Abre Ver reportes recientes. Usa los filtros de región, fecha y tipo de incidente.'],
                ['Consulta el tiempo', 'Usa Ver mapa de lluvias para observar las capas satelitales o Pronóstico 24 h para consultar la estimación de una localidad.'],
                ['Abre una ficha', 'Selecciona un punto del mapa y abre su ficha para consultar el distrito, las capas y las fuentes.'],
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
                ['Agua superficial', 'La leyenda distingue agua habitual, detección de inundación y cobertura insuficiente.'],
                ['Fecha en el mapa', 'El deslizador cambia la imagen visible. Abre Opacidad y fuentes para consultar su origen o ajustar el color.'],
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
                ['Consulta las noticias', 'En Reportes, fotos y noticias puedes leer los datos disponibles y abrir el enlace de la fuente.'],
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

    function abrirGuia(contexto, origen) {
        if (dialogo.open) return;
        const tema = Object.hasOwn(temas, contexto) ? temas[contexto] : temas[contextoActual()];
        botonOrigen = origen;
        titulo.textContent = tema.titulo;
        pasos.replaceChildren(...tema.avisos.map(([encabezado, detalle]) => {
            const tarjeta = document.createElement('li');
            const rotulo = document.createElement('strong');
            const parrafo = document.createElement('p');
            rotulo.textContent = encabezado;
            parrafo.textContent = detalle;
            tarjeta.append(rotulo, parrafo);
            return tarjeta;
        }));
        dialogo.showModal();
        bienvenida.hidden = true;
        titulo.focus({ preventScroll: true });
    }

    document.addEventListener('click', evento => {
        const boton = evento.target.closest('button[data-guia-contexto]');
        if (boton) abrirGuia(boton.dataset.guiaContexto, boton);
    });
    dialogo.addEventListener('close', () => {
        const volverAlOrigen = botonOrigen?.isConnected && botonOrigen.getClientRects().length > 0;
        (volverAlOrigen ? botonOrigen : botonGuia).focus({ preventScroll: true });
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
