<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Auth;
use Tests\TestCaseConBD;

class IncidenciasVialesTest extends TestCaseConBD
{
    private const MAPA = '/api/geo/vias';

    private const REVISION = self::MAPA.'/revision';

    public function test_el_mapa_es_publico_y_la_cuenta_inactiva_no_puede_reportar(): void
    {
        $this->getJson(self::MAPA)->assertOk()->assertJsonPath('type', 'FeatureCollection')->assertJsonCount(0, 'features');
        $this->postJson(self::MAPA, $this->via())->assertUnauthorized();
        $this->getJson(self::REVISION)->assertUnauthorized();

        $this->actingAs($this->usuario('Consulta', false))->postJson(self::MAPA, $this->via())->assertForbidden();
    }

    public function test_una_observacion_requiere_revision_y_el_mapa_publica_solo_la_referencia_revisada(): void
    {
        $ciudadano = $this->usuario('Consulta');
        $this->actingAs($ciudadano);
        $id = $this->postJson(self::MAPA, $this->via())->assertCreated()
            ->assertJsonPath('estado', 'pendiente')->json('id');
        $ruta = self::MAPA.'/'.$id;
        $this->getJson(self::MAPA)->assertJsonCount(0, 'features');
        $this->getJson(self::REVISION)->assertForbidden();
        $this->patchJson($ruta, ['accion' => 'confirmar', 'referencia_publica' => 'Av. Irazola'])->assertForbidden();

        $this->actingAs($this->usuario('Analista'));
        $this->getJson(self::REVISION)->assertOk()->assertJsonPath('reportes.0.id', $id)
            ->assertJsonPath('reportes.0.detalle', 'Detalle que solo debe leer el revisor.');
        $this->patchJson($ruta, ['accion' => 'confirmar'])->assertUnprocessable()->assertJsonValidationErrors('referencia_publica');
        $this->patchJson($ruta, ['accion' => 'confirmar', 'referencia_publica' => 'Av. Irazola'])->assertOk()
            ->assertJsonPath('estado', 'confirmado');
        $this->assertDatabaseHas('app.auditoria', ['accion' => 'incidencia_vial.confirmar', 'objeto' => 'incidencia_vial/'.$id]);
        Auth::logout();

        $this->getJson(self::MAPA.'?oeste=-81&sur=-6&este=-80&norte=-5')->assertOk()
            ->assertJsonPath('features.0.geometry.type', 'LineString')
            ->assertJsonPath('features.0.properties.referencia', 'Av. Irazola')
            ->assertJsonPath('features.0.properties.origen', 'ciudadano')
            ->assertJsonMissingPath('features.0.properties.detalle')
            ->assertJsonMissingPath('features.0.properties.usuario_id')
            ->assertDontSee($ciudadano->email);
        $this->getJson(self::MAPA.'?oeste=-78&sur=-13&este=-76&norte=-11')->assertJsonCount(0, 'features');
        $this->getJson(self::MAPA.'?causa=obra')->assertJsonCount(0, 'features');
        $this->getJson(self::MAPA.'?causa=lluvia&afectacion=bloqueada')->assertJsonCount(1, 'features');

        $this->actingAs($this->admin())->patchJson($ruta, ['accion' => 'cerrar'])->assertOk()->assertJsonPath('estado', 'cerrado');
        $this->getJson(self::MAPA)->assertOk()->assertJsonCount(0, 'features');
        $this->patchJson($ruta, ['accion' => 'cerrar'])->assertConflict();
    }

    public function test_las_incidencias_caducadas_salen_del_mapa_y_no_pueden_publicarse(): void
    {
        $this->actingAs($this->usuario('Consulta'));
        $vigente = $this->postJson(self::MAPA, $this->via())->assertCreated()->json('id');
        $pendiente = $this->postJson(self::MAPA, $this->via())->assertCreated()->json('id');
        $this->actingAs($this->admin());
        $confirmacion = ['accion' => 'confirmar', 'referencia_publica' => 'Cruce inundado'];
        $this->patchJson(self::MAPA.'/'.$vigente, $confirmacion)->assertOk();

        $this->travel(49)->hours();
        $this->getJson(self::MAPA)->assertOk()->assertJsonCount(0, 'features');
        $this->patchJson(self::MAPA.'/'.$pendiente, $confirmacion)->assertConflict();
        $this->patchJson(self::MAPA.'/'.$pendiente, ['accion' => 'rechazar'])->assertOk()->assertJsonPath('estado', 'rechazado');
        $this->travelBack();
    }

    public function test_las_zonas_con_bordes_cruzados_se_rechazan_y_las_validas_se_cierran(): void
    {
        $this->actingAs($this->usuario('Consulta'));
        $zona = ['afectacion' => 'zona_afectada'] + $this->via();
        $this->postJson(self::MAPA, ['puntos' => [[-80.64, -5.19], [-80.62, -5.18], [-80.64, -5.18], [-80.62, -5.19]]] + $zona)
            ->assertUnprocessable()->assertJsonValidationErrors('puntos');

        $id = $this->postJson(self::MAPA, ['puntos' => [[-80.64, -5.19], [-80.62, -5.18], [-80.64, -5.18]]] + $zona)
            ->assertCreated()->json('id');

        $this->actingAs($this->admin())->getJson(self::REVISION)->assertOk()->assertJsonPath('reportes.0.id', $id)
            ->assertJsonPath('reportes.0.geometry.type', 'Polygon')
            ->assertJsonPath('reportes.0.geometry.coordinates.0.3', [-80.64, -5.19]);
    }

    public function test_la_consulta_rechaza_limites_incompletos_y_los_reportes_fuera_de_peru(): void
    {
        $this->getJson(self::MAPA.'?oeste=-80.6')->assertUnprocessable()
            ->assertJsonValidationErrors(['sur', 'este', 'norte']);
        $this->getJson(self::MAPA.'?oeste=-79&sur=-5&este=-80&norte=-6')->assertUnprocessable()
            ->assertJsonValidationErrors([
                'este' => 'El límite este debe quedar al este del límite oeste.',
                'norte' => 'El límite norte debe quedar al norte del límite sur.',
            ]);
        $this->getJson(self::MAPA.'?oeste=-80&sur=-6&este=-80&norte=-6')->assertUnprocessable()
            ->assertJsonValidationErrors(['este', 'norte']);

        $this->actingAs($this->usuario('Consulta'))->postJson(self::MAPA, ['puntos' => [[0, 0]]] + $this->via())
            ->assertUnprocessable()->assertJsonValidationErrors(['puntos.0.0']);
    }

    private function via(): array
    {
        return [
            'referencia' => 'Cruce junto a vivienda particular',
            'causa' => 'lluvia',
            'afectacion' => 'bloqueada',
            'puntos' => [[-80.625, -5.188], [-80.624, -5.187]],
            'detalle' => 'Detalle que solo debe leer el revisor.',
        ];
    }
}
