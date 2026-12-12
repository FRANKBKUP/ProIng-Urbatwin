@extends('layouts.app')
@section('titulo', 'Visor ciudadano')
@section('modo', 'modo-portal')

@section('barra-superior')
    <div class="geo-toolbar">
        <div>
            <h1>Visor de lluvias</h1>
            <p>Precipitación e impactos en Perú</p>
        </div>
    </div>
@endsection

@push('estilos')
    @vite('resources/js/geo.js')
@endpush

@section('contenido')
    <div class="geo-workspace" id="visor-geo" data-visitante="{{ $visorConCuenta ? '0' : '1' }}" data-vista="{{ $vistaAtlas }}" data-modo="{{ $vistaAtlas === 'huella' ? 'huella' : 'atlas' }}"
        data-limites="{{ route('geo.atlas.limites') }}" data-teselas="{{ url('/api/geo/atlas') }}"
        data-ficha="{{ route('geo.atlas.ficha') }}" data-lluvia="{{ route('geo.lluvia', ['producto' => '__producto__', 'codigo' => '__codigo__']) }}"
        data-distritos="{{ route('geo.atlas.distritos') }}" data-actualidad="{{ route('geo.actualidad') }}" data-distrito="{{ route('geo.atlas.distrito', ['ubigeo' => '__codigo__']) }}"
        data-huella="{{ asset('piura-huella-2017.geojson') }}" data-titicaca="{{ asset('lago-titicaca.geojson') }}" data-img="{{ asset('img') }}" data-depresiones="{{ asset('img/piura-depresiones.webp') }}"
        data-provincia="{{ route('geo.atlas.provincia', ['provincia' => '__codigo__']) }}" data-pronostico="{{ url('/api/geo/pronostico') }}"
        @if($visorConCuenta)
            data-equipo="{{ route('geo.atlas.equipo') }}" data-perfiles="{{ route('geo.perfil.mapa') }}"
            data-lugares="{{ route('geo.lugares.mapa') }}" data-guardar="{{ route('geo.lugares.guardar') }}"
        @endif
        data-vias-url="{{ route('geo.vias.mapa') }}" data-lluvia-observada="{{ route('geo.lluvia.observada') }}"
        @if($visorConCuenta)
            data-mi-zona="{{ route('geo.mi-zona.mostrar') }}"
            @if(auth()->user()->tieneRol('Administrador', 'Analista'))
                data-vias-revision="{{ route('geo.vias.revision') }}"
                data-vias-resolver="{{ route('geo.vias.resolver', ['reporte' => '__reporte__']) }}"
            @endif
        @endif
        data-lugar="{{ $lugar }}" data-grupo="{{ $grupo }}" data-satelite="{{ config('territorio.satelite_academico') ? '1' : '0' }}">
        <section class="geo-piura-resumen" aria-labelledby="geo-piura-titulo">
            <div class="geo-piura-ciudad">
                <h2 id="geo-piura-titulo">Piura y Castilla</h2>
                <p>Consulta las condiciones observadas y los puntos críticos de aniego.</p>
            </div>
            <button class="geo-piura-medicion geo-tiempo-observado-acceso" type="button" id="geo-piura-medicion" aria-controls="geo-tiempo" aria-expanded="false" disabled>
                <span class="geo-tiempo-observado-icono" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M4 15a4 4 0 1 1 1-7 6 6 0 0 1 11 2 3 3 0 1 1 1 5M8 18l-1 2m5-2-1 2m5-2-1 2"/></svg>
                </span>
                <span><strong id="geo-observada-piura-valor">Tiempo observado en Piura</strong><small id="geo-observada-piura-hora">Aeropuerto de Piura · NOAA</small></span>
                <svg class="geo-tiempo-observado-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            </button>
            <div class="geo-piura-acciones">
                <button type="button" class="btn-sec" id="geo-lluvia-acumulada-abrir" aria-haspopup="dialog">Lluvia acumulada</button>
                <button type="button" class="btn" id="geo-aniegos-abrir" aria-controls="geo-aniegos-panel" aria-expanded="false" disabled>Aniegos y accesos</button>
            </div>
        </section>
        <nav class="geo-rutas" aria-label="Acciones principales del visor">
            <button class="btn-sec" type="button" data-observatorio="actualidad" aria-pressed="true" aria-controls="geo-panel-lectura" aria-labelledby="geo-accion-actualidad" aria-describedby="geo-ayuda-actualidad">
                <span class="geo-ruta-icono"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/></svg></span>
                <span><strong id="geo-accion-actualidad">Ver reportes recientes</strong><small id="geo-ayuda-actualidad">Incidentes y noticias por zona</small></span>
            </button>
            <button class="btn-sec" type="button" data-observatorio="historico" aria-pressed="false" aria-controls="geo-panel-lectura" aria-labelledby="geo-accion-historico" aria-describedby="geo-ayuda-historico">
                <span class="geo-ruta-icono"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v5m8-5v5M4 11h16m-12 4h4m-4 3h6"/></svg></span>
                <span><strong id="geo-accion-historico">Explorar el histórico</strong><small id="geo-ayuda-historico">Episodios de años anteriores</small></span>
            </button>
            <button class="btn-sec" id="geo-lluvia-abrir" type="button" aria-controls="geo-tiempo" aria-expanded="false" aria-labelledby="geo-accion-lluvia" aria-describedby="geo-ayuda-lluvia" disabled>
                <span class="geo-ruta-icono"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15a4 4 0 1 1 1-7 6 6 0 0 1 11 2 3 3 0 1 1 1 5M8 18l-1 2m5-2-1 2m5-2-1 2"/></svg></span>
                <span><strong id="geo-accion-lluvia">Ver mapa de lluvias</strong><small id="geo-ayuda-lluvia">Cargando mapa…</small></span>
            </button>
            <button class="btn-sec" type="button" id="geo-acumulada-nacional" aria-haspopup="dialog" aria-labelledby="geo-accion-acumulada" aria-describedby="geo-ayuda-acumulada" disabled>
                <span class="geo-ruta-icono"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c-2.8 4.8-6 7.6-6 11a6 6 0 0 0 12 0c0-3.4-3.2-6.2-6-11ZM9 15a3 3 0 0 0 3 3"/></svg></span>
                <span><strong id="geo-accion-acumulada">Cuánto llovió</strong><small id="geo-ayuda-acumulada">Acumulado de 24 y 72 horas</small></span>
            </button>
            <button class="btn-sec" type="button" id="geo-pronostico-abrir" aria-haspopup="dialog" aria-labelledby="geo-accion-pronostico" aria-describedby="geo-ayuda-pronostico" disabled>
                <span class="geo-ruta-icono"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v15h16M7 15l4-4 4 1 5-6M16 6h4v4"/></svg></span>
                <span><strong id="geo-accion-pronostico">Pronóstico 24 h</strong><small id="geo-ayuda-pronostico">Elige una localidad</small></span>
            </button>
        </nav>
        @include('geo.ciudadania')
        <section class="geo-viewport" aria-label="Mapa interactivo">
            <div class="geo-map" id="mapa-geo"></div>
            <div class="geo-mapa-barra" aria-label="Herramientas principales">
                <button class="btn geo-accion-panel" id="geo-ampliar" type="button" aria-controls="geo-panel-lectura" aria-expanded="true">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></svg>
                    <span>Ocultar panel</span>
                </button>
                <button class="btn-sec" id="geo-pantalla" type="button" aria-pressed="false">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
                    <span>Ampliar mapa</span>
                </button>
            </div>
            <details class="geo-map-tools geo-ajustes">
                <summary>Mapa base y herramientas</summary>
                <div class="geo-ajustes-opciones">
                <label class="sr-only" for="geo-base">Mapa base</label>
                <select id="geo-base" disabled>
                    <option value="urbano">Cartografía</option>
                    @if(config('territorio.satelite_academico'))
                        <option value="satelite">Satélite Sentinel-2 · 2024</option>
                    @endif
                    <option value="ninguno">Solo capas</option>
                </select>
                <button class="btn-sec" id="geo-terreno" type="button" aria-pressed="false" disabled>Terreno 3D</button>
                <button class="btn-sec" id="geo-medir" type="button" aria-pressed="false" disabled>Medir</button>
                <button class="btn-sec" id="geo-centrar" type="button" disabled>Centrar mapa</button>
                </div>
            </details>
            <p id="geo-mapa-estado" class="geo-mapa-estado" role="status">Cargando mapa…</p>
            <p id="geo-ambito-reporte" class="geo-ambito-reporte" role="status" hidden></p>
            <p id="geo-regiones-reportes" class="geo-regiones-reportes" hidden><i aria-hidden="true"></i> Regiones con reportes en el filtro actual</p>
            <button type="button" class="btn geo-boton-punto" id="geo-ver-punto" aria-haspopup="dialog" hidden>Ver ficha del punto</button>
            <div class="geo-civico-mapa" id="geo-ciudadania-mapa" hidden>
                <p id="geo-ciudadania-instruccion" role="status"></p>
                <button class="btn-sec" type="button" id="geo-ciudadania-deshacer">Deshacer punto</button>
                <button class="btn-sec" type="button" id="geo-ciudadania-cancelar">Cancelar selección</button>
                <button class="btn" type="button" id="geo-ciudadania-terminar">Usar ubicación</button>
            </div>
            <aside id="geo-zona-mapa-nota" class="geo-zona-mapa-nota" hidden>
                <p id="geo-zona-mapa-texto"></p>
                <p id="geo-zona-mapa-quebradas" hidden>Ámbar · sectores con aviso de quebradas</p>
                <button type="button" class="btn-sec" id="geo-zona-ocultar-mapa">Ocultar mi zona</button>
            </aside>
            <p id="geo-medida" class="geo-medida" role="status" hidden></p>
            <div class="geo-legend geo-legend-huella" aria-label="Leyenda de huellas">
                <strong>Extensión del evento seleccionado</strong>
                <span><i class="geo-muestra peligro"></i><span id="geo-leyenda-peligro">Huella de inundación</span></span>
                <span><i class="geo-muestra cobertura"></i>Área analizada</span>
            </div>
            <div id="geo-atlas-leyenda" class="geo-legend geo-legend-atlas" aria-label="Leyenda de la capa"></div>
            <aside class="geo-lectura-mapa" id="geo-lluvia-lectura-mapa" aria-label="Capa meteorológica visible" hidden>
                <strong id="geo-lluvia-lectura-titulo"></strong>
                <span id="geo-lluvia-lectura-corte"></span>
            </aside>

        </section>

        <section class="geo-tiempo" id="geo-tiempo" aria-labelledby="geo-tiempo-titulo" hidden>
            <header class="geo-tiempo-cabecera">
                <div>
                    <p>Mapa de lluvias</p>
                    <h2 id="geo-tiempo-titulo" tabindex="-1">Precipitación satelital</h2>
                </div>
                <button type="button" class="btn-sec" id="geo-cerrar-tiempo" aria-label="Cerrar mapa de lluvias">Cerrar</button>
            </header>
            <div class="geo-tiempo-cuerpo">
                <div class="geo-tiempo-modos" role="group" aria-label="Capas meteorológicas">
                    <button type="button" class="btn-sec" data-lluvia-modo="observada" aria-pressed="false">Estaciones recientes</button>
                    <button type="button" class="btn-sec" data-lluvia-modo="satelite" aria-pressed="true">Lluvia satelital</button>
                    <button type="button" class="btn-sec" data-lluvia-modo="inundacion" aria-pressed="false">Agua superficial</button>
                    <button type="button" class="btn-sec" data-lluvia-modo="episodio" aria-pressed="false">Mediciones de Piura</button>
                </div>
                <p id="geo-tiempo-estado" role="status"></p>
                <p id="geo-tiempo-error-mapa" role="status" hidden></p>
                <button type="button" class="btn-sec" id="geo-intentar-tiempo" hidden>Volver a consultar</button>
                <section class="geo-estaciones-observadas" id="geo-estaciones-observadas" aria-labelledby="geo-estaciones-titulo" hidden>
                    <div class="geo-estaciones-cabecera">
                        <h3 id="geo-estaciones-titulo">Observaciones por estación</h3>
                        <button class="btn-sec" type="button" id="geo-estaciones-actualizar">Actualizar</button>
                    </div>
                    <p id="geo-estaciones-estado" role="status"></p>
                    <ol id="geo-estaciones-lista"></ol>
                    <a href="https://aviationweather.gov/data/metar/" target="_blank" rel="noopener noreferrer">Consultar fuente NOAA · METAR</a>
                </section>
                <section class="geo-tiempo-lectura" aria-labelledby="geo-tiempo-leyenda-titulo">
                    <h3 id="geo-tiempo-leyenda-titulo">Leyenda</h3>
                    <ul class="geo-tiempo-escala" id="geo-tiempo-escala"></ul>
                    <p class="geo-lluvia-unidad" id="geo-tiempo-unidad"></p>
                </section>
                <aside class="geo-ayuda-contextual" aria-label="Cómo interpretar esta capa">
                    <p id="geo-tiempo-interpretacion"></p>
                    <button class="btn-sec" type="button" data-guia-contexto="capas" aria-haspopup="dialog">Ayuda del mapa</button>
                </aside>
                <div class="geo-tiempo-controles" id="geo-tiempo-controles" hidden>
                    <div class="geo-tiempo-fecha">
                        <label for="geo-hora">Fecha en el mapa</label>
                        <output id="geo-hora-actual" for="geo-hora"></output>
                    </div>
                    <input aria-describedby="geo-hora-actual" id="geo-hora" type="range" min="0" max="0" value="0" step="1">
                    <div class="geo-tiempo-fotogramas">
                        <button type="button" class="btn-sec" id="geo-hora-anterior" aria-label="Fotograma anterior">Anterior</button>
                        <button type="button" class="btn-sec" id="geo-reproducir">Reproducir</button>
                        <button type="button" class="btn-sec" id="geo-hora-siguiente" aria-label="Fotograma siguiente">Siguiente</button>
                    </div>
                </div>
                <div class="geo-tiempo-ubicacion">
                    <label for="geo-lluvia-region">Región
                        <select id="geo-lluvia-region">
                            <option value="">Todo el Perú</option>
                            @foreach($departamentosAtlas as $departamento)
                                <option value="{{ $departamento->codigo }}">{{ $departamento->nombre }}</option>
                            @endforeach
                        </select>
                    </label>
                    <button type="button" class="btn-sec" id="geo-lluvia-ciudad">Centrar Piura</button>
                </div>
                <button type="button" class="btn-sec" id="geo-lluvia-datos" aria-haspopup="dialog" hidden>Ver datos y gráfico</button>
                <a id="geo-lluvia-boletin" href="#" target="_blank" rel="noopener noreferrer" hidden>Boletín de la medición</a>
                <details class="geo-tiempo-opciones">
                    <summary>Opacidad y fuentes</summary>
                    <label class="geo-tiempo-opacidad" for="geo-lluvia-opacidad">Opacidad <input type="range" id="geo-lluvia-opacidad" min="10" max="100" value="72"></label>
                    <div class="geo-lluvia-acciones">
                        <a id="geo-lluvia-fuente-mapa" href="#" target="_blank" rel="noopener noreferrer" hidden></a>
                        <a id="geo-lluvia-leyenda-nasa" href="#" target="_blank" rel="noopener noreferrer" hidden>Leyenda original de NASA</a>
                        <a href="https://portal.indeci.gob.pe/emergencias/" target="_blank" rel="noopener noreferrer">Reportes COEN</a>
                    </div>
                </details>
            </div>
        </section>

        <button class="geo-panel-fondo" id="geo-panel-fondo" type="button" aria-label="Cerrar explorador" tabindex="-1" hidden></button>
        <aside class="panel geo-panel" id="geo-panel-lectura" aria-labelledby="geo-panel-reporte-titulo">
            <div class="atlas-panel-cabecera">
                <h2 id="geo-panel-reporte-titulo" tabindex="-1">Actualidad</h2>
                <div class="geo-panel-acciones">
                    <button type="button" class="btn-sec" id="geo-cerrar-panel">Cerrar panel</button>
                </div>
            </div>
            <section class="geo-aniegos-panel" id="geo-aniegos-panel" aria-labelledby="geo-aniegos-titulo" hidden>
                <header class="geo-aniegos-cabecera">
                    <div><p>Piura · Castilla</p><h3 id="geo-aniegos-titulo" tabindex="-1">Aniegos y accesos</h3></div>
                    <button type="button" id="geo-aniegos-cerrar" class="btn-sec">Cerrar</button>
                </header>
                <label for="geo-aniegos-sector">Punto crítico municipal
                    <select id="geo-aniegos-sector"><option value="">Piura y Castilla</option></select>
                </label>
                <div class="geo-aniegos-capas">
                    <label class="geo-check"><input type="checkbox" id="geo-aniegos-relieve" checked> Depresiones del terreno</label>
                    <label class="geo-check"><input type="checkbox" id="geo-aniegos-puntos" checked> Puntos críticos oficiales</label>
                </div>
                <div id="geo-aniegos-leyenda" class="geo-aniegos-leyenda">
                    <h4>Desnivel estimado hasta la salida natural</h4>
                    <ul>
                        <li><i style="--muestra:#57b7d2"></i>0,8 a &lt;2 m</li>
                        <li><i style="--muestra:#1673b2"></i>2 a &lt;4 m</li>
                        <li><i style="--muestra:#3e3c90"></i>4 m o más</li>
                    </ul>
                    <p>Cálculo de depresiones con elevación Mapterhorn, a unos 38 m por celda. La presencia y profundidad del agua dependen de la lluvia, los drenes y el bombeo.</p>
                    <a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener noreferrer">Fuente del relieve</a>
                </div>
                <p id="geo-aniegos-estado" role="status"></p>
                <article class="geo-aniegos-evidencia">
                    <h4>Miraflores, Irazola y la UNP</h4>
                    <p>El plan municipal identifica el cruce de Cáceres con Irazola. Contraloría documentó deficiencias de drenaje en el campus de la UNP.</p>
                    <a href="https://sigrid.cenepred.gob.pe/sigridv3/storage/biblioteca/17408_plan-de-prevencion-y-reduccion-del-riesgo-de-desastres-frente-a-peligros-de-origen-natural-2023-2030.pdf#page=120" target="_blank" rel="noopener noreferrer">Mapa municipal de cuencas ciegas</a>
                    <a href="https://apps8.contraloria.gob.pe/SPIC/srvDownload/ViewPDF?CRES_CODIGO=2026CSI020300014&amp;TIPOARCHIVO=ADJUNTO#page=24" target="_blank" rel="noopener noreferrer">Informe de Contraloría</a>
                </article>
                <article class="geo-aniegos-evidencia">
                    <h4>Estado de las vías</h4>
                    <p>En Irazola hubo aniegos reportados el 4 de diciembre. Confirma el paso de las vías con la autoridad antes de salir.</p>
                    <a href="https://www.expreso.com.pe/actualidad/piura-vuelve-a-inundarse-por-lluvias-extremas-el-agua-llega-hasta-la-cintura-y-desata-nueva-emergencia-fenomeno-el-nino-2026-noticia/1337389/" target="_blank" rel="noopener noreferrer">Ver reporte de Irazola</a>
                    <button class="btn-sec" type="button" id="geo-aniegos-vias">Ver vías reportadas sin pase</button>
                </article>
            </section>
            @include('geo.vias')
            <div class="geo-region-reportes">
                <label for="geo-region">Región
                    <select id="geo-region">
                        <option value="">Todo el Perú</option>
                        @foreach($departamentosAtlas as $departamento)
                            <option value="{{ $departamento->codigo }}">{{ $departamento->nombre }}</option>
                        @endforeach
                    </select>
                </label>
                @if($departamentosAtlas->contains(fn ($departamento) => $departamento->nombre === 'Piura'))
                    <button class="btn-sec" id="geo-ir-piura" type="button">Ver Piura</button>
                @endif
            </div>
            <details class="geo-detalle geo-navegacion">
                <summary>Buscar ubicaciones y coordenadas</summary>
                <div class="geo-localizar">
                    <label for="geo-buscar-ambito">Buscar región, provincia o distrito</label>
                    <input type="search" id="geo-buscar-ambito" placeholder="Ej. Catacaos, Sullana o Piura" autocomplete="off" aria-controls="geo-sugerencias">
                    <ul id="geo-sugerencias" class="geo-sugerencias" hidden></ul>
                </div>
                <div class="geo-coords">
                    <label for="geo-provincia">Provincia
                        <select id="geo-provincia" disabled><option value="">Elige un departamento</option></select>
                    </label>
                </div>
                <label for="geo-distrito">Distrito
                    <select id="geo-distrito" disabled><option value="">Elige una región</option></select>
                </label>
                <p id="geo-navegacion-estado" role="status" hidden></p>
                <form id="geo-form" class="geo-form" autocomplete="off">
                    <p id="geo-instruccion">Usa un punto del mapa o ingresa coordenadas para centrar y consultar la capa activa.</p>
                    <div class="geo-coords">
                        <label>Longitud <input id="geo-lon" type="number" step="any" required min="-180" max="180" placeholder="-80.63"></label>
                        <label>Latitud <input id="geo-lat" type="number" step="any" required min="-90" max="90" placeholder="-5.19"></label>
                    </div>
                    <div class="geo-acciones">
                        <button type="submit" class="btn" id="geo-consultar">Centrar y consultar</button>
                        <button type="button" class="btn-sec" id="geo-ubicacion" hidden>Mi ubicación</button>
                    </div>
                </form>
                <div class="geo-result" id="geo-resultado" role="status" aria-live="polite" hidden></div>
            </details>
            @include('geo.observatorio')
            <details class="geo-detalle geo-capas">
            <summary>Capas de referencia</summary>
            <label for="geo-tema">Dato territorial</label>
            <select id="geo-tema">
                @foreach($temasAtlas as $tema)
                    <option value="{{ $tema->codigo }}" @selected($vistaAtlas === $tema->codigo)>
                        {{ $tema->tipo === 'riesgo' ? $tema->titulo.' · CENEPRED' : $tema->periodo }}
                    </option>
                @endforeach
                <option value="huella" @selected($vistaAtlas === 'huella')>Huella observada · Piura 2017</option>
            </select>
            <div class="geo-modulos">
                <label class="geo-check"><input type="checkbox" id="geo-mostrar-capa" @checked(request()->filled('vista') || $seleccion || $grupo || $lugar) disabled> Superponer dato territorial</label>
                <label class="geo-tiempo-opacidad" for="geo-tema-opacidad">Relleno de la capa <input type="range" id="geo-tema-opacidad" min="0" max="80" value="22" disabled></label>
                <label class="geo-check"><input type="checkbox" id="geo-agua" checked disabled> Lagos y ríos</label>
                <label class="geo-check"><input type="checkbox" id="geo-incidentes" disabled> Mostrar referencias anteriores de INDECI</label>
                <label class="geo-check"><input type="checkbox" id="geo-curvas" disabled> Curvas de nivel · 200 m</label>
                <label class="geo-check"><input type="checkbox" id="geo-lluvia-mapa" disabled> Mostrar mapa de lluvias</label>
                <p id="geo-capas-estado" role="status"></p>
            </div>
            <div id="geo-atlas-detalle" class="atlas-detalle" @if($vistaAtlas === 'huella') hidden @endif>
                <p id="geo-atlas-periodo"></p>
                <div id="geo-atlas-lectura" class="atlas-lectura" role="status">
                    <strong>Lectura del mapa</strong>
                    <p>Las categorías de riesgo corresponden al período del escenario. Toca el mapa para leer el valor y la fuente en un lugar.</p>
                </div>
                <a id="geo-atlas-fuente" href="#" target="_blank" rel="noopener noreferrer" hidden>Consultar fuente</a>
            </div>
            </details>
            <div class="geo-detalle">
                <button type="button" class="btn-sec" id="geo-abrir-ficha" aria-haspopup="dialog">Abrir ficha y gráficos</button>
            </div>
            @if($visorConCuenta)
            <details class="geo-detalle geo-personas">
                <summary>Personas en el mapa</summary>
                <label for="geo-persona">Equipo del proyecto</label>
                <select id="geo-persona" disabled><option value="">Selecciona una persona</option></select>
                <label class="geo-check atlas-profiles-switch"><input type="checkbox" id="geo-equipo-visible"> Mostrar equipo del proyecto</label>
                <label class="geo-check atlas-profiles-switch"><input type="checkbox" id="geo-perfiles"> Mostrar perfiles que comparten su región</label>
                <p id="geo-persona-estado" role="status">Los iconos del equipo señalan ciudades de referencia.</p>
            </details>
            @endif
            <div class="atlas-archivos">
              <h3 id="titulo-consulta">Huellas históricas de Piura</h3>
            <label for="geo-capa">Observación de inundación</label>
            <select id="geo-capa" @disabled($capas->isEmpty())>
                @forelse($capas as $capa)
                    <option value="{{ $capa->capa_id }}" @selected($seleccion === $capa->capa_id)
                        data-mapa="{{ route('geo.capa', $capa->capa_id) }}"
                        data-consulta="{{ route('geo.consultar', $capa->capa_id) }}">
                        {{ $capa->nombre }}
                    </option>
                @empty
                    <option value="">Sin capas publicadas</option>
                @endforelse
            </select>

            <p id="geo-contexto" class="geo-contexto" @if($capas->isNotEmpty()) hidden @endif>El catálogo aún no tiene observaciones para consultar.</p>

            <details class="geo-detalle" id="geo-detalle-datos" hidden>
                <summary>Fuente y visualización</summary>
                <dl class="geo-meta">
                    <div><dt>Cobertura</dt><dd id="geo-cobertura"></dd></div>
                    <div><dt>Fuente</dt><dd id="geo-fuente"></dd></div>
                    <div><dt>Versión</dt><dd id="geo-version"></dd></div>
                    <div><dt>Fecha del dato</dt><dd id="geo-fecha"></dd></div>
                    <div id="geo-escala-fila" hidden><dt>Escala fuente</dt><dd id="geo-escala"></dd></div>
                    <div><dt>Crédito</dt><dd id="geo-licencia"></dd></div>
                </dl>
                <a id="geo-ficha" href="#" target="_blank" rel="noopener noreferrer" hidden>Ficha del producto</a>
                <label for="geo-opacidad">Opacidad de la huella</label>
                <input id="geo-opacidad" type="range" min="15" max="90" value="48">
                <label class="geo-check"><input id="geo-cobertura-visible" type="checkbox"> Mostrar límite del área de estudio EMSR199</label>
            </details>
            </div>

            @if($visorConCuenta)
            <details class="geo-detalle" @if($grupo || $lugar) open @endif>
                <summary>Lugares en el mapa</summary>
                <label for="geo-grupo">Mostrar ubicaciones</label>
                <select id="geo-grupo">
                    <option value="">Mis lugares</option>
                    @foreach($grupos as $equipo)
                        <option value="{{ $equipo->id }}" @selected($grupo === $equipo->id)>{{ $equipo->nombre }}</option>
                    @endforeach
                </select>
                <label for="geo-buscar-lugar">Buscar lugar o miembro</label>
                <input id="geo-buscar-lugar" type="search" autocomplete="off">
                <div id="geo-lista-lugares" class="geo-lista-lugares"></div>
                <a href="{{ route('geo.lugares.index') }}">Administrar lugares y grupos</a>
            </details>

            <details class="geo-detalle">
                <summary>Guardar punto</summary>
                <form id="geo-form-lugar" class="geo-form">
                    <p>El punto elegido se guarda como privado en tu cuenta.</p>
                    <label>Nombre del lugar <input id="geo-nombre-lugar" maxlength="80" required></label>
                    <button type="submit" class="btn-sec">Guardar en mis lugares</button>
                    <p id="geo-lugar-estado" role="status"></p>
                </form>
            </details>
            @endif
        </aside>
    @include('geo.exploracion')
    @include('geo.civico-dialogos')
    <dialog id="geo-lluvia-dialogo" class="atlas-dialogo geo-lluvia-dialogo" aria-labelledby="geo-lluvia-dialogo-titulo">
        <header>
            <div><h2 id="geo-lluvia-dialogo-titulo">Datos de lluvia</h2><p id="geo-lluvia-dialogo-periodo"></p></div>
            <form method="dialog"><button class="btn-sec" type="submit">Cerrar</button></form>
        </header>
        <label id="geo-pronostico-region-etiqueta" for="geo-pronostico-region" hidden>Región
            <select id="geo-pronostico-region"></select>
        </label>
        <label id="geo-lluvia-punto-etiqueta" for="geo-lluvia-punto" hidden>Localidad de referencia
            <select id="geo-lluvia-punto"></select>
        </label>
        <p class="geo-ficha-contexto" id="geo-lluvia-frecuencia" hidden>El visor consulta cada 5 min mientras este panel está abierto. La fuente puede publicar nuevos datos con menor frecuencia.</p>
        <section id="geo-lluvia-tramos" aria-label="Precipitación prevista por tramo" hidden></section>
        <section id="geo-lluvia-acumulados" hidden></section>
        <section id="geo-lluvia-tormenta" hidden></section>
        <div id="geo-lluvia-grafico"></div>
        <footer id="geo-lluvia-fuentes"></footer>
    </dialog>
    </div>
    <script id="temas-atlas" type="application/json">@json($temasAtlas)</script>
    <script id="provincias-atlas" type="application/json">@json($provinciasAtlas)</script>
    <template id="icono-persona-mapa"><x-icono n="persona"/></template>
@endsection
