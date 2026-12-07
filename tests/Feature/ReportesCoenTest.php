<?php

namespace Tests\Feature;

use App\Services\Territorio\AtlasTerritorial;
use App\Services\Territorio\PrensaMeteorologica;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCaseConBD;

class ReportesCoenTest extends TestCaseConBD
{
    private const CANAL = 'https://portal.indeci.gob.pe/emergencias/feed/';

    public function test_el_canal_filtra_reportes_de_lluvia_y_distingue_los_avisos(): void
    {
        $this->aislarPrensa();
        Http::preventStrayRequests();
        Http::fake([self::CANAL => Http::response($this->canal())]);

        $this->getJson('/api/geo/actualidad')
            ->assertOk()->assertJsonCount(2, 'reportes')->assertJsonPath('disponible', true)
            ->assertJsonPath('reportes.0.tipo', 'aviso')->assertJsonPath('reportes.0.region', 'AREQUIPA')
            ->assertJsonPath('reportes.1.tipo', 'desborde')->assertJsonPath('reportes.1.region', 'SAN MARTÍN')
            ->assertJsonPath('reportes.1.corte', '2026-12-04T12:34:00-05:00');
        $this->getJson('/api/geo/actualidad')->assertOk();
        Http::assertSentCount(1);
    }

    public function test_el_canal_conserva_reportes_previos_si_la_fuente_deja_de_responder(): void
    {
        $this->aislarPrensa();
        Http::preventStrayRequests();
        Http::fake([self::CANAL => Http::sequence()->push($this->canal())->pushStatus(503)]);

        $this->actingAs($this->usuario('Consulta'))->getJson('/api/geo/actualidad')->assertOk()->assertJsonPath('disponible', true);
        $this->travel(4)->minutes();
        $this->getJson('/api/geo/actualidad')->assertOk()
            ->assertJsonPath('desactualizado', true)->assertJsonPath('disponible', true)->assertJsonCount(2, 'reportes');
        $this->getJson('/api/geo/actualidad')->assertOk()->assertJsonPath('disponible', false)->assertJsonCount(2, 'reportes');
        Http::assertSentCount(2);
    }

    public function test_un_canal_invalido_sin_reportes_previos_indica_fuente_indisponible(): void
    {
        $this->aislarPrensa();
        Http::preventStrayRequests();
        Http::fake([self::CANAL => Http::response('<html>Error</html>')]);

        $this->actingAs($this->usuario('Consulta'))->getJson('/api/geo/actualidad')
            ->assertOk()->assertJsonPath('disponible', false)->assertJsonPath('consultado_en', null)->assertJsonCount(0, 'reportes');
        Http::assertSentCount(1);
    }

    public function test_busca_en_coen_por_distrito_y_conserva_la_copia_si_falla_el_archivo(): void
    {
        $this->travelTo(now('America/Lima')->setDate(2026, 12, 5)->setTime(15, 0));
        DB::insert("INSERT INTO geo.departamentos (codigo, nombre, geom)
            VALUES ('PE-LAM', 'Lambayeque', ST_Multi(ST_MakeEnvelope(-80, -7, -79, -6, 4326)))");
        Cache::put(AtlasTerritorial::CACHE_DISTRITOS, [
            ['ubigeo' => '140205', 'nombre' => 'Pitipo', 'provincia' => 'Ferreñafe', 'region' => 'PE-LAM'],
            ['ubigeo' => '140204', 'nombre' => 'Mesones Muro', 'provincia' => 'Ferreñafe', 'region' => 'PE-LAM'],
        ], 3600);
        Http::preventStrayRequests();
        Http::fake(['https://portal.indeci.gob.pe/informe/*' => Http::sequence()->push(<<<'HTML'
            <html><head><meta charset="utf-8"></head><body>
                <form id="form-alert"></form>
                <h3><a href="https://portal.indeci.gob.pe/emergencias/pitipo/">Reporte N.° 1 – 3/12/2026 / COEN – INDECI / 22:15 HORAS (Reporte N.° 1) LLUVIAS INTENSAS EN EL DISTRITO DE PÍTIPO – LAMBAYEQUE</a></h3>
                <h3><a href="https://portal.indeci.gob.pe/emergencias/otro-distrito/">Reporte N.° 2 – 4/12/2026 / COEN – INDECI / 22:15 HORAS LLUVIAS INTENSAS EN EL DISTRITO DE MESONES MURO – LAMBAYEQUE</a></h3>
                <h3><a href="https://portal.indeci.gob.pe/emergencias/homonimo/">Reporte N.° 3 – 4/12/2026 / COEN – INDECI / 22:15 HORAS INUNDACION EN EL DISTRITO DE PITIPO – PIURA</a></h3>
            </body></html>
            HTML)->pushStatus(503)]);

        $this->actingAs($this->usuario('Consulta'))->getJson('/api/geo/actualidad?distrito=140205')
            ->assertOk()->assertJsonPath('disponible', true)->assertJsonCount(1, 'reportes')
            ->assertJsonPath('reportes.0.distritos.0', '140205')
            ->assertJsonPath('reportes.0.provincia', 'Ferreñafe');
        $this->travel(11)->minutes();
        $this->getJson('/api/geo/actualidad?distrito=140205')->assertOk()
            ->assertJsonPath('disponible', false)->assertJsonPath('desactualizado', true)->assertJsonCount(1, 'reportes');
        Http::assertSent(fn ($request) => str_contains($request->url(), 'title=Pitipo') && str_contains($request->url(), 'anos_alertas=2026'));
        Http::assertSentCount(2);
    }

    private function aislarPrensa(): void
    {
        $this->mock(PrensaMeteorologica::class)->shouldReceive('consultar')->andReturn([]);
    }

    private function canal(): string
    {
        return <<<'XML'
            <rss version="2.0"><channel>
                <item><title>REPORTE COMPLEMENTARIO N.° 16917 – 4/12/2026 / COEN – INDECI / 12:34 HORAS (Reporte N° 2) INUNDACIÓN POR DESBORDE DE RÍO EN PÓLVORA – SAN MARTÍN</title>
                    <link>https://portal.indeci.gob.pe/emergencias/reporte-polvora/</link></item>
                <item><title>REPORTE DE PELIGRO INMINENTE N.° 0151 – 4/12/2026/ COEN – INDECI / 19:29 HORAS (Reporte N.° 1) POR LLUVIAS INTENSAS EN PIÉROLA – AREQUIPA</title>
                    <link>https://portal.indeci.gob.pe/emergencias/aviso-pierola/</link></item>
                <item><title>REPORTE COMPLEMENTARIO N.° 16943 – 4/12/2026 / COEN – INDECI / 19:20 HORAS INCENDIO URBANO – LIMA</title>
                    <link>https://portal.indeci.gob.pe/emergencias/otro-peligro/</link></item>
                <item><title>REPORTE – 4/12/2026 / COEN / 12:34 HORAS INUNDACIÓN – PIURA</title>
                    <link>https://portal.indeci.gob.pe.example.test/emergencias/enlace/</link></item>
            </channel></rss>
            XML;
    }
}
