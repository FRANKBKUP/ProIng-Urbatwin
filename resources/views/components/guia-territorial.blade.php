<dialog class="guia-panel" id="guia-panel" aria-labelledby="guia-titulo">
    <header class="guia-panel-cabecera">
        <span class="guia-avatar" aria-hidden="true"><span></span></span>
        <div>
            <p>Guía de UrbanTwin</p>
            <h2 id="guia-titulo" tabindex="-1"></h2>
        </div>
    </header>
    <div class="guia-avance">
        <p id="guia-avance" aria-live="polite"></p>
        <progress id="guia-progreso" value="1" max="1" aria-label="Avance de la guía"></progress>
    </div>
    <section class="guia-paso" aria-labelledby="guia-paso-titulo">
        <h3 id="guia-paso-titulo" tabindex="-1"></h3>
        <p id="guia-paso-detalle"></p>
        <button class="btn guia-probar" id="guia-probar" type="button" hidden></button>
    </section>
    <footer class="guia-acciones guia-navegacion">
        <form method="dialog">
            <button class="btn-sec" type="submit">Cerrar guía</button>
        </form>
        <div class="guia-paginacion">
            <button class="btn-sec" id="guia-anterior" type="button">Anterior</button>
            <button class="btn-sec" id="guia-siguiente" type="button">Siguiente</button>
        </div>
        @unless(request()->routeIs('geo.portal'))
            <a class="btn-sec" href="{{ route('geo.portal') }}">Abrir el visor</a>
        @endunless
    </footer>
</dialog>
<aside class="guia-acompanamiento" id="guia-acompanamiento" aria-label="Paso aplicado" hidden>
    <div class="guia-aviso">
        <span class="guia-avatar" aria-hidden="true"><span></span></span>
        <p id="guia-acompanamiento-texto" role="status"></p>
    </div>
    <div class="guia-acciones">
        <button class="btn" id="guia-continuar" type="button" aria-haspopup="dialog" aria-controls="guia-panel">Continuar guía</button>
        <button class="btn-sec" id="guia-finalizar" type="button">Salir del recorrido</button>
    </div>
</aside>
