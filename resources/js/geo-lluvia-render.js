import { addProtocol } from 'maplibre-gl';
import { capasSatelitales, dimensionesTesela, teselaOriginal } from './geo-lluvia-satelite.js';

const teselas = new Map();
const maximoTeselas = 128;

function descargar(url) {
    const existente = teselas.get(url);
    if (existente) {
        teselas.delete(url);
        teselas.set(url, existente);
        return existente;
    }
    const descarga = fetch(url, { signal: AbortSignal.timeout(8_000), credentials: 'omit' })
        .then(respuesta => {
            if (!respuesta.ok) throw new Error('Tesela NASA no disponible');
            return respuesta.blob();
        })
        .catch(error => {
            if (teselas.get(url) === descarga) teselas.delete(url);
            throw error;
        });
    teselas.set(url, descarga);
    if (teselas.size > maximoTeselas) teselas.delete(teselas.keys().next().value);
    return descarga;
}

function lienzo(lado, leerPixeles = false) {
    const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(lado, lado)
        : Object.assign(document.createElement('canvas'), { width: lado, height: lado });
    return [canvas, canvas.getContext('2d', { willReadFrequently: leerPixeles })];
}

function atenuarDatosInsuficientes(contexto, lado) {
    const pixeles = contexto.getImageData(0, 0, lado, lado);
    const rgba = pixeles.data;
    // Gris de la categoría «Datos insuficientes» de VIIRS.
    for (let i = 0; i < rgba.length; i += 4) {
        if (rgba[i] === 175 && rgba[i + 1] === 175 && rgba[i + 2] === 175) rgba[i + 3] *= .36;
    }
    contexto.putImageData(pixeles, 0, 0);
}

async function suavizar(imagen, capa, z) {
    const { lado, margen } = dimensionesTesela;
    const total = lado + 2 * margen;
    const [preparada, dibujo] = lienzo(total, capa.diario);
    // Repetir el pixel de borde evita que un margen transparente atenúe el recorte.
    const lados = [[0, 1, 0, margen], [0, lado, margen, lado], [lado - 1, 1, lado + margen, margen]];
    for (const [x, ancho, destinoX, anchoDestino] of lados) {
        for (const [y, alto, destinoY, altoDestino] of lados) {
            dibujo.drawImage(imagen, x, y, ancho, alto, destinoX, destinoY, anchoDestino, altoDestino);
        }
    }
    if (capa.diario) atenuarDatosInsuficientes(dibujo, total);

    const [salida, contexto] = lienzo(total);
    // La escala del suavizado depende de la rejilla de cada producto.
    const sigma = capa.diario ? .65 : Math.max(.75, 2.6 * 2 ** (z - capa.zoom));
    if ('filter' in contexto) {
        contexto.filter = 'blur(' + sigma + 'px)';
        contexto.drawImage(preparada, 0, 0);
    } else {
        const reducido = Math.ceil(total / (1 + sigma));
        const [previa, vista] = lienzo(reducido);
        vista.drawImage(preparada, 0, 0, reducido, reducido);
        contexto.drawImage(previa, 0, 0, total, total);
    }

    return createImageBitmap(salida, margen, margen, lado, lado);
}

addProtocol('urbantwin-satelite', async ({ url }, { signal }) => {
    const solicitud = new URL(url);
    const capa = capasSatelitales[solicitud.hostname];
    const [, fecha, z, y, x] = solicitud.pathname.split('/');
    if (!capa) throw new Error('Capa satelital desconocida');

    const central = await descargar(teselaOriginal(capa, fecha, z, y, x));
    try {
        signal.throwIfAborted();
        const imagen = await createImageBitmap(central);
        try {
            signal.throwIfAborted();
            return { data: await suavizar(imagen, capa, +z) };
        } finally {
            imagen.close();
        }
    } catch {
        signal.throwIfAborted();
        return { data: await central.arrayBuffer() };
    }
});
