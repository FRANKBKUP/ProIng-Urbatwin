const horaMs = 3_600_000;
const zonaLima = '-05:00';
const fuenteDirecta = 'Open-Meteo · consulta directa';

export async function consultarLluviaDirecta(punto, signal) {
    if (!Number.isFinite(punto?.latitude) || !Number.isFinite(punto?.longitude)) return null;
    const parametros = new URLSearchParams({
        latitude: punto.latitude,
        longitude: punto.longitude,
        hourly: 'precipitation,weather_code',
        past_hours: 72,
        forecast_hours: 25,
        timezone: 'America/Lima',
    });
    const respuesta = await fetch('https://api.open-meteo.com/v1/forecast?' + parametros, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    });
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    if (datos.utc_offset_seconds !== -18000 || !Array.isArray(datos.hourly?.time)) return null;

    const consulta = Date.now();
    const corte = Math.floor(consulta / horaMs) * horaMs;
    const fechaLocal = instante => new Date(instante - 5 * horaMs).toISOString().slice(0, 16);
    const horas = new Map(datos.hourly.time.map((fecha, indice) => {
        const mm = datos.hourly.precipitation?.[indice];
        const codigo = datos.hourly.weather_code?.[indice];
        return [fecha, { mm: Number.isFinite(mm) && mm >= 0 ? mm : null,
            tormenta: Number.isInteger(codigo) ? [95, 96, 99].includes(codigo) : null }];
    }));
    const pasos = Array.from({ length: 24 }, (_, indice) => {
        const fecha = fechaLocal(corte + (indice + 1) * horaMs);
        return { fecha, ...(horas.get(fecha) ?? { mm: null, tormenta: null }) };
    });
    const acumulados = [24, 72].map(ventana => {
        const valores = [];
        for (let atraso = 0; atraso < ventana; atraso++) {
            const mm = horas.get(fechaLocal(corte - atraso * horaMs))?.mm;
            if (mm != null) valores.push(mm);
        }
        return {
            horas: ventana,
            completas: valores.length,
            mm: valores.length === ventana ? Math.round(valores.reduce((suma, mm) => suma + mm, 0) * 10) / 10 : null,
            desde: fechaLocal(corte - ventana * horaMs) + zonaLima,
            hasta: fechaLocal(corte) + zonaLima,
            fuente: valores.length ? fuenteDirecta : null,
        };
    });
    return {
        pasos,
        acumulados,
        horasPrevistas: pasos.filter(paso => paso.mm !== null).length,
        fuente: fuenteDirecta,
        consultado_en: new Date(consulta).toISOString(),
    };
}

export function complementarLluvia(datos, directo) {
    if (!directo) return datos;
    const acumulados = datos.acumulados.map((ventana, indice) => {
        const nueva = directo.acumulados[indice];
        return nueva.completas > ventana.completas
            || (nueva.mm !== null && Date.parse(nueva.hasta) > Date.parse(ventana.hasta)) ? nueva : ventana;
    });
    const pronosticoNuevo = directo.horasPrevistas > datos.horasPrevistas
        || (datos.desactualizado && directo.horasPrevistas === 24);
    const respaldoUsado = pronosticoNuevo || acumulados.some((ventana, indice) => ventana !== datos.acumulados[indice]);
    const respaldoCompleto = pronosticoNuevo && directo.horasPrevistas === 24
        && acumulados.every((ventana, indice) => ventana === directo.acumulados[indice] && ventana.mm !== null);
    return {
        ...datos,
        ...(pronosticoNuevo ? { pasos: directo.pasos, horasPrevistas: directo.horasPrevistas, fuente: directo.fuente, disponible: true } : {}),
        acumulados,
        desactualizado: Boolean(datos.desactualizado && !respaldoCompleto),
        consulta_directa_en: respaldoUsado ? directo.consultado_en : null,
    };
}
