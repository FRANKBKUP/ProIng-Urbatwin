<section class="geo-observatorio" id="geo-observatorio" aria-labelledby="geo-observatorio-titulo">
    <div id="geo-reportes">
        <div class="geo-reportes-estado" id="geo-coen-conexion" data-estado="consultando">
            <span aria-hidden="true"></span>
            <div>
                <p id="geo-coen-estado" role="status">Consultando COEN–INDECI…</p>
                <p id="geo-prensa-estado" role="status" hidden></p>
            </div>
            <button class="btn-sec" type="button" id="geo-coen-actualizar">Actualizar</button>
        </div>
        <div id="geo-reporte-detalle" hidden></div>
        <div id="geo-reportes-indice">
            <header class="geo-reportes-cabecera">
                <div>
                    <h3 id="geo-observatorio-titulo">Reportes recientes</h3>
                    <p id="geo-reportes-periodo" aria-live="polite"></p>
                </div>
                <button class="geo-restablecer" id="geo-reportes-restablecer" type="button" hidden>Limpiar filtros</button>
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
                        <option value="prensa">Noticias</option>
                        <option value="aviso">Avisos</option>
                    </select>
                </label>
            </div>
            <ol id="geo-reportes-lista" class="geo-reportes-lista" aria-label="Reportes ordenados por fecha"></ol>
            <div id="geo-reportes-vacio" class="geo-reportes-vacio" hidden>
                <strong>Sin reportes para esta búsqueda</strong>
                <p>Prueba otra región, fecha o tipo de reporte.</p>
            </div>
            <button class="btn-sec" id="geo-reportes-mas" type="button" hidden>Mostrar más reportes</button>
        </div>
        <details class="geo-reportes-fuentes">
            <summary>Fuentes de consulta</summary>
            <a href="https://portal.indeci.gob.pe/emergencias/" target="_blank" rel="noopener noreferrer">Reportes oficiales de COEN</a>
            <a href="https://rpp.pe/peru" target="_blank" rel="noopener noreferrer">Noticias de RPP</a>
            <a href="https://alertasviales.sutran.gob.pe/" target="_blank" rel="noopener noreferrer">Estado vigente de carreteras · SUTRAN</a>
        </details>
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
