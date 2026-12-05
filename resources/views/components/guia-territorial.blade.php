<dialog class="guia-panel" id="guia-panel" aria-labelledby="guia-titulo">
    <header class="guia-panel-cabecera">
        <span class="guia-avatar" aria-hidden="true"><span></span></span>
        <div>
            <p>Guía de UrbanTwin</p>
            <h2 id="guia-titulo" tabindex="-1"></h2>
        </div>
    </header>
    <ul class="guia-pasos" id="guia-pasos"></ul>
    <footer class="guia-acciones">
        @unless(request()->routeIs('geo.portal'))
            <a class="btn-sec" href="{{ route('geo.portal') }}">Abrir el visor</a>
        @endunless
        <form method="dialog">
            <button class="btn" type="submit">Cerrar guía</button>
        </form>
    </footer>
</dialog>
