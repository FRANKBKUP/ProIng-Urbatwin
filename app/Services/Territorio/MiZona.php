<?php

namespace App\Services\Territorio;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class MiZona
{
    private const BUSCADOR = 'https://photon.komoot.io/api/';

    public function __construct(private AtlasTerritorial $atlas, private AvisosMiZona $avisos) {}

    public function buscar(string $referencia, ?string $departamento): ?array
    {
        $region = $departamento === null ? null : DB::table('geo.departamentos')
            ->where('codigo', $departamento)->value('nombre');
        $consulta = implode(', ', array_filter([$referencia, $region, 'Perú']));
        $clave = 'mi-zona:photon:'.hash('sha256', Str::lower($consulta));
        $previos = Cache::get($clave);
        if (is_array($previos)) {
            return $previos;
        }

        $limite = RateLimiter::attempt('mi-zona:photon-global', 36, fn () => $this->buscarReferencias($consulta), 60);
        if (! is_array($limite)) {
            return null;
        }

        Cache::put($clave, $limite, now()->addHours(12));

        return $limite;
    }

    public function leer(int $usuario): ?array
    {
        $cifrado = DB::table('app.mi_zona_geografica')->where('usuario_id', $usuario)->value('datos');

        return $cifrado === null ? null : json_decode(Crypt::decryptString($cifrado), true, flags: JSON_THROW_ON_ERROR);
    }

    /**
     * @param  array{direccion: string, longitud: float, latitud: float}  $zona
     */
    public function guardar(int $usuario, array $zona): void
    {
        DB::table('app.mi_zona_geografica')->upsert([
            'usuario_id' => $usuario,
            'datos' => Crypt::encryptString(json_encode($zona, JSON_THROW_ON_ERROR)),
            'actualizado_en' => now(),
        ], ['usuario_id'], ['datos', 'actualizado_en']);
    }

    public function eliminar(int $usuario): void
    {
        DB::table('app.mi_zona_geografica')->where('usuario_id', $usuario)->delete();
    }

    public function evaluar(float $longitud, float $latitud): array
    {
        $ficha = $this->atlas->ficha($longitud, $latitud);
        $region = (array) $ficha['departamento'];
        $capas = collect($ficha['capas']);
        $escenario = $capas->first(fn (object $capa): bool => str_starts_with($capa->codigo, 'riesgo-inundacion-') && $capa->categoria !== null);
        $referencia = $escenario ?? $capas->first(fn (object $capa): bool => $capa->tipo === 'riesgo' && is_string($capa->ubigeo) && preg_match('/^\d{6}$/D', $capa->ubigeo));
        $ubigeo = $referencia?->ubigeo;
        $territorio = [
            'distrito' => $referencia?->distrito,
            'provincia' => $ficha['provincia']?->nombre,
            'region' => $region['nombre'] ?? null,
            'region_codigo' => $region['codigo'] ?? null,
            'ubigeo' => $ubigeo,
            'geometria' => $ubigeo === null ? null : $this->atlas->distrito($ubigeo)['geometria'],
        ];
        $riesgo = $escenario === null ? null : [
            'codigo' => $escenario->codigo,
            'nivel' => $escenario->categoria,
            'titulo' => $escenario->titulo,
            'periodo' => $escenario->periodo,
            'fuente' => 'CENEPRED · SIGRID',
            'url' => $escenario->ficha_url,
            'ambito' => 'distrital',
        ];

        return [
            'territorio' => $territorio,
            'riesgo' => $riesgo,
            ...$this->avisos->consultar($territorio, $longitud, $latitud),
            'evaluado_en' => now('America/Lima')->toIso8601String(),
        ];
    }

    private function buscarReferencias(string $consulta): ?array
    {
        try {
            $respuesta = Http::acceptJson()->connectTimeout(2)->timeout(4)->get(self::BUSCADOR, [
                'q' => $consulta, 'countrycode' => 'PE', 'bbox' => '-82,-19,-68,0', 'limit' => 8,
            ]);
        } catch (ConnectionException) {
            return null;
        }
        $features = $respuesta->successful() ? $respuesta->json('features') : null;
        if (! is_array($features)) {
            return null;
        }

        return collect($features)->map(function (array $item): ?array {
            $datos = $item['properties'] ?? [];
            $coordenadas = $item['geometry']['coordinates'] ?? [];
            if (($datos['countrycode'] ?? null) !== 'PE' || ($item['geometry']['type'] ?? null) !== 'Point'
                || ! is_numeric($coordenadas[0] ?? null) || ! is_numeric($coordenadas[1] ?? null)) {
                return null;
            }
            if (! in_array($datos['type'] ?? null, ['street', 'district', 'city', 'locality', 'county', 'other', 'house'], true)
                || isset($datos['housenumber'])) {
                return null;
            }
            $longitud = (float) $coordenadas[0];
            $latitud = (float) $coordenadas[1];
            if ($longitud < -82 || $longitud > -68 || $latitud < -19 || $latitud > 0) {
                return null;
            }
            $nombre = implode(', ', array_unique(array_filter([
                $datos['name'] ?? $datos['street'] ?? null, $datos['locality'] ?? null,
                $datos['district'] ?? $datos['city'] ?? null, $datos['county'] ?? null, $datos['state'] ?? null,
            ], fn ($valor): bool => is_string($valor) && $valor !== '')));

            return $nombre === '' ? null : ['nombre' => $nombre, 'longitud' => $longitud, 'latitud' => $latitud];
        })->filter()->unique('nombre')->take(6)->values()->all();
    }
}
