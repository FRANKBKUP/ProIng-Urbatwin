<?php

namespace App\Services\Territorio;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class PronosticoRegional
{
    private const PRONOSTICO = 'https://api.open-meteo.com/v1/forecast';

    private const RESPALDO = 'https://api.open-meteo.com/v1/gfs';

    private const CORRIDAS = 'https://previous-runs-api.open-meteo.com/v1/forecast';

    private const FUENTE_CORRIDAS = 'Open-Meteo · última corrida del modelo';

    private const ARCHIVO = 'https://archive-api.open-meteo.com/v1/archive';

    private const ZONA_HORARIA = 'America/Lima';

    public function consultar(string $codigo): array
    {
        $datos = $this->diario($codigo, 3);

        return $datos + ['departamento' => $datos['lugar']];
    }

    public function pronostico(string $codigo): array
    {
        return $this->diario($codigo, 7);
    }

    /**
     * @param  array{latitude: float, longitude: float}|null  $coordenadas
     */
    public function horario(string $departamento, ?array $coordenadas, ?string $provincia): array
    {
        if ($coordenadas !== null) {
            $lugar = 'Punto seleccionado';
            $punto = array_map(fn (float $valor): float => round($valor, 2), $coordenadas);
        } elseif ($departamento === 'PE-PIU' && $provincia === null) {
            $lugar = 'Piura ciudad';
            $punto = ['latitude' => -5.19, 'longitude' => -80.63];
        } else {
            $referencia = $this->referencia($provincia ?? $departamento, $provincia !== null ? $departamento : null);
            $lugar = $referencia->nombre;
            $punto = $this->coordenadas($referencia);
        }
        $clave = 'lluvia:horaria:v3:'.$punto['latitude'].':'.$punto['longitude'];
        $horario = $this->conCache($clave, 'pasos', 15, function () use ($punto): array {
            $corte = CarbonImmutable::now(self::ZONA_HORARIA)->startOfHour();
            $parametros = $punto + ['hourly' => 'precipitation,weather_code', 'past_hours' => 72, 'forecast_hours' => 25];
            $fuente = 'Open-Meteo';
            $principal = $this->solicitar(self::PRONOSTICO, $parametros, 4);
            $horario = $this->normalizarHoras($principal['datos'], $corte, $fuente);
            $estados = ['open_meteo' => $principal['estado']];
            foreach ([
                'gfs' => [self::RESPALDO, 'NOAA GFS · vía Open-Meteo'],
                'corridas' => [self::CORRIDAS, self::FUENTE_CORRIDAS],
            ] as $proveedor => [$url, $fuenteAlternativa]) {
                if ($horario['horasPrevistas'] === 24 && $horario['acumulados'][1]['mm'] !== null) {
                    break;
                }
                $respaldo = $this->solicitar($url, $parametros, 4);
                $estados[$proveedor] = $respaldo['estado'];
                $alternativa = $this->normalizarHoras($respaldo['datos'], $corte, $fuenteAlternativa);
                $horario['acumulados'] = $this->mejoresAcumulados($horario['acumulados'], $alternativa['acumulados']);
                if ($alternativa['horasPrevistas'] > $horario['horasPrevistas']) {
                    $horario['horasPrevistas'] = $alternativa['horasPrevistas'];
                    $horario['pasos'] = $alternativa['pasos'];
                    $fuente = $fuenteAlternativa;
                }
            }
            if ($horario['acumulados'][1]['mm'] === null) {
                $archivo = $this->solicitar(self::ARCHIVO, $punto + [
                    'hourly' => 'precipitation',
                    'models' => 'ecmwf_ifs',
                    'start_date' => $corte->subHours(71)->toDateString(),
                    'end_date' => $corte->toDateString(),
                ], 4);
                $estados['archivo_ecmwf'] = $archivo['estado'];
                $alternativa = $this->normalizarHoras($archivo['datos'], $corte, 'Análisis ECMWF IFS · vía Open-Meteo');
                $horario['acumulados'] = $this->mejoresAcumulados($horario['acumulados'], $alternativa['acumulados']);
            }
            $horario['disponible'] = $horario['horasPrevistas'] > 0;
            $horario['acumulados_disponibles'] = $horario['acumulados'][0]['mm'] !== null || $horario['acumulados'][1]['mm'] !== null;

            return $horario + [
                'fuente' => $fuente,
                'estado_fuentes' => $estados,
                'consultado_en' => now(self::ZONA_HORARIA)->toIso8601String(),
            ];
        });

        return $horario + ['lugar' => $lugar, 'punto' => $punto];
    }

