<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCaseConBD;

class MiZonaTest extends TestCaseConBD
{
    private const ZONA = '/api/geo/mi-zona';

    private const WFS = 'https://idesep.senamhi.gob.pe/geoserver/g_acti_quebrada/ows*';

    private const SENAMHI = 'https://www.senamhi.gob.pe/main.php*';

    private const PHOTON = 'https://photon.komoot.io/api/*';

    public function test_la_direccion_y_el_punto_permanecen_cifrados_y_solo_el_titular_puede_consultarlos(): void
    {
        $this->territorio();
        Http::fake([self::SENAMHI => Http::response('', 503)]);
        $zona = ['direccion' => 'Calle de prueba 728', 'longitud' => -80.55, 'latitud' => -5.2];

        $this->getJson(self::ZONA)->assertUnauthorized();
        $titular = $this->usuario('Consulta');
        $this->actingAs($titular)->putJson(self::ZONA, $zona)->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('zona.direccion', $zona['direccion'])
            ->assertJsonPath('evaluacion.territorio.ubigeo', '200104')
            ->assertJsonPath('evaluacion.territorio.geometria.type', 'MultiPolygon')
            ->assertJsonPath('evaluacion.riesgo.nivel', 'Alto')
            ->assertJsonMissingPath('zona.usuario_id');
        $actualizado = [...$zona, 'direccion' => 'Segundo lugar'];
        $this->putJson(self::ZONA, $actualizado)->assertOk()->assertJsonPath('zona.direccion', $actualizado['direccion']);

        $this->assertDatabaseCount('app.mi_zona_geografica', 1);
        $guardado = DB::table('app.mi_zona_geografica')->where('usuario_id', $titular->id)->value('datos');
        $this->assertStringNotContainsString($zona['direccion'], $guardado);
        $this->assertStringNotContainsString($actualizado['direccion'], $guardado);
        $this->assertStringNotContainsString('-80.55', $guardado);
        $this->actingAs($this->usuario('Administrador'))->getJson(self::ZONA)->assertOk()->assertExactJson([
            'zona' => null, 'evaluacion' => null,
        ]);
        $this->deleteJson(self::ZONA)->assertNoContent();
        $this->actingAs($titular)->getJson(self::ZONA)->assertOk()->assertJsonPath('zona.direccion', $actualizado['direccion']);
        $this->deleteJson(self::ZONA)->assertNoContent();
        $this->getJson(self::ZONA)->assertOk()->assertJsonPath('zona', null);
    }

    public function test_buscar_consulta_solo_una_referencia_publica_y_filtra_domicilios_y_resultados_ajenos(): void
    {
        $this->territorio();
        Http::preventStrayRequests();
        $feature = static fn (array $propiedades): array => [
            'geometry' => ['type' => 'Point', 'coordinates' => [-80.62, -5.18]],
            'properties' => $propiedades,
        ];
        Http::fake([self::PHOTON => Http::response(['features' => [
            $feature(['countrycode' => 'PE', 'type' => 'street', 'name' => 'Avenida Grau', 'district' => 'Castilla']),
            $feature(['countrycode' => 'PE', 'type' => 'house', 'housenumber' => '100', 'name' => 'Domicilio']),
            $feature(['countrycode' => 'EC', 'type' => 'street', 'name' => 'Otro país']),
        ]])]);

        $this->actingAs($this->usuario('Consulta'));
        $this->postJson(self::ZONA.'/buscar', ['referencia' => 'Avenida Grau 100', 'departamento' => 'PE-PIU'])
            ->assertUnprocessable()->assertJsonValidationErrors('referencia');
        Http::assertNothingSent();
        $this->postJson(self::ZONA.'/buscar', ['referencia' => 'Avenida Grau', 'departamento' => 'PE-PIU'])
            ->assertOk()->assertJsonCount(1, 'resultados')->assertJsonPath('disponible', true)
            ->assertJsonPath('resultados.0.nombre', 'Avenida Grau, Castilla');
        Http::assertSent(fn (Request $solicitud): bool => $solicitud['q'] === 'Avenida Grau, Piura, Perú'
            && $solicitud['countrycode'] === 'PE');
        $this->postJson(self::ZONA.'/buscar', ['referencia' => 'Avenida Grau', 'departamento' => 'PE-PIU'])->assertOk();
        Http::assertSentCount(1);
    }

    public function test_mi_zona_indica_una_fuente_de_busqueda_caida_sin_inventar_resultados(): void
    {
        Http::preventStrayRequests();
        Http::fake([self::PHOTON => Http::response([], 503)]);

        $this->actingAs($this->usuario('Consulta'))->postJson(self::ZONA.'/buscar', ['referencia' => 'Avenida Grau'])
            ->assertOk()->assertJsonPath('disponible', false)->assertJsonCount(0, 'resultados');
    }

