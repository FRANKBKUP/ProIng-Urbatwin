<?php

use App\Http\Controllers\MiZonaController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'rol:Consulta,Analista,Administrador'])
    ->prefix('api/geo/mi-zona')->name('geo.mi-zona.')->group(function () {
        Route::get('/', [MiZonaController::class, 'mostrar'])
            ->middleware('throttle:40,1,mi-zona-lectura-')->name('mostrar');
        Route::post('/buscar', [MiZonaController::class, 'buscar'])
            ->middleware('throttle:12,1,mi-zona-busqueda-')->name('buscar');
        Route::post('/evaluar', [MiZonaController::class, 'evaluar'])
            ->middleware('throttle:30,1,mi-zona-evaluacion-')->name('evaluar');
        Route::put('/', [MiZonaController::class, 'guardar'])
            ->middleware('throttle:12,1,mi-zona-cambios-')->name('guardar');
        Route::delete('/', [MiZonaController::class, 'eliminar'])
            ->middleware('throttle:12,1,mi-zona-cambios-')->name('eliminar');
    });
