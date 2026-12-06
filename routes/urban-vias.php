<?php

use App\Http\Controllers\IncidenciaVialController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/geo/vias')->name('geo.vias.')->group(function (): void {
    Route::get('/', [IncidenciaVialController::class, 'mapa'])
        ->middleware('throttle:120,1,geo-vias-mapa-')->name('mapa');

    Route::post('/', [IncidenciaVialController::class, 'registrar'])
        ->middleware(['auth', 'rol:Consulta,Analista,Administrador', 'throttle:8,1,geo-vias-registrar-'])->name('registrar');

    Route::middleware(['auth', 'rol:Analista,Administrador', 'throttle:60,1,geo-vias-revision-'])->group(function (): void {
        Route::get('/revision', [IncidenciaVialController::class, 'revision'])->name('revision');
        Route::patch('/{reporte}', [IncidenciaVialController::class, 'resolver'])->whereUuid('reporte')->name('resolver');
    });
});
