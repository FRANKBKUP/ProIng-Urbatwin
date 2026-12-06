<nav class="geo-ciudadania" aria-label="Participación y prevención">
    <button class="btn-sec geo-ciudadania-vias" type="button" id="geo-vias-abrir" aria-controls="geo-vias-panel" aria-expanded="false">
        <span class="geo-ciudadania-icono"><x-icono n="infraestructura"/></span>
        <span><strong>Vías y zonas afectadas</strong><small>Cierres, restricciones y reportes revisados</small></span>
    </button>
    @if($visorConCuenta)
        <button class="btn-sec" type="button" id="geo-reportar-via" aria-haspopup="dialog">
            <span class="geo-ciudadania-icono"><x-icono n="reportes"/></span><span>Reportar incidencia</span>
        </button>
        <button class="btn" type="button" id="geo-mi-zona-abrir" aria-haspopup="dialog">
            <span class="geo-ciudadania-icono"><x-icono n="zonas"/></span>
            <span>Mi zona <small id="geo-zona-insignia" hidden></small></span>
        </button>
        @if(auth()->user()->tieneRol('Administrador', 'Analista'))
            <button class="btn-sec" type="button" id="geo-vias-revisar" aria-haspopup="dialog">Revisar reportes</button>
        @endif
    @else
        <a class="btn-sec" href="{{ route('login', ['continuar' => 'reportar']) }}"><span class="geo-ciudadania-icono"><x-icono n="reportes"/></span>Reportar incidencia</a>
        <a class="btn" href="{{ route('login', ['continuar' => 'mi-zona']) }}"><span class="geo-ciudadania-icono"><x-icono n="zonas"/></span>Mi zona</a>
    @endif
</nav>
