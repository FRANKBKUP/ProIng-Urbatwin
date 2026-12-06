<?php

namespace Tests\Feature;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Http;
use Tests\TestCaseConBD;

class PronosticoHorarioTest extends TestCaseConBD
{
    public function test_el_pronostico_recurre_a_gfs_y_conserva_ceros_y_horas_sin_datos(): void
    {
        $corte = CarbonImmutable::parse('2026-12-05T13:00:00-05:00');
        $this->travelTo($corte);
        $fechas = $lluvia = $codigos = [];
        foreach (range(-71, 24) as $hora) {
            $fechas[] = $corte->addHours($hora)->format('Y-m-d\TH:i');
            $lluvia[] = match ($hora) {
                -30 => null,
                3 => 0,
                default => 1.5,
            };
            $codigos[] = $hora === 1 ? 95 : 3;
        }
        Http::preventStrayRequests();
        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([], 503),
            'https://api.open-meteo.com/v1/gfs*' => Http::response(['hourly' => [
                'time' => $fechas, 'precipitation' => $lluvia, 'weather_code' => $codigos,
            ]]),
        ]);
        $this->actingAs($this->usuario('Consulta'));

        $this->getJson('/api/geo/pronostico/PE-PIU?horario=1')->assertOk()
            ->assertJsonPath('lugar', 'Piura ciudad')
            ->assertJsonPath('fuente', 'NOAA GFS · vía Open-Meteo')
            ->assertJsonPath('disponible', true)
            ->assertJsonPath('pasos.0.fecha', '2026-12-05T14:00')
            ->assertJsonPath('pasos.0.tormenta', true)
            ->assertJsonPath('pasos.2.mm', 0)
            ->assertJsonPath('acumulados.0.mm', 36)
            ->assertJsonPath('acumulados.1.mm', null)
            ->assertJsonPath('acumulados.1.completas', 71)
            ->assertJsonCount(24, 'pasos');

        Http::assertSentCount(2);
    }

    public function test_el_pronostico_conserva_la_ultima_serie_fechada_al_fallar_los_modelos(): void
    {
        $corte = CarbonImmutable::parse('2026-12-05T13:00:00-05:00');
        $this->travelTo($corte);
        $fechas = array_map(fn (int $i) => $corte->addHours($i)->format('Y-m-d\TH:i'), range(1, 24));
        Http::preventStrayRequests();
        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::sequence()->push(['hourly' => [
                'time' => $fechas, 'precipitation' => array_fill(0, 24, 2),
                'weather_code' => array_fill(0, 24, 3),
            ]])->push([], 503),
            'https://api.open-meteo.com/v1/gfs*' => Http::response([], 503),
        ]);
        $this->actingAs($this->usuario('Consulta'));
        $url = '/api/geo/pronostico/PE-PIU?horario=1&latitud=-5.17&longitud=-80.63';

        $this->getJson($url)->assertOk()->assertJsonPath('pasos.0.mm', 2);
        $this->travel(16)->minutes();
        $this->getJson($url)->assertOk()
            ->assertJsonPath('desactualizado', true)
            ->assertJsonPath('consultado_en', '2026-12-05T13:00:00-05:00')
            ->assertJsonPath('pasos.0.mm', 2);

        Http::assertSentCount(3);
    }

    public function test_el_pronostico_horario_rechaza_el_punto_incompleto_con_422(): void
    {
        Http::preventStrayRequests();
        $this->actingAs($this->usuario('Consulta'));

        $this->getJson('/api/geo/pronostico/PE-PIU?horario=1&latitud=-5.17')
            ->assertUnprocessable()->assertJsonValidationErrors('longitud');

        Http::assertNothingSent();
    }
}
