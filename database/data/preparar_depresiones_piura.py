"""Genera la capa orientativa de depresiones urbanas Piura–Castilla."""
import argparse
import heapq
import io
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageFilter

ZOOM, TES = 12, 512
COSTADO = TES * (2 ** ZOOM)
OESTE, NORTE, ESTE, SUR = -80.73, -5.125, -80.545, -5.278
VECINOS = ((-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1))


def pixel(lon, lat):
    return ((lon + 180) / 360 * COSTADO,
            (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * COSTADO)


def coordenadas(x, y):
    return [round(x / COSTADO * 360 - 180, 8),
            round(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / COSTADO)))), 8)]


def tesela(par):
    x, y = par
    url = f'https://tiles.mapterhorn.com/{ZOOM}/{x}/{y}.webp'
    with urlopen(Request(url, headers={'User-Agent': 'UrbanTwin-Peru/1.0 (analisis topografico)'}), timeout=20) as respuesta:
        imagen = Image.open(io.BytesIO(respuesta.read())).convert('RGB')
    if imagen.size != (TES, TES):
        raise ValueError(f'Tamaño de tesela inesperado {par}: {imagen.size}')
    return x, y, imagen


def terreno():
    x0, y0 = map(math.floor, pixel(OESTE, NORTE))
    x1, y1 = map(math.ceil, pixel(ESTE, SUR))
    ancho, alto = x1 - x0, y1 - y0
    imagen = Image.new('RGB', (ancho, alto))
    pares = [(x, y) for x in range(x0 // TES, (x1 - 1) // TES + 1)
             for y in range(y0 // TES, (y1 - 1) // TES + 1)]
    with ThreadPoolExecutor(max_workers=6) as pool:
        for x, y, datos in pool.map(tesela, pares):
            imagen.paste(datos, (x * TES - x0, y * TES - y0))
    rgb = np.asarray(imagen, dtype=np.float32)
    alturas = rgb[:, :, 0] * 256 + rgb[:, :, 1] + rgb[:, :, 2] / 256 - 32768
    # Una media de 2×2 evita resolver rasgos por debajo de la resolución nativa.
    n, m = alto // 2, ancho // 2
    alturas = alturas[:n * 2, :m * 2].reshape(n, 2, m, 2).mean(axis=(1, 3))
    return alturas, [coordenadas(x0, y0), coordenadas(x0 + m * 2, y0),
                     coordenadas(x0 + m * 2, y0 + n * 2), coordenadas(x0, y0 + n * 2)]


def desnivel(alturas):
    """Priority-Flood desde el borde libre, sin lluvia, drenaje ni caudal."""
    alto, ancho = alturas.shape
    visitados = np.zeros_like(alturas, dtype=bool)
    desniveles = np.zeros_like(alturas)
    borde = [(x, y) for y in (0, alto - 1) for x in range(ancho)]
    borde += [(x, y) for x in (0, ancho - 1) for y in range(1, alto - 1)]
    cola = [(float(alturas[y, x]), x, y) for x, y in borde]
    for x, y in borde:
        visitados[y, x] = True
    heapq.heapify(cola)
    while cola:
        minimo, x, y = heapq.heappop(cola)
        for dx, dy in VECINOS:
            xx, yy = x + dx, y + dy
            if not (0 <= xx < ancho and 0 <= yy < alto) or visitados[yy, xx]:
                continue
            visitados[yy, xx] = True
            cota = float(alturas[yy, xx])
            salida = max(cota, minimo)
            desniveles[yy, xx] = salida - cota
            heapq.heappush(cola, (salida, xx, yy))
    return desniveles


def capa(valores):
    bandas = [(0.8, (87, 183, 210, 125)), (2, (22, 115, 178, 180)), (4, (62, 60, 144, 212))]
    rgba = np.zeros((*valores.shape, 4), dtype=np.uint8)
    for minimo, color in bandas:
        rgba[valores >= minimo] = color
    # Solo se suaviza la presentación. El cálculo de desnivel no se interpola.
    imagen = Image.fromarray(rgba)
    return imagen.resize((imagen.width * 3, imagen.height * 3), Image.Resampling.NEAREST).filter(ImageFilter.GaussianBlur(1.1))


if __name__ == '__main__':
    argumentos = argparse.ArgumentParser(description=__doc__)
    argumentos.add_argument('salida', type=Path)
    opciones = argumentos.parse_args()
    cotas, esquinas = terreno()
    valores = desnivel(cotas)
    capa(valores).save(opciones.salida, lossless=True)
    print(f'Celdas {cotas.shape}, depresiones >= 0.8 m: {np.count_nonzero(valores >= .8)}')
    print(f'Esquinas WGS84: {esquinas}')
