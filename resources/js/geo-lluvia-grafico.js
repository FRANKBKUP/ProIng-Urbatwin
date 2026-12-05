const nro = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const unaHora = 60 * 60_000;
const rango = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima',
});

function elemento(etiqueta, texto, clase) {
    const nodo = document.createElement(etiqueta);
    if (texto !== undefined) nodo.textContent = texto;
    if (clase) nodo.className = clase;
    return nodo;
}

export function mostrarBarras(contenedor, filas, maximo, unidad, seleccionar) {
    const escala = elemento('p', 'Escala de 0 a ' + nro.format(maximo) + ' ' + unidad, 'geo-lluvia-escala-grafico');
    const lista = elemento('ol', undefined, 'geo-lluvia-barras');
    for (const fila of filas) {
        const item = elemento('li');
        const filaVisual = elemento(seleccionar ? 'button' : 'div', undefined, 'geo-lluvia-fila');
        if (seleccionar) {
            filaVisual.type = 'button';
            filaVisual.addEventListener('click', () => seleccionar(fila));
        }
        const nombre = elemento('span', fila.nombre);
        const valor = elemento('strong', fila.mm === null ? 'Sin dato' : nro.format(fila.mm) + ' ' + unidad);
        const pista = elemento('span', undefined, 'geo-lluvia-pista');
        pista.setAttribute('aria-hidden', 'true');
        const barra = elemento('i');
        barra.style.width = (fila.mm === null ? 0 : Math.min(100, 100 * fila.mm / maximo)) + '%';
        pista.append(barra);
        filaVisual.append(nombre, valor, pista);
        item.append(filaVisual);
        lista.append(item);
    }
    contenedor.replaceChildren(escala, lista);
}

export function tramosPronostico(serie) {
    const valores = new Map(serie.map(({ fecha, mm }) => [Date.parse(fecha + '-05:00'), mm]));
    const horas = [...valores.keys()].filter(Number.isFinite);
    if (!horas.length) return [];

    const inicio = Math.min(...horas);
    const fin = Math.max(...horas);
    const tramos = [];
    for (let hora = inicio; hora <= fin; hora += 4 * unaHora) {
        const hasta = Math.min(hora + 3 * unaHora, fin);
        const muestras = [];
        for (let instante = hora; instante <= hasta; instante += unaHora) muestras.push(valores.get(instante));

        tramos.push({
            desde: hora - unaHora,
            hasta,
            mm: muestras.every(Number.isFinite) ? muestras.reduce((total, mm) => total + mm, 0) : null,
        });
    }
    return tramos;
}

export function mostrarTramos(contenedor, serie) {
    const tramos = tramosPronostico(serie);
    const maximo = tramos.reduce((mayor, tramo) => (tramo.mm ?? 0) > (mayor?.mm ?? 0) ? tramo : mayor, null);
    const lista = elemento('ol', undefined, 'geo-lluvia-tramos-lista');
    for (const tramo of tramos) {
        const item = elemento('li', undefined, tramo === maximo ? 'geo-tramo-destacado' : '');
        const fecha = elemento('span', rango.formatRange(tramo.desde, tramo.hasta));
        const monto = elemento('strong', tramo.mm === null ? 'Datos incompletos' : nro.format(tramo.mm) + ' mm');
        item.append(fecha, monto);
        if (tramo === maximo) item.append(elemento('small', 'Tramo con mayor lluvia prevista'));
        lista.append(item);
    }
    contenedor.replaceChildren(elemento('h3', 'Proyección por tramos'), lista);
}
