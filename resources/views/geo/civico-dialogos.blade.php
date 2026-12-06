<dialog id="geo-vias-detalle" class="atlas-dialogo geo-civico-dialogo" aria-labelledby="geo-vias-detalle-titulo">
    <header class="geo-civico-cabecera">
        <h2 id="geo-vias-detalle-titulo">Detalle de la incidencia</h2>
        <form method="dialog"><button class="btn-sec" type="submit">Cerrar</button></form>
    </header>
    <div id="geo-vias-detalle-cuerpo"></div>
</dialog>
@if($visorConCuenta)
    <dialog id="geo-reportar-dialogo" class="atlas-dialogo geo-civico-dialogo" aria-labelledby="geo-reportar-titulo">
        <header class="geo-civico-cabecera">
            <h2 id="geo-reportar-titulo">Reportar una incidencia</h2>
            <form method="dialog"><button class="btn-sec" type="submit">Cerrar</button></form>
        </header>
        <p>Usa referencias de calles o lugares públicos. Un revisor verificará el reporte antes de publicarlo.</p>
        <form class="geo-civico-form" id="geo-reportar-form" autocomplete="off">
            <label>¿Qué observaste?
                <select name="afectacion" required>
                    <option value="bloqueada">Vía bloqueada</option><option value="restringida">Paso restringido</option><option value="zona_afectada">Zona afectada</option>
                </select>
            </label>
            <label>Causa
                <select name="causa" required>
                    <option value="lluvia">Lluvia o aniego</option><option value="desborde">Desborde</option><option value="derrumbe">Derrumbe o huaico</option>
                    <option value="obra">Obras</option><option value="accidente">Accidente</option><option value="manifestacion">Manifestación</option><option value="otro">Otra causa</option>
                </select>
            </label>
            <label class="geo-civico-ancho">Calle o referencia pública
                <input name="referencia" required maxlength="120" placeholder="Ej. Av. Irazola, cruce con Cáceres">
            </label>
            <label class="geo-civico-ancho">Cuándo lo observaste · hora de Perú (opcional)
                <input name="observado_en" type="datetime-local">
            </label>
            <label class="geo-civico-ancho">Observaciones para revisión
                <textarea name="detalle" maxlength="500" rows="3" placeholder="Ej. Hay agua acumulada y vehículos detenidos."></textarea>
            </label>
            <div class="geo-civico-ancho geo-civico-punto">
                <button class="btn-sec" type="button" id="geo-reportar-ubicar">Elegir en el mapa</button>
                <span id="geo-reportar-ubicacion" role="status">Ubicación pendiente</span>
            </div>
            <p id="geo-reportar-estado" class="geo-civico-ancho" role="status"></p>
            <button type="submit" class="btn" id="geo-reportar-enviar">Enviar a revisión</button>
        </form>
    </dialog>
    @if(auth()->user()->tieneRol('Administrador', 'Analista'))
        <dialog id="geo-vias-revision" class="atlas-dialogo geo-civico-dialogo" aria-labelledby="geo-vias-revision-titulo">
            <header class="geo-civico-cabecera">
                <h2 id="geo-vias-revision-titulo">Revisar incidencias ciudadanas</h2>
                <form method="dialog"><button class="btn-sec" type="submit">Cerrar</button></form>
            </header>
            <label>Estado de revisión
                <select id="geo-vias-revision-filtro"><option value="pendiente">Pendientes</option><option value="confirmado">Confirmadas</option></select>
            </label>
            <p role="status" id="geo-vias-revision-estado"></p>
            <ul class="geo-vias-lista" id="geo-vias-revision-lista"></ul>
            <button class="btn-sec" id="geo-vias-revision-mas" type="button" hidden>Cargar más</button>
        </dialog>
    @endif
    <dialog id="geo-mi-zona" class="atlas-dialogo geo-civico-dialogo geo-zona-dialogo" aria-labelledby="geo-zona-titulo">
        <header class="geo-civico-cabecera">
            <div><h2 id="geo-zona-titulo">Mi zona</h2><p>Dirección privada y avisos para tu entorno</p></div>
            <form method="dialog"><button class="btn-sec" type="submit">Cerrar</button></form>
        </header>
        <section id="geo-zona-configurar" aria-labelledby="geo-zona-configurar-titulo">
            <h3 id="geo-zona-configurar-titulo">Ubica tu dirección o referencia</h3>
            <form class="geo-civico-form" id="geo-zona-buscar" autocomplete="off">
                <label>Calle o lugar público
                    <input name="referencia" required minlength="3" maxlength="100" placeholder="Ej. Av. Irazola, Castilla" aria-describedby="geo-zona-buscar-ayuda">
                </label>
                <label>Región
                    <select name="departamento">
                        <option value="">Todo el Perú</option>
                        @foreach($departamentosAtlas as $departamento)
                            <option value="{{ $departamento->codigo }}">{{ $departamento->nombre }}</option>
                        @endforeach
                    </select>
                </label>
                <p id="geo-zona-buscar-ayuda" class="geo-civico-ancho">Busca una calle sin número o un lugar público. La búsqueda se realiza con Photon y datos de OpenStreetMap.</p>
                <button class="btn" type="submit">Buscar referencia</button>
                <button class="btn-sec" type="button" id="geo-zona-ubicar">Ubicar en el mapa</button>
            </form>
            <ul class="geo-vias-lista" id="geo-zona-resultados"></ul>
        </section>
        <form id="geo-zona-guardar" class="geo-civico-form" autocomplete="off" hidden>
            <label class="geo-civico-ancho">Dirección privada para guardar
                <input name="direccion" required minlength="3" maxlength="180" placeholder="Ej. Av. Irazola, cuadra 4, Castilla">
            </label>
            <button class="btn" type="submit">Guardar mi zona</button>
            <button class="btn-sec" type="button" id="geo-zona-ver-mapa">Ver en el mapa</button>
        </form>
        <p id="geo-zona-estado" role="status"></p>
        <section class="geo-zona-resultados" id="geo-zona-resumen" aria-label="Evaluación de mi zona" hidden></section>
        <details class="geo-zona-preparacion" id="geo-zona-prevencion">
            <summary>Cómo prepararte ante lluvias e inundaciones</summary>
            <div class="geo-zona-consejos">
                <article><h3>Prepara lo esencial</h3><p>Lleva agua, linterna, botiquín, medicamentos de uso habitual y copias de documentos en una bolsa impermeable.</p></article>
                <article><h3>Ubica una salida segura</h3><p>Identifica una zona alta y acuerda un punto de encuentro. Evita calles inundadas, quebradas y puentes con agua.</p></article>
                <article><h3>Evita el riesgo eléctrico</h3><p>Corta la corriente antes de que entre el agua y solo si puedes llegar al tablero por un lugar seco. Si hay agua, chispas o cables caídos, aléjate y llama a la empresa eléctrica.</p></article>
            </div>
            <a href="https://www.gob.pe/institucion/indeci/noticias/1369382-indeci-brinda-recomendaciones-ante-temporada-de-lluvias-intensas" target="_blank" rel="noopener noreferrer">Recomendaciones de INDECI</a>
            <a href="https://www.gob.pe/institucion/osinergmin/noticias/887718-fen-usuarios-deben-evitar-tocar-artefactos-electricos-si-hay-mucha-presencia-de-agua-en-el-hogar" target="_blank" rel="noopener noreferrer">Seguridad eléctrica · Osinergmin</a>
        </details>
        <section id="geo-zona-eliminar-confirmar" class="geo-civico-punto" hidden>
            <p>¿Eliminar la dirección guardada de tu cuenta?</p>
            <button class="btn-sec" id="geo-zona-eliminar-si" type="button">Eliminar dirección</button>
            <button class="btn-sec" id="geo-zona-eliminar-no" type="button">Conservar</button>
        </section>
        <div class="geo-civico-punto" id="geo-zona-acciones" hidden>
            <button class="btn-sec" id="geo-zona-actualizar" type="button">Actualizar avisos</button>
            <button class="btn-sec" id="geo-zona-eliminar" type="button">Quitar mi dirección guardada</button>
        </div>
    </dialog>
@endif
