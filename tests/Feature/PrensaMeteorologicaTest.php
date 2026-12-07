<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCaseConBD;

class PrensaMeteorologicaTest extends TestCaseConBD
{
    public function test_publica_titulares_recientes_por_region_y_conserva_su_fecha_si_la_prensa_no_responde(): void
    {
        $this->travelTo(now('America/Lima')->setDate(2026, 12, 6)->setTime(18, 0));
        DB::statement("INSERT INTO geo.departamentos (codigo, nombre, geom)
            VALUES ('PE-PIU', 'Piura', ST_Multi(ST_MakeEnvelope(-81, -6, -80, -5, 4326))),
                   ('PE-LAM', 'Lambayeque', ST_Multi(ST_MakeEnvelope(-80, -7, -79, -6, 4326)))
            ON CONFLICT (codigo) DO NOTHING");
        Http::preventStrayRequests();
        Http::fake([
            'https://portal.indeci.gob.pe/emergencias/feed/' => Http::response('<rss version="2.0"><channel><title>COEN</title></channel></rss>'),
            'https://rpp.pe/feed/peru' => Http::sequence()->push($this->canal())->pushStatus(503),
        ]);

        $this->getJson(route('geo.actualidad'))->assertOk()->assertJsonCount(0, 'noticias');
        $this->getJson(route('geo.actualidad'))->assertOk()
            ->assertJsonCount(1, 'noticias')
            ->assertJsonPath('noticias.0.tipo', 'prensa')
            ->assertJsonPath('noticias.0.origen', 'RPP Noticias')
            ->assertJsonPath('noticias.0.regiones', ['Lambayeque', 'Piura'])
            ->assertJsonPath('noticias.0.fecha', '2026-12-06')
            ->assertJsonPath('noticias.0.fuentes.0.url', 'https://rpp.pe/peru/actualidad/noticia-de-lluvias-noticia-42')
            ->assertJsonPath('prensa_consultada_en', '2026-12-06T18:00:00-05:00')
            ->assertJsonPath('prensa_disponible', true);

        $this->travel(6)->minutes();
        $this->getJson(route('geo.actualidad'))->assertOk()->assertJsonPath('prensa_desactualizada', true);
        $this->getJson(route('geo.actualidad'))->assertOk()
            ->assertJsonPath('prensa_disponible', false)
            ->assertJsonPath('prensa_consultada_en', '2026-12-06T18:00:00-05:00')
            ->assertJsonCount(1, 'noticias');
        $this->assertCount(2, Http::recorded(fn ($request) => $request->url() === 'https://rpp.pe/feed/peru'));
    }

    private function canal(): string
    {
        return <<<'XML'
            <rss version="2.0"><channel>
                <item><title>Fuertes lluvias en Piura y Lambayeque</title>
                    <link>https://rpp.pe/peru/actualidad/noticia-de-lluvias-noticia-42</link>
                    <pubDate>Sun, 06 Dec 2026 17:00:00 -0500</pubDate></item>
                <item><title>Eventos culturales en Piura</title>
                    <link>https://rpp.pe/peru/actualidad/eventos-noticia-43</link>
                    <pubDate>Sun, 06 Dec 2026 17:00:00 -0500</pubDate></item>
                <item><title>Lluvias en Piura</title>
                    <link>https://rpp.pe.example.test/peru/actualidad/lluvias-noticia-44</link>
                    <pubDate>Sun, 06 Dec 2026 17:00:00 -0500</pubDate></item>
                <item><title>Inundaciones en Piura</title>
                    <link>https://rpp.pe/peru/actualidad/inundaciones-noticia-45</link>
                    <pubDate>Sat, 28 Nov 2026 17:00:00 -0500</pubDate></item>
            </channel></rss>
            XML;
    }
}
