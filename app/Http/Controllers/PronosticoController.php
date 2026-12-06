<?php

namespace App\Http\Controllers;

use App\Services\Territorio\PronosticoRegional;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PronosticoController extends Controller
{
    public function __invoke(Request $request, string $departamento, PronosticoRegional $pronostico): JsonResponse
    {
        if ($request->boolean('horario')) {
            $entrada = $request->validate([
                'latitud' => ['required_with:longitud', 'numeric', 'between:-19,0'],
                'longitud' => ['required_with:latitud', 'numeric', 'between:-82,-68'],
                'provincia' => ['sometimes', 'regex:/^[A-Z0-9]{1,40}$/D'],
            ]);
            $punto = isset($entrada['latitud'], $entrada['longitud'])
                ? ['latitude' => (float) $entrada['latitud'], 'longitude' => (float) $entrada['longitud']]
                : null;

            return response()->json($pronostico->horario($departamento, $punto, $entrada['provincia'] ?? null));
        }

        return response()->json($pronostico->consultar($departamento));
    }

    public function lluvia(string $producto, string $codigo, PronosticoRegional $pronostico): JsonResponse
    {
        $resultado = match ($producto) {
            'mapa' => $pronostico->mapa($codigo),
            'historico' => $pronostico->historico($codigo),
            'pronostico' => $pronostico->pronostico($codigo),
        };

        return response()->json($resultado);
    }
}