    private function mejoresAcumulados(array $preferidos, array $alternativos): array
    {
        foreach ($alternativos as $indice => $ventana) {
            if ($ventana['completas'] > $preferidos[$indice]['completas']) {
                $preferidos[$indice] = $ventana;
            }
        }

        return $preferidos;
    }

    private function normalizarHoras(array $datos, CarbonImmutable $corte, string $fuente): array
    {
        $disponibles = [];
        $horas = $datos['hourly'] ?? [];
        foreach ($horas['time'] ?? [] as $indice => $fecha) {
            if (! is_string($fecha)) {
                continue;
            }
            $mm = $horas['precipitation'][$indice] ?? null;
            $codigo = $horas['weather_code'][$indice] ?? null;
            $disponibles[$fecha] = [
                'mm' => is_numeric($mm) && $mm >= 0 ? (float) $mm : null,
                'tormenta' => is_numeric($codigo) ? in_array((int) $codigo, [95, 96, 99], true) : null,
            ];
        }

        $pasos = [];
        $horasPrevistas = 0;
        for ($adelanto = 1; $adelanto <= 24; $adelanto++) {
            $fecha = $corte->addHours($adelanto)->format('Y-m-d\TH:i');
            $hora = $disponibles[$fecha] ?? ['mm' => null, 'tormenta' => null];
            $pasos[] = ['fecha' => $fecha] + $hora;
            $horasPrevistas += (int) ($hora['mm'] !== null);
        }

        $acumulados = [];
        foreach ([24, 72] as $ventana) {
            $total = 0.0;
            $completas = 0;
            for ($atras = 0; $atras < $ventana; $atras++) {
                $fecha = $corte->subHours($atras)->format('Y-m-d\TH:i');
                $mm = $disponibles[$fecha]['mm'] ?? null;
                if ($mm !== null) {
                    $total += $mm;
                    $completas++;
                }
            }
            $acumulados[] = [
                'horas' => $ventana, 'completas' => $completas,
                'mm' => $completas === $ventana ? round($total, 1) : null,
                'desde' => $corte->subHours($ventana)->toIso8601String(), 'hasta' => $corte->toIso8601String(),
                'fuente' => $completas > 0 ? $fuente : null,
            ];
        }

        return ['horasPrevistas' => $horasPrevistas, 'pasos' => $pasos, 'acumulados' => $acumulados];
    }

    public function historico(string $codigo): array
    {
        $ultimo = now(self::ZONA_HORARIA)->year - 1;
        $primero = $ultimo - 9;
        $clave = "lluvia:era5:v1:$codigo:$ultimo";

        return $this->conCache($clave, 'anios', 43200, function () use ($codigo, $primero, $ultimo) {
            $lugar = $this->referencia($codigo);
            $datos = $this->pedir(self::ARCHIVO, $this->coordenadas($lugar) + [
                'models' => 'era5',
                'daily' => 'precipitation_sum',
                'start_date' => "$primero-01-01",
                'end_date' => "$ultimo-12-31",
            ])['daily'] ?? [];

            $totales = [];
            foreach ($datos['time'] ?? [] as $indice => $fecha) {
                $mm = $datos['precipitation_sum'][$indice] ?? null;
                if (is_string($fecha) && preg_match('/^\d{4}-\d{2}-\d{2}$/D', $fecha) && is_numeric($mm) && $mm >= 0) {
                    $totales[(int) substr($fecha, 0, 4)][$fecha] = (float) $mm;
                }
            }
            $anios = [];
            foreach (range($primero, $ultimo) as $anio) {
                $dias = $totales[$anio] ?? [];
                $esperados = Carbon::createFromDate($anio, 1, 1)->isLeapYear() ? 366 : 365;
                $anios[] = ['anio' => $anio, 'mm' => count($dias) === $esperados ? round(array_sum($dias), 1) : null,
                    'dias' => count($dias), 'esperados' => $esperados];
            }

            return ['lugar' => $lugar->nombre, 'punto' => $this->coordenadas($lugar), 'fuente' => 'ERA5 · ECMWF/Copernicus vía Open-Meteo',
                'disponible' => collect($anios)->contains(fn (array $anio) => $anio['mm'] !== null), 'anios' => $anios];
        });
    }

