<?php

namespace App\Http\Controllers;

use App\Services\Territorio\IncidenciasViales;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class IncidenciaVialController extends Controller
{
    public function __construct(private IncidenciasViales $incidencias) {}

    public function mapa(Request $request): JsonResponse
    {
        $filtros = $request->validate([
            'oeste' => ['required_with:sur,este,norte', 'numeric', 'between:-180,180'],
            'sur' => ['required_with:oeste,este,norte', 'numeric', 'between:-90,90'],
            'este' => ['required_with:oeste,sur,norte', 'numeric', 'between:-180,180'],
            'norte' => ['required_with:oeste,sur,este', 'numeric', 'between:-90,90'],
            'causa' => ['sometimes', Rule::in(IncidenciasViales::CAUSAS)],
            'afectacion' => ['sometimes', Rule::in(IncidenciasViales::AFECTACIONES)],
            'pagina' => ['sometimes', 'integer', 'between:1,100'],
        ]);

        if (isset($filtros['oeste'])) {
            $errores = [];
            if ((float) $filtros['este'] <= (float) $filtros['oeste']) {
                $errores['este'] = 'El límite este debe quedar al este del límite oeste.';
            }
            if ((float) $filtros['norte'] <= (float) $filtros['sur']) {
                $errores['norte'] = 'El límite norte debe quedar al norte del límite sur.';
            }
            if ($errores !== []) {
                throw ValidationException::withMessages($errores);
            }
        }

        return response()->json($this->incidencias->mapa($filtros))->header('Cache-Control', 'private, no-store');
    }

    public function registrar(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'referencia' => ['required', 'string', 'max:120'],
            'causa' => ['required', Rule::in(IncidenciasViales::CAUSAS)],
            'afectacion' => ['required', Rule::in(IncidenciasViales::AFECTACIONES)],
            'puntos' => ['required', 'array', 'list', 'min:1', 'max:20'],
            'puntos.*' => ['required', 'array', 'list', 'size:2'],
            'puntos.*.0' => ['required', 'numeric', 'between:-82,-68'],
            'puntos.*.1' => ['required', 'numeric', 'between:-19,1'],
            'detalle' => ['nullable', 'string', 'max:500'],
            'observado_en' => ['nullable', 'date'],
        ]);
        $id = $this->incidencias->registrar($request->user()->id, $datos);

        return response()->json(['id' => $id, 'estado' => 'pendiente'], 201)->header('Cache-Control', 'private, no-store');
    }

    public function revision(Request $request): JsonResponse
    {
        $filtros = $request->validate([
            'estado' => ['sometimes', Rule::in(IncidenciasViales::ESTADOS)],
            'pagina' => ['sometimes', 'integer', 'between:1,100'],
        ]);

        return response()->json($this->incidencias->revision($filtros['estado'] ?? 'pendiente', $filtros['pagina'] ?? 1))
            ->header('Cache-Control', 'private, no-store');
    }

    public function resolver(Request $request, string $reporte): JsonResponse
    {
        $datos = $request->validate([
            'accion' => ['required', Rule::in(['confirmar', 'rechazar', 'cerrar'])],
            'referencia_publica' => ['required_if:accion,confirmar', 'nullable', 'string', 'max:120'],
        ]);
        $estado = $this->incidencias->resolver($reporte, $request->user()->id, $datos['accion'], $datos['referencia_publica'] ?? null);

        return response()->json(['id' => $reporte, 'estado' => $estado])->header('Cache-Control', 'private, no-store');
    }
}
