<?php

namespace App\Services\Territorio;

use Carbon\CarbonImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class ObservacionesMeteorologicas
{
    private const API = 'https://aviationweather.gov/api/data/metar';

    private const CONSULTA = 'metar:consulta:v1';

    private const RESPALDO = 'metar:ultimo:v1';

    private const ZONA_HORARIA = 'America/Lima';

    private const ESTACIONES = [
        'SPUR' => ['PE-PIU', 'Aeropuerto de Piura'],
        'SPYL' => ['PE-PIU', 'Aeropuerto de Talara'],
        'SPME' => ['PE-TUM', 'Aeropuerto de Tumbes'],
        'SPHI' => ['PE-LAM', 'Aeropuerto de Chiclayo'],
        'SPRU' => ['PE-LAL', 'Aeropuerto de Trujillo'],
        'SPJR' => ['PE-CAJ', 'Aeropuerto de Cajamarca'],
        'SPJC' => ['PE-CAL', 'Aeropuerto Jorge Chávez'],
        'SPSO' => ['PE-ICA', 'Aeropuerto de Pisco'],
        'SPJJ' => ['PE-JUN', 'Aeropuerto de Jauja'],
        'SPNC' => ['PE-HUC', 'Aeropuerto de Huánuco'],
        'SPHO' => ['PE-AYA', 'Aeropuerto de Ayacucho'],
        'SPHY' => ['PE-APU', 'Aeropuerto de Andahuaylas'],
        'SPQU' => ['PE-ARE', 'Aeropuerto de Arequipa'],
        'SPZO' => ['PE-CUS', 'Aeropuerto de Cusco'],
        'SPJL' => ['PE-PUN', 'Aeropuerto de Juliaca'],
        'SPTN' => ['PE-TAC', 'Aeropuerto de Tacna'],
        'SPQT' => ['PE-LOR', 'Aeropuerto de Iquitos'],
        'SPMS' => ['PE-LOR', 'Aeropuerto de Yurimaguas'],
        'SPCL' => ['PE-UCA', 'Aeropuerto de Pucallpa'],
        'SPTU' => ['PE-MDD', 'Aeropuerto de Puerto Maldonado'],
        'SPST' => ['PE-SAM', 'Aeropuerto de Tarapoto'],
        'SPPY' => ['PE-AMA', 'Aeropuerto de Chachapoyas'],
    ];

    public function consultar(): array
    {
        $consulta = Cache::get(self::CONSULTA);
        if ($consulta !== null) {
            return $consulta;
        }

        $previo = Cache::get(self::RESPALDO);
        if ($previo === null) {
            return $this->refrescar();
        }

        defer(fn () => $this->refrescar(), self::CONSULTA);

        return array_replace($previo, ['desactualizado' => true]);
    }

    public function refrescar(): array
    {
        $previo = Cache::get(self::RESPALDO, $this->vacio());

        return Cache::get(self::CONSULTA) ?? Cache::lock(self::CONSULTA.':actualizar', 10)->get(
            fn (): array => Cache::get(self::CONSULTA) ?? $this->actualizar($previo)
        ) ?: array_replace($previo, ['desactualizado' => true]);
    }

    private function actualizar(array $previo): array
    {
        try {
            $respuesta = Http::acceptJson()->connectTimeout(2)->timeout(4)->get(self::API, [
                'ids' => implode(',', array_keys(self::ESTACIONES)),
                'format' => 'json',
                'hours' => 6,
            ]);
            $registros = match ($respuesta->status()) {
                200 => $respuesta->json(),
                204 => [],
                default => null,
            };
        } catch (ConnectionException) {
            $registros = null;
        }

        if (! is_array($registros) || ! array_is_list($registros)) {
            $resultado = array_replace($previo, ['disponible' => false, 'desactualizado' => $previo['consultado_en'] !== null]);
            Cache::put(self::CONSULTA, $resultado, 60);

            return $resultado;
        }

        $resultado = array_replace($this->vacio(), [
            'disponible' => true,
            'consultado_en' => now(self::ZONA_HORARIA)->toIso8601String(),
            'estaciones' => $this->normalizar($registros),
        ]);

        Cache::put(self::CONSULTA, $resultado, 300);
        Cache::put(self::RESPALDO, $resultado, 3600);

        return $resultado;
    }

    /**
     * @param  list<mixed>  $registros
     */
    private function normalizar(array $registros): array
    {
        $ahora = CarbonImmutable::now(self::ZONA_HORARIA);
        $desde = $ahora->subHours(6)->timestamp;
        $hasta = $ahora->addMinutes(5)->timestamp;
        $ordenados = [];
        foreach ($registros as $registro) {
            if (! is_array($registro)) {
                continue;
            }
            $codigo = $registro['icaoId'] ?? null;
            $observadoEn = $registro['obsTime'] ?? null;
            $latitud = $registro['lat'] ?? null;
            $longitud = $registro['lon'] ?? null;
            if (! is_string($codigo) || ! isset(self::ESTACIONES[$codigo])
                || ! is_int($observadoEn) || $observadoEn < $desde || $observadoEn > $hasta
                || ! is_numeric($latitud) || $latitud < -19 || $latitud > 1
                || ! is_numeric($longitud) || $longitud < -82 || $longitud > -67) {
                continue;
            }

            $codigoMeteorologico = $registro['wxString'] ?? null;
            $codigoMeteorologico = is_string($codigoMeteorologico) ? trim($codigoMeteorologico) : '';
            $condicion = $this->condicion($codigoMeteorologico);
            [$region, $nombre] = self::ESTACIONES[$codigo];
            $ordenados[$codigo][$observadoEn] = [
                'codigo' => $codigo,
                'region' => $region,
                'nombre' => $nombre,
                'lat' => (float) $latitud,
                'lon' => (float) $longitud,
                'observado_en' => CarbonImmutable::createFromTimestamp($observadoEn, self::ZONA_HORARIA)->toIso8601String(),
                'datos_url' => 'https://aviationweather.gov/data/metar/?id='.$codigo,
            ] + $condicion;
        }

        $estaciones = [];
        foreach (array_keys(self::ESTACIONES) as $codigo) {
            $informes = $ordenados[$codigo] ?? [];
            if ($informes === []) {
                continue;
            }

            krsort($informes, SORT_NUMERIC);
            $actual = reset($informes);
            $ultimaLluvia = collect($informes)->firstWhere('lluvia', '===', true);
            $estaciones[] = $actual + ['ultima_lluvia_en' => $ultimaLluvia['observado_en'] ?? null];
        }

        return $estaciones;
    }

    /**
     * @return array{condicion: string, lluvia: ?bool, tormenta: ?bool}
     */
    private function condicion(string $codigo): array
    {
        if ($codigo === '' || $codigo === '//') {
            return ['condicion' => 'Sin fenómeno de tiempo presente informado', 'lluvia' => null, 'tormenta' => null];
        }

        $lluvia = false;
        $cercana = false;
        $tormenta = false;
        $nivel = 0;
        foreach (preg_split('/\s+/', $codigo, -1, PREG_SPLIT_NO_EMPTY) as $fenomeno) {
            $principal = ltrim($fenomeno, '+-');
            if (str_starts_with($principal, 'RE')) {
                continue;
            }
            $tormenta = $tormenta || str_contains($principal, 'TS');
            if (str_starts_with($principal, 'VC')) {
                $cercana = $cercana || str_contains($principal, 'SH') || str_contains($principal, 'RA');

                continue;
            }
            if (str_contains($principal, 'RA') || str_contains($principal, 'DZ')) {
                $lluvia = true;
                $nivel = max($nivel, match ($fenomeno[0]) {
                    '+' => 3,
                    '-' => 1,
                    default => 2,
                });
            }
        }
        $intensidad = [1 => 'ligera', 2 => 'moderada', 3 => 'fuerte'][$nivel] ?? '';

        return [
            'condicion' => match (true) {
                $tormenta && $lluvia => 'Tormenta y lluvia '.$intensidad.' reportadas',
                $tormenta && str_contains($codigo, 'VCTS') => 'Tormenta reportada en las cercanías',
                $tormenta => 'Tormenta reportada',
                $lluvia => 'Lluvia '.$intensidad.' reportada',
                $cercana => 'Chubascos reportados en las cercanías',
                default => 'Sin lluvia reportada en la estación',
            },
            'lluvia' => $lluvia,
            'tormenta' => $tormenta,
        ];
    }

    private function vacio(): array
    {
        return [
            'fuente' => 'NOAA Aviation Weather Center · METAR',
            'fuente_url' => 'https://aviationweather.gov/data/api/',
            'disponible' => false,
            'desactualizado' => false,
            'consultado_en' => null,
            'estaciones' => [],
        ];
    }
}
