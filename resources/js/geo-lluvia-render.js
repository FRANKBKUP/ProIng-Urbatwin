import { addProtocol } from 'maplibre-gl';
import { capasSatelitales, dimensionesTesela, estilosSatelitales, teselaOriginal } from './geo-lluvia-satelite.js';

const teselas = new Map();
const maximoTeselas = 128;
const paletas = Object.fromEntries(Object.entries(estilosSatelitales).map(([modo, clases]) => {
    const colores = new Map();
    for (const { color, alpha, codigos } of clases) {
        const rgb = Number.parseInt(color.slice(1), 16);
        const nuevo = [rgb >>> 16, (rgb >>> 8) & 255, rgb & 255, alpha];
        for (const codigo of codigos) colores.set(codigo, nuevo);
    }
    return [modo, colores];
}));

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

function recolorear(contexto, lado, colores) {
    const pixeles = contexto.getImageData(0, 0, lado, lado);
    const rgba = pixeles.data;
    let conDatos = false;
    let conPaleta = false;
    for (let i = 0; i < rgba.length; i += 4) {
        if (!rgba[i + 3]) continue;
        conDatos = true;
        const color = colores.get((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
        if (!color) {
            rgba[i + 3] = 0;
            continue;
        }
        conPaleta = true;
        rgba[i] = color[0];
        rgba[i + 1] = color[1];
        rgba[i + 2] = color[2];
        rgba[i + 3] *= color[3];
    }
    if (conDatos && !conPaleta) throw new Error('Paleta de la tesela NASA no reconocida');
    contexto.putImageData(pixeles, 0, 0);
}

async function presentar(imagen, modo, suavizado) {
    const { lado } = dimensionesTesela;
    const [preparada, dibujo] = lienzo(lado, true);
    dibujo.drawImage(imagen, 0, 0);
    recolorear(dibujo, lado, paletas[modo]);
    if (!suavizado) return createImageBitmap(preparada);

    const margen = Math.ceil(3 * suavizado);
    const total = lado + 2 * margen;
    const [extendida, bordes] = lienzo(total);
    // Extender los bordes antes del suavizado evita una línea transparente entre teselas.
    const lados = [[0, 1, 0, margen], [0, lado, margen, lado], [lado - 1, 1, lado + margen, margen]];
    for (const [x, ancho, destinoX, anchoDestino] of lados) {
        for (const [y, alto, destinoY, altoDestino] of lados) {
            bordes.drawImage(preparada, x, y, ancho, alto, destinoX, destinoY, anchoDestino, altoDestino);
        }
    }

    const [salida, contexto] = lienzo(total);
    if ('filter' in contexto) contexto.filter = 'blur(' + suavizado + 'px)';
    contexto.drawImage(extendida, 0, 0);
    return createImageBitmap(salida, margen, margen, lado, lado);
}

addProtocol('urbantwin-satelite', async ({ url }, { signal }) => {
    const solicitud = new URL(url);
    const modo = solicitud.hostname;
    const capa = capasSatelitales[modo];
    const [, fecha, z, y, x] = solicitud.pathname.split('/');
    if (!capa) throw new Error('Capa satelital desconocida');

    const origen = teselaOriginal(capa, fecha, z, y, x);
    const descarga = descargar(origen);
    let imagen;
    try {
        const central = await descarga;
        signal.throwIfAborted();
        imagen = await createImageBitmap(central);
        signal.throwIfAborted();
        const suavizado = capa.diario ? 0 : 1.18 * 2 ** (+z - capa.zoom);
        return { data: await presentar(imagen, modo, suavizado) };
    } catch (error) {
        signal.throwIfAborted();
        if (teselas.get(origen) === descarga) teselas.delete(origen);
        throw Object.assign(new Error(error.message, { cause: error }), {
            revisionSatelital: solicitud.searchParams.get('vista'),
        });
    } finally {
        imagen?.close();
    }
});