    public function test_una_zona_muestra_avisos_vigentes_por_provincia_y_distrito_con_su_propio_alcance(): void
    {
        $this->territorio();
        $this->travelTo(now('America/Lima')->setDate(2026, 12, 6)->setTime(14, 0));
        Http::preventStrayRequests();
        Http::fake([
            self::SENAMHI => Http::response('<div id="nav-aviso"><b>Fecha de inicio:</b> Domingo 6 diciembre 2026 - 13:00 horas. Duración: <strong>24 hrs</strong></div>'),
            self::WFS => Http::response(['totalFeatures' => 2, 'features' => [
                ['properties' => ['fecha' => '2026-12-06Z', 'nivel' => 'Nivel 2', 'nombdep' => 'PIURA', 'nombprov' => 'PIURA', 'nombdist' => 'CASTILLA']],
                ['properties' => ['fecha' => '2026-12-06Z', 'nivel' => 'Nivel 3', 'nombdep' => 'PIURA', 'nombprov' => 'PIURA', 'nombdist' => 'CASTILLA'],
                    'geometry' => ['type' => 'Polygon', 'coordinates' => [[[-80.7, -5.3], [-80.5, -5.3], [-80.5, -5.15], [-80.7, -5.15], [-80.7, -5.3]]]]],
            ]]),
        ]);

        $this->actingAs($this->usuario('Consulta'))->postJson(self::ZONA.'/evaluar', ['longitud' => -80.55, 'latitud' => -5.2])
            ->assertOk()->assertJsonPath('avisos_estado', 'consultado')->assertJsonCount(2, 'avisos')
            ->assertJsonPath('avisos.0.tipo', 'lluvias')->assertJsonPath('avisos.0.nivel', null)
            ->assertJsonPath('avisos.1.tipo', 'quebradas')->assertJsonPath('avisos.1.nivel', 3)
            ->assertJsonPath('avisos.1.geometria.type', 'MultiPolygon')->assertJsonPath('avisos.1.coincide_punto', true)
            ->assertJsonPath('avisos.1.hasta', '2026-12-07T13:00:00-05:00');
        Http::assertSent(fn (Request $solicitud): bool => str_contains(data_get($solicitud, 'CQL_FILTER', ''), "nombdist='CASTILLA'")
            && ! str_contains($solicitud->url(), '-80.55'));
        $this->travelTo(now('America/Lima')->setDate(2026, 12, 7)->setTime(13, 0));
        $this->postJson(self::ZONA.'/evaluar', ['longitud' => -80.55, 'latitud' => -5.2])
            ->assertOk()->assertJsonPath('avisos_estado', 'fuente_no_disponible')->assertJsonCount(0, 'avisos');
    }

    public function test_no_se_puede_guardar_una_zona_fuera_de_los_limites_terrestres(): void
    {
        Http::preventStrayRequests();

        $this->actingAs($this->usuario('Consulta'))->putJson(self::ZONA, [
            'direccion' => 'Zona sin cobertura', 'longitud' => -81.5, 'latitud' => -16.2,
        ])->assertUnprocessable()->assertJsonValidationErrors('ubicacion');
        $this->assertDatabaseEmpty('app.mi_zona_geografica');
    }

    private function territorio(): void
    {
        DB::insert("INSERT INTO geo.departamentos (codigo, nombre, geom)
            VALUES ('PE-PIU', 'Piura', ST_Multi(ST_MakeEnvelope(-81, -6, -80, -5, 4326)))");
        DB::insert("INSERT INTO geo.provincias (codigo, departamento, nombre, archivo_sha256, geom)
            VALUES ('PIU01', 'PE-PIU', 'Piura', repeat('a', 64), ST_Multi(ST_MakeEnvelope(-80.8, -5.6, -80.4, -5.1, 4326)))");
        DB::table('geo.temas')->insert([
            'codigo' => 'riesgo-inundacion-prueba', 'tipo' => 'riesgo', 'titulo' => 'Riesgo de inundación', 'periodo' => 'Prueba',
            'fuente' => 'CENEPRED', 'ficha_url' => 'https://example.test/mapa', 'archivo_ruta' => 'test.zip', 'archivo_sha256' => str_repeat('b', 64),
            'notas' => '', 'leyenda' => '[{"clase":3,"nombre":"Alto","color":"#a00"}]',
        ]);
        DB::insert("INSERT INTO geo.zonas_tematicas (tema, clase, distrito, departamento, ubigeo, km2, geom)
            VALUES ('riesgo-inundacion-prueba', 3, 'Castilla', 'Piura', '200104', 1, ST_Multi(ST_MakeEnvelope(-80.7, -5.5, -80.45, -5.15, 4326)))");
    }
}