    public function mapa(string $codigo): array
    {
        return $this->conCache("lluvia:mapa:v3:$codigo", 'pasos', 15, function () use ($codigo) {
            abort_unless($codigo === 'PE' || DB::table('geo.departamentos')->where('codigo', $codigo)->exists(), 404);

            $puntos = $this->puntos($codigo === 'PE' ? 'geo.departamentos' : 'geo.provincias')
                ->when($codigo !== 'PE', fn (Builder $consulta) => $consulta->where('departamento', $codigo))
                ->orderBy('codigo')->limit(26)->get();
            if ($puntos->isEmpty() && $codigo !== 'PE') {
                $puntos = collect([$this->referencia($codigo)]);
            }
            if ($puntos->isEmpty()) {
                return ['disponible' => false, 'pasos' => [], 'puntos' => 0];
            }

            $coordenadas = $puntos->map(fn (object $punto) => $this->coordenadas($punto));
            $parametros = [
                'latitude' => $coordenadas->pluck('latitude')->implode(','),
                'longitude' => $coordenadas->pluck('longitude')->implode(','),
                'hourly' => 'precipitation',
                'forecast_hours' => 24,
            ];
            $fuente = 'Open-Meteo';
            $serie = $this->serieMapa($puntos, $this->pedir(self::PRONOSTICO, $parametros, 5));
            if ($serie === []) {
                $serie = $this->serieMapa($puntos, $this->pedir(self::CORRIDAS, $parametros, 5));
                $fuente = self::FUENTE_CORRIDAS;
            }

            return ['disponible' => $serie !== [], 'pasos' => $serie, 'puntos' => $puntos->count(), 'fuente' => $fuente,
                'consultado_en' => now(self::ZONA_HORARIA)->toIso8601String()];
        });
    }

    private function serieMapa(Collection $puntos, array $respuesta): array
    {
        $lugares = isset($respuesta['hourly']) ? [$respuesta] : $respuesta;
        $pasos = [];
        foreach ($puntos as $indice => $punto) {
            $horas = $lugares[$indice]['hourly'] ?? [];
            foreach (array_slice($horas['time'] ?? [], 0, 24, true) as $hora => $fecha) {
                $mm = $horas['precipitation'][$hora] ?? null;
                if (is_string($fecha) && is_numeric($mm) && $mm >= 0) {
                    $pasos[$fecha][] = ['codigo' => $punto->codigo, 'nombre' => $punto->nombre,
                        'lon' => (float) $punto->longitud, 'lat' => (float) $punto->latitud, 'mm' => (float) $mm];
                }
            }
        }
        ksort($pasos);
        $serie = [];
        foreach ($pasos as $fecha => $muestras) {
            $serie[] = ['fecha' => $fecha, 'muestras' => $muestras];
        }

        return $serie;
    }

    private function diario(string $codigo, int $horizonte): array
    {
        return $this->conCache("lluvia:diaria:v2:$codigo:$horizonte", 'dias', 15, function () use ($codigo, $horizonte) {
            $lugar = $this->referencia($codigo);
            $punto = $this->coordenadas($lugar);
            $parametros = $punto + [
                'daily' => 'precipitation_sum,precipitation_probability_max',
                'forecast_days' => $horizonte,
            ];
            $fuente = 'Open-Meteo';
            $dias = $this->normalizarDias($this->pedir(self::PRONOSTICO, $parametros, 5), $horizonte);
            if ($dias === []) {
                $dias = $this->normalizarDias($this->pedir(self::CORRIDAS, $parametros, 5), $horizonte);
                $fuente = self::FUENTE_CORRIDAS;
            }

            return ['lugar' => $lugar->nombre, 'punto' => $punto, 'disponible' => $dias !== [], 'fuente' => $fuente,
                'dias' => $dias, 'dias_esperados' => $horizonte, 'consultado_en' => now(self::ZONA_HORARIA)->toIso8601String()];
        });
    }

