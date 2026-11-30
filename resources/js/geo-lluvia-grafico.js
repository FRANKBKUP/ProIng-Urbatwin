const nro = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });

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
