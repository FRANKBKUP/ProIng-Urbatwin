<?php

namespace App\Services\Territorio;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class IncidenciasViales
{
    public const CAUSAS = ['lluvia', 'desborde', 'derrumbe', 'obra', 'accidente', 'manifestacion', 'otro'];

    public const AFECTACIONES = ['bloqueada', 'restringida', 'zona_afectada'];

    public const ESTADOS = ['pendiente', 'confirmado', 'rechazado', 'cerrado'];

    private const TABLA = 'app.incidencias_viales';

    private const HORAS_VIGENCIA = 48;

    public function mapa(array $filtros): array
    {
        $consulta = $this->consulta()
            ->where('estado', 'confirmado')
            ->where('vence_en', '>', now())
            ->when(isset($filtros['causa']), fn (Builder $query) => $query->where('causa', $filtros['causa']))
            ->when(isset($filtros['afectacion']), fn (Builder $query) => $query->where('afectacion', $filtros['afectacion']))
            ->addSelect('referencia_publica as referencia');

        if (isset($filtros['oeste'])) {
            $consulta->whereRaw('ST_Intersects(geom, ST_MakeEnvelope(?, ?, ?, ?, 4326))', [
                $filtros['oeste'], $filtros['sur'], $filtros['este'], $filtros['norte'],
            ]);
        }

        $pagina = $consulta->simplePaginate(100, ['*'], 'pagina', $filtros['pagina'] ?? 1);

        return [
            'type' => 'FeatureCollection',
            'features' => $pagina->getCollection()->map(fn (object $fila): array => [
                'type' => 'Feature',
                'id' => $fila->id,
                'geometry' => json_decode($fila->geometria, true, 16, JSON_THROW_ON_ERROR),
                'properties' => $this->datosPublicos($fila),
            ])->all(),
            'hay_mas' => $pagina->hasMorePages(),
        ];
    }

    public function revision(string $estado, int $numeroPagina): array
    {
        $pagina = $this->consulta()->where('estado', $estado)
            ->addSelect(['referencia', 'referencia_publica', 'detalle', 'estado'])
            ->simplePaginate(30, ['*'], 'pagina', $numeroPagina);

        return [
            'reportes' => $pagina->getCollection()->map(fn (object $fila): array => $this->datosPublicos($fila) + [
                'id' => $fila->id,
                'detalle' => $fila->detalle,
                'referencia_publica' => $fila->referencia_publica,
                'estado' => $fila->estado,
                'geometry' => json_decode($fila->geometria, true, 16, JSON_THROW_ON_ERROR),
            ])->all(),
            'hay_mas' => $pagina->hasMorePages(),
        ];
    }

    public function registrar(int $usuario, array $datos): string
    {
        $ahora = CarbonImmutable::now();
        $observado = isset($datos['observado_en']) ? CarbonImmutable::parse($datos['observado_en'], 'America/Lima') : $ahora;
        $vence = $observado->addHours(self::HORAS_VIGENCIA);
        if ($observado->gt($ahora) || $vence->lte($ahora)) {
            throw ValidationException::withMessages([
                'observado_en' => 'Indica una fecha de observación de las últimas 48 horas.',
            ]);
        }

        $geometria = $this->geometria($datos['puntos'], $datos['afectacion']);
        $geometriaJson = json_encode($geometria, JSON_THROW_ON_ERROR);
        $esValida = DB::selectOne('SELECT ST_IsValid(ST_GeomFromGeoJSON(?)) AS valida', [$geometriaJson])->valida;
        if (! $esValida) {
            throw ValidationException::withMessages([
                'puntos' => 'Dibuja un tramo válido o una zona con bordes que no se crucen.',
            ]);
        }

        $id = (string) Str::uuid();
        DB::insert('INSERT INTO app.incidencias_viales (id, usuario_id, referencia, detalle, causa, afectacion, geom, observado_en, vence_en)
            VALUES (?, ?, ?, ?, ?, ?, ST_SetSRID(ST_GeomFromGeoJSON(?), 4326), ?, ?)', [
            $id, $usuario, $datos['referencia'], $datos['detalle'] ?? null, $datos['causa'], $datos['afectacion'],
            $geometriaJson, $observado->toIso8601String(), $vence->toIso8601String(),
        ]);

        return $id;
    }

    public function resolver(string $id, int $usuario, string $accion, ?string $referenciaPublica): string
    {
        return DB::transaction(function () use ($id, $usuario, $accion, $referenciaPublica): string {
            $consulta = DB::table(self::TABLA)->where('id', $id);
            $reporte = (clone $consulta)->lockForUpdate()->first(['estado', 'vence_en']);
            abort_if($reporte === null, 404, 'La incidencia ya no aparece en la bandeja.');
            abort_unless($reporte->estado === ($accion === 'cerrar' ? 'confirmado' : 'pendiente'), 409,
                'Otra revisión cambió el estado de la incidencia. Actualiza la bandeja.');

            $cambios = ['estado' => match ($accion) {
                'confirmar' => 'confirmado',
                'cerrar' => 'cerrado',
                'rechazar' => 'rechazado',
            }];
            if ($accion === 'confirmar') {
                abort_if(CarbonImmutable::parse($reporte->vence_en)->lte(now()), 409,
                    'La observación caducó. Se necesita una observación nueva para publicarla.');
                $cambios['referencia_publica'] = $referenciaPublica;
                $cambios['confirmado_en'] = now();
            }

            $consulta->update($cambios);
            DB::table('app.auditoria')->insert([
                'usuario_id' => $usuario,
                'accion' => 'incidencia_vial.'.$accion,
                'objeto' => 'incidencia_vial/'.$id,
                'detalle' => json_encode(['estado_anterior' => $reporte->estado, 'estado' => $cambios['estado']], JSON_THROW_ON_ERROR),
            ]);

            return $cambios['estado'];
        });
    }

    private function consulta(): Builder
    {
        return DB::table(self::TABLA)
            ->select(['id', 'causa', 'afectacion', 'observado_en', 'confirmado_en', 'vence_en'])
            ->selectRaw('ST_AsGeoJSON(geom, 7, 0) AS geometria')
            ->orderByDesc('observado_en')->orderByDesc('id');
    }

    private function datosPublicos(object $fila): array
    {
        return [
            'referencia' => $fila->referencia,
            'causa' => $fila->causa,
            'afectacion' => $fila->afectacion,
            'origen' => 'ciudadano',
            'observado_en' => CarbonImmutable::parse($fila->observado_en)->toIso8601String(),
            'confirmado_en' => $fila->confirmado_en ? CarbonImmutable::parse($fila->confirmado_en)->toIso8601String() : null,
            'vence_en' => CarbonImmutable::parse($fila->vence_en)->toIso8601String(),
        ];
    }

    private function geometria(array $coordenadas, string $afectacion): array
    {
        $puntos = array_map(static fn (array $punto): array => [(float) $punto[0], (float) $punto[1]], $coordenadas);
        if (count($puntos) === 1) {
            return ['type' => 'Point', 'coordinates' => $puntos[0]];
        }
        if ($afectacion !== 'zona_afectada') {
            return ['type' => 'LineString', 'coordinates' => $puntos];
        }

        if (end($puntos) === $puntos[0]) {
            array_pop($puntos);
        }
        if (count($puntos) < 3 || count($puntos) > 8) {
            throw ValidationException::withMessages([
                'puntos' => 'Marca un punto o delimita la zona con 3 a 8 vértices.',
            ]);
        }
        $puntos[] = $puntos[0];

        return ['type' => 'Polygon', 'coordinates' => [$puntos]];
    }
}
