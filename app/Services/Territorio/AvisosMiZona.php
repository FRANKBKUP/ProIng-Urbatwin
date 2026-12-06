<?php

namespace App\Services\Territorio;

use Carbon\CarbonImmutable;
use DOMDocument;
use DOMXPath;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AvisosMiZona
{
    private const PAGINA_QUEBRADAS = 'https://www.senamhi.gob.pe/main.php?dp=lima&p=aviso-activacion-quebrada';

    private const WFS_QUEBRADAS = 'https://idesep.senamhi.gob.pe/geoserver/g_acti_quebrada/ows';

    private const BOLETIN_LLUVIAS = 'https://portal.indeci.gob.pe/emergencias/boletin-informativo-de-aviso-de-corto-plazo-ante-lluvias-intensas-n339-2026-indeci-coen/';

    private const PROVINCIAS_BOLETIN_339 = [
        'PE-AMA' => 'Bagua, Bongará, Chachapoyas, Condorcanqui, Luya, Rodríguez de Mendoza, Utcubamba',
        'PE-ANC' => 'Aija, Antonio Raymondi, Asunción, Bolognesi, Carhuaz, Carlos Fermín Fitzcarrald, Casma, Corongo, Huaraz, Huari, Huarmey, Huaylas, Mariscal Luzuriaga, Ocros, Pallasca, Pomabamba, Recuay, Santa, Sihuas, Yungay',
        'PE-APU' => 'Chincheros',
        'PE-ARE' => 'Arequipa, Camaná, Caravelí, Caylloma, Islay',
        'PE-AYA' => 'Huamanga, Huanta, La Mar',
        'PE-CAJ' => 'Cajabamba, Cajamarca, Celendín, Chota, Contumazá, Cutervo, Hualgayoc, Jaén, San Ignacio, San Marcos, San Miguel, San Pablo, Santa Cruz',
        'PE-CAL' => 'Callao',
        'PE-CUS' => 'Calca, La Convención, Paucartambo, Quispicanchi, Urubamba',
        'PE-HUV' => 'Acobamba, Angaraes, Castrovirreyna, Churcampa, Huancavelica, Huaytará, Tayacaja',
        'PE-HUC' => 'Ambo, Dos de Mayo, Huacaybamba, Huamalíes, Huánuco, Lauricocha, Marañón, Pachitea, Yarowilca',
        'PE-ICA' => 'Nasca',
        'PE-JUN' => 'Chanchamayo, Chupaca, Concepción, Huancayo, Jauja, Junín, Satipo, Tarma, Yauli',
        'PE-LAL' => 'Bolívar, Chepén, Gran Chimú, Julcán, Otuzco, Pacasmayo, Pataz, Sánchez Carrión, Santiago de Chuco, Trujillo, Virú',
        'PE-LAM' => 'Chiclayo, Ferreñafe, Lambayeque',
        'PE-LIM' => 'Barranca, Cajatambo, Canta, Cañete, Huaral, Huarochirí, Huaura, Lima, Oyón, Yauyos',
        'PE-LMA*' => 'Lima',
        'PE-LOR' => 'Datem del Marañón',
        'PE-MDD' => 'Manu, Tambopata',
        'PE-MOQ' => 'Ilo, Mariscal Nieto',
        'PE-PAS' => 'Daniel Alcides Carrión, Pasco',
        'PE-PIU' => 'Ayabaca, Huancabamba, Morropón, Paita, Piura, Sechura, Sullana, Talara',
        'PE-PUN' => 'Carabaya, San Antonio de Putina, Sandia',
        'PE-SAM' => 'Mariscal Cáceres, Moyobamba, Rioja, Tocache',
        'PE-TAC' => 'Jorge Basadre, Tacna',
        'PE-TUM' => 'Contralmirante Villar, Tumbes, Zarumilla',
    ];

    public function consultar(array $territorio, float $longitud, float $latitud): array
    {
        $ahora = CarbonImmutable::now('America/Lima');
        $avisos = [];
        $estado = 'sin_cobertura';
        $boletin = $this->lluviasBoletin($territorio, $ahora);
        if ($boletin !== null) {
            $avisos[] = $boletin;
            $estado = 'consultado';
        }

        if ($territorio['distrito'] && $territorio['provincia'] && $territorio['region']) {
            $quebradas = $this->quebradas($territorio, $ahora, $longitud, $latitud);
            if ($quebradas['aviso'] !== null) {
                $avisos[] = $quebradas['aviso'];
            }
            if ($estado !== 'consultado') {
                $estado = $quebradas['estado'];
            }
        }

        return ['avisos' => $avisos, 'avisos_estado' => $estado];
    }

    private function lluviasBoletin(array $territorio, CarbonImmutable $ahora): ?array
    {
        $inicio = CarbonImmutable::parse('2026-12-06T13:00:00-05:00');
        $fin = $inicio->addDay();
        $nombradas = self::PROVINCIAS_BOLETIN_339[$territorio['region_codigo']] ?? '';
        $provincia = $this->nombre($territorio['provincia'] ?? '');
        if ($provincia === '' || $ahora->lessThan($inicio) || $ahora->greaterThanOrEqualTo($fin)
            || ! in_array($provincia, array_map($this->nombre(...), explode(', ', $nombradas)), true)) {
            return null;
        }

        return [
            'titulo' => 'Aviso por lluvias intensas',
            'desde' => $inicio->toIso8601String(),
            'hasta' => $fin->toIso8601String(),
            'url' => self::BOLETIN_LLUVIAS,
            'fuente' => 'SENAMHI · Boletín COEN–INDECI 339',
            'tipo' => 'lluvias',
            'ambito' => 'Sectores de la provincia de '.$territorio['provincia'],
            'nivel' => null,
        ];
    }

    private function quebradas(array $territorio, CarbonImmutable $ahora, float $longitud, float $latitud): array
    {
        $fecha = $ahora->toDateString().':'.$ahora->hour;
        $vigencia = Cache::remember('mi-zona:vigencia-quebradas:'.$fecha, 600, fn () => $this->leerVigencia());
        $inicio = isset($vigencia['inicio']) ? CarbonImmutable::parse($vigencia['inicio']) : null;
        $fin = $inicio?->addHours($vigencia['duracion']);
        if ($inicio === null || $ahora->lessThan($inicio) || $ahora->greaterThanOrEqualTo($fin)) {
            return ['estado' => 'fuente_no_disponible', 'aviso' => null];
        }

        $region = match ($territorio['region_codigo']) {
            'PE-LMA*' => 'LIMA',
            'PE-CAL' => 'CALLAO',
            default => $this->nombre($territorio['region']),
        };
        $lugar = ['nombdep' => $region, 'nombprov' => $this->nombre($territorio['provincia']),
            'nombdist' => $this->nombre($territorio['distrito'])];
        $clave = 'mi-zona:quebradas:v2:'.$inicio->toDateString().':'.hash('sha256', implode('|', $lugar));
        $zonas = Cache::remember($clave, 600, fn () => $this->leerQuebradas($lugar, $inicio->toDateString()));
        if (! $zonas['disponible'] || $zonas['nivel'] === null) {
            return ['estado' => $zonas['disponible'] ? 'consultado' : 'fuente_no_disponible', 'aviso' => null];
        }

        $mapa = $this->cartografia($zonas['geometrias'], $longitud, $latitud);

        return ['estado' => 'consultado', 'aviso' => [
            'titulo' => 'Posible activación de quebradas',
            'desde' => $inicio->toIso8601String(),
            'hasta' => $fin->toIso8601String(),
            'url' => self::PAGINA_QUEBRADAS,
            'fuente' => 'SENAMHI · IDESEP',
            'tipo' => 'quebradas',
            'ambito' => 'Sectores del distrito de '.$territorio['distrito'],
            'nivel' => $zonas['nivel'],
            ...$mapa,
        ]];
    }

    private function leerVigencia(): array
    {
        try {
            $respuesta = Http::connectTimeout(2)->timeout(4)->get(self::PAGINA_QUEBRADAS);
        } catch (ConnectionException) {
            return [];
        }
        if (! $respuesta->successful()) {
            return [];
        }

        $documento = new DOMDocument;
        if (! $documento->loadHTML('<?xml encoding="UTF-8">'.$respuesta->body(), LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) {
            return [];
        }

        $pane = (new DOMXPath($documento))->query('//*[@id="nav-aviso"]')->item(0);
        $texto = preg_replace('/\s+/u', ' ', $pane?->textContent ?? '');
        if (! preg_match('/Fecha de inicio:.*?\b(\d{1,2})\s+([a-z]+)\s+(\d{4})\s*[-–]\s*([01]\d|2[0-3]):([0-5]\d)/iu', $texto, $fecha)
            || ! preg_match('/Duraci[oó]n:\s*(\d{1,2})\s*(?:hrs|horas?)/iu', $texto, $duracion)) {
            return [];
        }
        $meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
            'septiembre', 'octubre', 'noviembre', 'diciembre'];
        $mes = array_search(Str::lower($fecha[2]), $meses, true);
        if ($mes === false || ! checkdate($mes + 1, (int) $fecha[1], (int) $fecha[3])
            || (int) $duracion[1] < 1 || (int) $duracion[1] > 48) {
            return [];
        }

        return [
            'inicio' => CarbonImmutable::create((int) $fecha[3], $mes + 1, (int) $fecha[1], (int) $fecha[4], (int) $fecha[5], 0, 'America/Lima')->toIso8601String(),
            'duracion' => (int) $duracion[1],
        ];
    }

    private function leerQuebradas(array $lugar, string $fecha): array
    {
        $cql = implode(' AND ', array_map(fn ($campo, $valor): string => $campo."='".str_replace("'", "''", $valor)."'",
            array_keys($lugar), $lugar));
        $falla = ['disponible' => false, 'nivel' => null, 'geometrias' => []];
        try {
            $respuesta = Http::acceptJson()->connectTimeout(2)->timeout(4)->get(self::WFS_QUEBRADAS, [
                'service' => 'WFS', 'version' => '2.0.0', 'request' => 'GetFeature', 'typeNames' => 'g_acti_quebrada:view_av_activ_qdra',
                'outputFormat' => 'application/json', 'srsName' => 'EPSG:4326',
                'propertyName' => 'nivel,fecha,nombdep,nombprov,nombdist,geom', 'CQL_FILTER' => $cql,
                'count' => 400,
            ]);
        } catch (ConnectionException) {
            return $falla;
        }
        $datos = $respuesta->successful() ? $respuesta->json() : null;
        if (! is_array($datos['features'] ?? null) || ($datos['totalFeatures'] ?? 0) > count($datos['features'])) {
            return $falla;
        }

        $nivel = null;
        $geometrias = [];
        foreach ($datos['features'] as $feature) {
            $propiedades = $feature['properties'] ?? [];
            if (rtrim($propiedades['fecha'] ?? '', 'Z') !== $fecha) {
                return $falla;
            }
            foreach ($lugar as $campo => $valor) {
                if ($this->nombre($propiedades[$campo] ?? '') !== $valor) {
                    return $falla;
                }
            }
            if (preg_match('/^Nivel ([234])$/D', $propiedades['nivel'] ?? '', $coincidencia)) {
                $nivel = max($nivel ?? 0, (int) $coincidencia[1]);
                $geometria = $feature['geometry'] ?? [];
                if (in_array($geometria['type'] ?? null, ['Polygon', 'MultiPolygon'], true) && ! empty($geometria['coordinates'])) {
                    $geometrias[] = $geometria;
                }
            }
        }

        return ['disponible' => true, 'nivel' => $nivel, 'geometrias' => $geometrias];
    }

    private function cartografia(array $geometrias, float $longitud, float $latitud): array
    {
        if ($geometrias === []) {
            return ['geometria' => null, 'coincide_punto' => null];
        }

        $mapa = DB::selectOne(<<<'SQL'
            WITH zonas AS (
                SELECT ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(g::text), 4326)), 3) AS geom
                FROM jsonb_array_elements(?::jsonb) g
            )
            SELECT ST_AsGeoJSON(ST_Multi(ST_CollectionExtract(ST_UnaryUnion(ST_Collect(ST_SimplifyPreserveTopology(geom, 0.00035))), 3)), 5) AS geometria,
                   bool_or(ST_Covers(geom, ST_SetSRID(ST_MakePoint(?, ?), 4326))) AS coincide
            FROM zonas WHERE NOT ST_IsEmpty(geom)
            SQL, [json_encode($geometrias, JSON_THROW_ON_ERROR), $longitud, $latitud]);

        return [
            'geometria' => $mapa->geometria === null ? null : json_decode($mapa->geometria, true, flags: JSON_THROW_ON_ERROR),
            'coincide_punto' => $mapa->coincide,
        ];
    }

    private function nombre(string $nombre): string
    {
        return Str::upper(trim(Str::ascii($nombre)));
    }
}
