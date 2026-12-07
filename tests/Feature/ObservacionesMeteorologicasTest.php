<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ObservacionesMeteorologicasTest extends TestCase
{
    private const NOAA = 'https://aviationweather.gov/api/data/metar?*';

    public function test_el_visor_publico_distingue_lluvia_reportada_en_una_estacion_de_chubascos_en_las_cercanias(): void
    {
        $this->travelTo(now('America/Lima')->setDate(2026, 12, 6)->setTime(14, 30));
        $ayer = ['icaoId' => 'SPPP', 'obsTime' => now()->subDay()->timestamp, 'lat' => -5.21, 'lon' => -80.61];
        Http::preventStrayRequests();
        Http::fake([self::NOAA => Http::response([
            $this->parte('SPUR', 'VCSH', minutosAtras: 30),
            $this->parte('SPUR', '-RA', minutosAtras: 90),
            $this->parte('SPUR', '+TSRA', minutosAtras: 410),
            $this->parte('SPHI', '+TSRA', minutosAtras: 410),
            $this->parte('SPYL', '+TSRA', minutosAtras: 20),
            $this->parte('SPME', null, minutosAtras: 20),
            $ayer,
        ])]);

        $this->getJson(route('geo.lluvia.observada'))
            ->assertOk()
            ->assertJsonPath('disponible', true)
            ->assertJsonCount(3, 'estaciones')
            ->assertJsonPath('estaciones.0.codigo', 'SPUR')
            ->assertJsonPath('estaciones.0.region', 'PE-PIU')
            ->assertJsonPath('estaciones.0.observado_en', '2026-12-06T14:00:00-05:00')
            ->assertJsonPath('estaciones.0.lluvia', false)
            ->assertJsonPath('estaciones.0.condicion', 'Chubascos reportados en las cercanías')
            ->assertJsonPath('estaciones.0.ultima_lluvia_en', '2026-12-06T13:00:00-05:00')
            ->assertJsonPath('estaciones.1.lluvia', true)
            ->assertJsonPath('estaciones.1.tormenta', true)
            ->assertJsonPath('estaciones.2.lluvia', null);
        $this->getJson(route('geo.lluvia.observada'))->assertOk();
        Http::assertSentCount(1);
    }

    public function test_el_visor_conserva_la_hora_de_la_observacion_si_noaa_no_responde(): void
    {
        $this->travelTo(now('America/Lima')->setDate(2026, 12, 6)->setTime(14, 30));
        Http::preventStrayRequests();
        Http::fake([self::NOAA => Http::sequence()->push([$this->parte('SPUR', '-RA', minutosAtras: 30)])->pushStatus(503)]);
        $this->getJson(route('geo.lluvia.observada'))->assertOk();
        $this->travel(6)->minutes();

        $this->getJson(route('geo.lluvia.observada'))->assertOk()->assertJsonPath('desactualizado', true);
        $this->getJson(route('geo.lluvia.observada'))
            ->assertOk()
            ->assertJsonPath('disponible', false)
            ->assertJsonPath('desactualizado', true)
            ->assertJsonPath('consultado_en', '2026-12-06T14:30:00-05:00')
            ->assertJsonPath('estaciones.0.observado_en', '2026-12-06T14:00:00-05:00');
        Http::assertSentCount(2);
    }

    public function test_la_tarea_programada_alimenta_las_consultas_sin_visitas_al_visor(): void
    {
        $this->freezeTime();
        Http::preventStrayRequests();
        Http::fake([
            self::NOAA => Http::response([$this->parte('SPUR', '-RA', minutosAtras: 5)]),
            'https://portal.indeci.gob.pe/emergencias/feed/' => Http::response('<rss version="2.0"><channel><title>COEN</title></channel></rss>'),
            'https://rpp.pe/feed/peru' => Http::response('<rss version="2.0"><channel><title>RPP</title></channel></rss>'),
        ]);

        $this->artisan('urbantwin:actualizar-fuentes')->assertSuccessful();
        $this->getJson(route('geo.lluvia.observada'))->assertOk()->assertJsonPath('estaciones.0.codigo', 'SPUR');
        $this->getJson(route('geo.actualidad'))->assertOk()->assertJsonPath('disponible', true);
        Http::assertSentCount(3);
    }

    private function parte(string $estacion, ?string $codigo, int $minutosAtras): array
    {
        return [
            'icaoId' => $estacion,
            'obsTime' => now()->subMinutes($minutosAtras)->timestamp,
            'wxString' => $codigo,
            'lat' => -5.206,
            'lon' => -80.616,
        ];
    }
}
