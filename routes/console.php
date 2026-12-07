<?php

use App\Services\Territorio\ObservacionesMeteorologicas;
use App\Services\Territorio\PrensaMeteorologica;
use App\Services\Territorio\ReportesCoen;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('urbantwin:actualizar-fuentes', function (
    ObservacionesMeteorologicas $meteorologia, ReportesCoen $coen, PrensaMeteorologica $prensa,
): int {
    $fuentes = [
        'NOAA METAR' => $meteorologia->refrescar(),
        'COEN-INDECI' => $coen->refrescar(),
        'RPP Noticias' => $prensa->refrescar(),
    ];
    $disponibles = true;
    foreach ($fuentes as $fuente => $datos) {
        if ($datos['disponible']) {
            $this->info($fuente.' · '.$datos['consultado_en']);
        } else {
            $this->warn($fuente.' · fuente temporalmente indisponible');
            $disponibles = false;
        }
    }

    return $disponibles ? self::SUCCESS : self::FAILURE;
})->purpose('Actualizar las fuentes públicas de lluvia y emergencias');

Schedule::command('urbantwin:actualizar-fuentes')->everyFiveMinutes()->withoutOverlapping(2)->onOneServer();
