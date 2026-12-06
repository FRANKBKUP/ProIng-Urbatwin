export function nodo(etiqueta, texto, clase) {
    const item = document.createElement(etiqueta);
    if (texto) item.textContent = texto;
    if (clase) item.className = clase;
    return item;
}

export function boton(texto, accion, clase = 'btn-sec') {
    const item = nodo('button', texto, clase);
    item.type = 'button';
    item.addEventListener('click', accion);
    return item;
}

export function enlace(texto, url) {
    if (!/^https:\/\//i.test(url ?? '')) return nodo('span', texto);
    const item = nodo('a', texto);
    item.href = url;
    item.rel = 'noopener noreferrer';
    item.target = '_blank';
    return item;
}

const horaPeru = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima',
});

export function fechaPeru(fecha) {
    const instante = new Date(fecha ?? NaN);
    return Number.isFinite(instante.valueOf()) ? horaPeru.format(instante) : '';
}

export function escribir(pedir, url, method, body) {
    return pedir(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
}

export function mensaje(error, respaldo) {
    if (error.status === 401 || error.status === 419) return 'Tu sesión expiró. Vuelve a ingresar.';
    if (error.status === 429) return 'Se hicieron varias consultas. Espera un momento y vuelve a probar.';
    return error.mensaje ?? respaldo;
}
