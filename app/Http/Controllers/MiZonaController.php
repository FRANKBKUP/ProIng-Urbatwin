<?php

namespace App\Http\Controllers;

use App\Services\Territorio\MiZona;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MiZonaController extends Controller
{
    public function __construct(private MiZona $zona) {}

    public function mostrar(Request $request): JsonResponse
    {
        $zona = $this->zona->leer($request->user()->id);

        return $this->json([
            'zona' => $zona,
            'evaluacion' => $zona === null ? null : $this->zona->evaluar($zona['longitud'], $zona['latitud']),
        ]);
    }

    public function buscar(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'referencia' => ['required', 'string', 'min:3', 'max:100', 'regex:/^[\p{L}\p{M} .,\x{27}-]+$/uD'],
            'departamento' => ['nullable', 'string', 'regex:/^PE-[A-Z]{3}\*?$/D', Rule::exists('pgsql.geo.departamentos', 'codigo')],
        ], [
            'referencia.regex' => 'Busca una calle, barrio o referencia pública sin número, correo ni otros datos personales.',
        ]);
        $resultados = $this->zona->buscar($datos['referencia'], $datos['departamento'] ?? null);

        return $this->json([
            'fuente' => 'Photon · © OpenStreetMap',
            'fuente_url' => 'https://www.openstreetmap.org/copyright',
            'disponible' => $resultados !== null,
            'resultados' => $resultados ?? [],
        ]);
    }

    public function evaluar(Request $request): JsonResponse
    {
        $datos = $this->ubicacion($request);

        return $this->json($this->zona->evaluar((float) $datos['longitud'], (float) $datos['latitud']));
    }

    public function guardar(Request $request): JsonResponse
    {
        $datos = $this->ubicacion($request, guardar: true);
        $zona = [
            'direccion' => $datos['direccion'],
            'longitud' => (float) $datos['longitud'],
            'latitud' => (float) $datos['latitud'],
        ];
        $evaluacion = $this->zona->evaluar($zona['longitud'], $zona['latitud']);
        if ($evaluacion['territorio']['region'] === null) {
            throw ValidationException::withMessages(['ubicacion' => 'Selecciona un punto dentro de una zona terrestre del Perú.']);
        }

        $this->zona->guardar($request->user()->id, $zona);

        return $this->json(['zona' => $zona, 'evaluacion' => $evaluacion]);
    }

    public function eliminar(Request $request): Response
    {
        $this->zona->eliminar($request->user()->id);

        return response()->noContent()->header('Cache-Control', 'private, no-store');
    }

    private function ubicacion(Request $request, bool $guardar = false): array
    {
        return $request->validate([
            'longitud' => ['required', 'numeric', 'between:-82,-68'],
            'latitud' => ['required', 'numeric', 'between:-19,0'],
            ...($guardar ? ['direccion' => ['required', 'string', 'max:180']] : []),
        ]);
    }

    private function json(array $datos): JsonResponse
    {
        return response()->json($datos)->header('Cache-Control', 'private, no-store');
    }
}
