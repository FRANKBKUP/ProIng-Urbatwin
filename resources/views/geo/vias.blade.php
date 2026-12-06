<section class="geo-civico-panel" id="geo-vias-panel" aria-labelledby="geo-vias-titulo" hidden>
    <header class="geo-civico-cabecera">
        <h3 id="geo-vias-titulo" tabindex="-1">Vías y zonas afectadas</h3>
        <button class="btn-sec" type="button" id="geo-vias-cerrar">Cerrar vías</button>
    </header>
    <label class="geo-check"><input type="checkbox" id="geo-vias-visible" checked> Mostrar incidencias en el mapa</label>
    <label for="geo-vias-filtro">Ver en el mapa y la lista
        <select id="geo-vias-filtro">
            <option value="">Todas las incidencias</option>
            <option value="bloqueada">Vía bloqueada</option>
            <option value="restringida">Paso restringido</option>
            <option value="zona_afectada">Zona afectada</option>
        </select>
    </label>
    <p class="geo-vias-leyenda"><span>Bloqueada</span><span>Restringida</span><span>Zona afectada</span></p>
    <p id="geo-vias-estado" role="status"></p>
    <ul class="geo-vias-lista" id="geo-vias-lista"></ul>
    <details class="geo-vias-fuentes">
        <summary>Incidencias documentadas en Piura</summary>
        <p>COEN documentó interrupciones en Sánchez Cerro, Loreto, Don Bosco y Cinco Esquinas durante el episodio del 26 de noviembre. El parte fue actualizado el 5 de diciembre y la vigencia actual requiere confirmación.</p>
        <a href="https://portal.indeci.gob.pe/wp-content/uploads/2026/12/REPORTE-COMPLEMENTARIO-N.o-16985-5DIC2026-INUNDACION-POR-SATURACION-DE-SUELO-PARA-DRENAJE-EN-EL-DISTRITO-DE-PIURA-PIURA-9.pdf#page=3" target="_blank" rel="noopener noreferrer">Leer informe COEN–INDECI</a>
    </details>
    <a href="https://alertasviales.sutran.gob.pe/" target="_blank" rel="noopener noreferrer">Consultar carreteras nacionales · SUTRAN</a>
</section>
