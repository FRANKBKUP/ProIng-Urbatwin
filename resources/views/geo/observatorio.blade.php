<section class="geo-observatorio" id="geo-observatorio" aria-labelledby="geo-observatorio-titulo">
    <div id="geo-reportes">
        <header class="geo-reportes-cabecera">
            <h3 id="geo-observatorio-titulo">Reportes recientes</h3>
            <p id="geo-reportes-periodo" aria-live="polite"></p>
        </header>
        <div class="geo-filtros-reportes">
            <label for="geo-reportes-fecha">Fecha
                <select id="geo-reportes-fecha"><option value="">Todas las fechas</option></select>
            </label>
            <label for="geo-reportes-tipo">Tipo de reporte
                <select id="geo-reportes-tipo">
                    <option value="">Incidentes</option>
                    <option value="via">Vías afectadas</option>
                    <option value="cierre">Sin pase confirmado</option>
                    <option value="desborde">Desbordes</option>
                    <option value="oficial">Reportes oficiales</option>
                    <option value="aviso">Avisos</option>
                </select>
            </label>
        </div>
        <p class="geo-estado-reportes" id="geo-coen-estado" role="status"></p>
        <div id="geo-reporte-detalle" hidden></div>
        <ol id="geo-reportes-lista" class="geo-reportes-lista" aria-label="Reportes ordenados por fecha"></ol>
        <p id="geo-reportes-vacio" class="geo-estado-reportes" hidden>No hay reportes incorporados para estos filtros.</p>
        <button class="btn-sec" id="geo-reportes-mas" type="button" hidden>Mostrar más reportes</button>
        <footer class="geo-reportes-fuentes">
            <a href="https://portal.indeci.gob.pe/emergencias/" target="_blank" rel="noopener noreferrer">Reportes oficiales de COEN</a>
            <a href="https://alertasviales.sutran.gob.pe/" target="_blank" rel="noopener noreferrer">Estado vigente de carreteras · SUTRAN</a>
        </footer>
    </div>
    <div id="geo-historico" hidden>
        <header class="geo-reportes-cabecera">
            <h3>Episodios históricos</h3>
            <p>Consulta la evidencia publicada para cada episodio.</p>
        </header>
        <label for="geo-historico-anio">Episodio
            <select id="geo-historico-anio">
                <option value="2017">2017 · El Niño Costero</option>
                <option value="1998">1997–1998 · El Niño</option>
                <option value="1983">1982–1983 · El Niño</option>
            </select>
        </label>
        <article class="geo-archivo" id="geo-archivo"></article>
    </div>
</section>