    private function normalizarDias(array $respuesta, int $horizonte): array
    {
        $diario = $respuesta['daily'] ?? [];
        $dias = [];
        foreach (array_slice($diario['time'] ?? [], 0, $horizonte, true) as $indice => $fecha) {
            $mm = $diario['precipitation_sum'][$indice] ?? null;
            $probabilidad = $diario['precipitation_probability_max'][$indice] ?? null;
            if (is_string($fecha) && is_numeric($mm) && $mm >= 0) {
                $dias[] = ['fecha' => $fecha, 'mm' => (float) $mm,
                    'probabilidad' => is_numeric($probabilidad) ? (int) $probabilidad : null];
            }
        }

        return $dias;
    }

    private function referencia(string $codigo, ?string $departamento = null): object
    {
        $tabla = str_starts_with($codigo, 'PE-') ? 'geo.departamentos' : 'geo.provincias';
        $lugar = $this->puntos($tabla)->where('codigo', $codigo)
            ->when($departamento !== null, fn (Builder $consulta) => $consulta->where('departamento', $departamento))
            ->first();
        abort_if($lugar === null, 404);

        return $lugar;
    }

    private function puntos(string $tabla): Builder
    {
        return DB::table($tabla)->select(['codigo', 'nombre'])
            ->selectRaw('ST_X(ST_PointOnSurface(geom)) AS longitud, ST_Y(ST_PointOnSurface(geom)) AS latitud');
    }

    private function coordenadas(object $punto): array
    {
        return ['latitude' => round((float) $punto->latitud, 2), 'longitude' => round((float) $punto->longitud, 2)];
    }

    private function conCache(string $clave, string $serie, int $minutos, callable $cargar): array
    {
        $anterior = Cache::get($clave);
        if ($anterior !== null) {
            return $anterior;
        }

        $ultimo = Cache::get($clave.':ultimo');
        if ($ultimo === null) {
            return $this->actualizar($clave, $serie, $minutos, $cargar);
        }

        defer(function () use ($clave, $serie, $minutos, $cargar, $ultimo): void {
            Cache::lock($clave.':actualizar', 20)->get(function () use ($clave, $serie, $minutos, $cargar, $ultimo): void {
                if (Cache::missing($clave)) {
                    $this->actualizar($clave, $serie, $minutos, $cargar, $ultimo);
                }
            });
        }, $clave);

        return $ultimo + ['desactualizado' => true];
    }

    private function actualizar(string $clave, string $serie, int $minutos, callable $cargar, ?array $ultimo = null): array
    {
        $resultado = $cargar();
        $disponible = ($resultado['disponible'] && $resultado[$serie] !== []) || ($resultado['acumulados_disponibles'] ?? false);
        $esHorario = isset($resultado['acumulados']);
        $incompleto = $esHorario && ($resultado['acumulados'][1]['mm'] === null || $resultado['horasPrevistas'] < 24);
        if ($disponible) {
            Cache::put($clave.':ultimo', $resultado, now()->addMinutes($minutos * 6));
        } elseif ($ultimo !== null) {
            $resultado = $ultimo + ['desactualizado' => true];
        }
        $vence = now()->addMinutes($disponible ? ($incompleto ? 5 : $minutos) : 1);
        if ($esHorario) {
            $vence = $vence->min(now(self::ZONA_HORARIA)->startOfHour()->addHour());
        }
        Cache::put($clave, $resultado, $vence);

        return $resultado;
    }

    private function pedir(string $url, array $parametros, int $segundos = 9): array
    {
        return $this->solicitar($url, $parametros, $segundos)['datos'];
    }

    /**
     * @return array{datos: array, estado: string}
     */
    private function solicitar(string $url, array $parametros, int $segundos): array
    {
        $http = Http::acceptJson()->connectTimeout(3)->timeout($segundos);
        $autoridades = config('territorio.pronostico_ca');
        if (is_string($autoridades) && is_readable($autoridades)) {
            $http->withOptions(['verify' => $autoridades]);
        }

        try {
            $respuesta = $http->get($url, $parametros + ['timezone' => self::ZONA_HORARIA]);

            return [
                'datos' => $respuesta->successful() ? (array) $respuesta->json() : [],
                'estado' => 'http_'.$respuesta->status(),
            ];
        } catch (ConnectionException) {
            return ['datos' => [], 'estado' => 'sin_conexion'];
        }
    }
}
