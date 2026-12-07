<?php

namespace App\Services\Territorio;

use DOMDocument;
use DOMXPath;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use SimpleXMLElement;

class ReportesCoen
{
    private const CONSULTA = 'coen:consulta:v1';

    private const REPORTES = 'coen:reportes:v1';

    private const RSS = 'https://portal.indeci.gob.pe/emergencias/feed/';

    private const ARCHIVO = 'https://portal.indeci.gob.pe/informe/reportes-preliminares-complementarios-emergencias/';

    public function __construct(private AtlasTerritorial $atlas) {}

    /**
     * @return array{reportes: list<array{url: string, titulo: string, corte: string, region: string, tipo: string}>, consultado_en: ?string, disponible: bool, desactualizado?: bool}
     */
    public function consultar(): array
    {
        $consulta = Cache::get(self::CONSULTA);
        if ($consulta !== null) {
            return $consulta;
        }

        $previo = Cache::get(self::REPORTES);
        if ($previo === null) {
            return $this->refrescar();
        }

        defer(fn () => $this->refrescar(), self::CONSULTA);

        return $previo + ['disponible' => true, 'desactualizado' => true];
    }

    public function refrescar(): array
    {
        $previo = Cache::get(self::REPORTES, ['reportes' => [], 'consultado_en' => null]);

        return Cache::get(self::CONSULTA) ?? Cache::lock(self::CONSULTA.':actualizar', 12)->get(
            fn (): array => Cache::get(self::CONSULTA) ?? $this->actualizar($previo)
        ) ?: $previo + ['disponible' => $previo['consultado_en'] !== null, 'desactualizado' => true];
    }

    /**
     * @param  array{region?: string, provincia?: string, distrito?: string}  $filtros
     */
    public function consultarTerritorio(array $filtros): array
    {
        $codigoDistrito = $filtros['distrito'] ?? null;
        $codigoProvincia = $filtros['provincia'] ?? null;
        $codigoRegion = $filtros['region'] ?? null;
        $catalogo = collect($this->atlas->distritos());
        $distrito = $codigoDistrito !== null ? $catalogo->firstWhere('ubigeo', $codigoDistrito) : null;
        $provincia = $codigoProvincia !== null ? $this->atlas->provincias()->firstWhere('codigo', $codigoProvincia) : null;
        $region = $this->atlas->departamentos()->firstWhere('codigo', $distrito['region'] ?? $provincia?->departamento ?? $codigoRegion);
        abort_if(($codigoDistrito && ! $distrito) || ($codigoProvincia && ! $provincia) || ! $region, 404);

        $nombre = $distrito['nombre'] ?? $provincia?->nombre ?? $region->nombre;
        $anio = now('America/Lima')->year;
        $ambito = $codigoDistrito ?? $codigoProvincia ?? $codigoRegion;
        $clave = "coen:archivo:v1:{$anio}:{$ambito}";
        $previo = Cache::get($clave.':guardado', ['reportes' => [], 'consultado_en' => null]);

        return Cache::get($clave) ?? Cache::lock($clave.':consulta', 8)->get(function () use ($clave, $previo, $anio, $nombre, $region, $provincia, $distrito, $catalogo): array {
            $encontrados = null;
            try {
                $titulo = $nombre === 'Municipalidad Metropolitana de Lima' ? 'Lima' : $nombre;
                $respuesta = Http::accept('text/html')->connectTimeout(2)->timeout(5)->get(self::ARCHIVO, [
                    'title' => $titulo, 'anos_alertas' => $anio,
                ]);
                if ($respuesta->ok()) {
                    $encontrados = $this->leerArchivo($respuesta->body());
                }
            } catch (ConnectionException) {
                $encontrados = null;
            }

            $datos = array_replace($previo, ['desactualizado' => $previo['consultado_en'] !== null, 'disponible' => false]);
            if ($encontrados !== null) {
                $lugares = $catalogo->where('region', $region->codigo);
                $reportes = [];
                foreach ($encontrados as $reporte) {
                    $ubicado = $this->vincular($reporte, $region->nombre, $lugares, $distrito['ubigeo'] ?? null, $provincia?->nombre);
                    if ($ubicado !== null) {
                        $reportes[] = $ubicado;
                    }
                }
                $datos = [
                    'reportes' => collect($reportes)->concat($previo['reportes'])->sortByDesc('corte')
                        ->unique('url')->take(24)->values()->all(),
                    'consultado_en' => now('America/Lima')->toIso8601String(),
                    'disponible' => true,
                ];
                Cache::put($clave.':guardado', $datos, now()->addDays(7));
            }
            Cache::put($clave, $datos, $encontrados === null ? 90 : 600);

            return $datos;
        }) ?: array_replace($previo, ['desactualizado' => true, 'disponible' => false]);
    }

    private function leerArchivo(string $html): ?array
    {
        if (strlen($html) > 1_000_000) {
            return null;
        }

        $documento = new DOMDocument;
        if ($html === '' || ! $documento->loadHTML($html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) {
            return null;
        }

        $xpath = new DOMXPath($documento);
        if ($xpath->query('//form[@id="form-alert"]')->length === 0) {
            return null;
        }

        $reportes = [];
        foreach ($xpath->query('//h3/a[contains(@href, "/emergencias/")]') as $ancla) {
            $reporte = $this->parte($ancla->textContent, $ancla->getAttribute('href'));
            if ($reporte !== null) {
                $reportes[] = $reporte;
            }
        }

        return $reportes;
    }

    private function vincular(array $reporte, string $region, Collection $catalogo, ?string $distrito, ?string $provincia): ?array
    {
        $regionInforme = $this->nombreClave($reporte['region']);
        $regionBuscada = $this->nombreClave($region);
        $regionFuente = match ($regionBuscada) {
            'ELCALLAO' => 'CALLAO',
            'MUNICIPALIDADMETROPOLITANADELIMA' => 'LIMA',
            default => $regionBuscada,
        };
        if ($regionInforme !== $regionBuscada && $regionInforme !== $regionFuente) {
            return null;
        }

        $titulo = $reporte['titulo'];
        preg_match('~\bDISTRITO\s+DE(?:L)?\s+(.+?)(?=\s+(?:DE LA )?PROVINCIA\b|\s*[-–—,]|$)~iu', $titulo, $zonaDistrito);
        preg_match('~\bPROVINCIA\s+DE(?:L)?\s+(.+?)(?=\s*[-–—,]|$)~iu', $titulo, $zonaProvincia);
        $nombreDistrito = $this->nombreClave($zonaDistrito[1] ?? '');
        $nombreProvincia = $this->nombreClave($zonaProvincia[1] ?? '');
        $coincidencias = $catalogo->filter(fn (array $item) => $nombreDistrito === $this->nombreClave($item['nombre'])
            && ($nombreProvincia === '' || $nombreProvincia === $this->nombreClave($item['provincia'] ?? '')));
        $lugar = $coincidencias->count() === 1 ? $coincidencias->first() : null;
        if (($distrito && ($lugar['ubigeo'] ?? null) !== $distrito)
            || ($provincia && $this->nombreClave($lugar['provincia'] ?? ($zonaProvincia[1] ?? '')) !== $this->nombreClave($provincia))
            || ($regionBuscada === 'MUNICIPALIDADMETROPOLITANADELIMA' && $lugar === null)) {
            return null;
        }

        return array_replace($reporte, [
            'region' => $region,
            'distritos' => $lugar ? [$lugar['ubigeo']] : [],
            'distritoNombre' => $lugar['nombre'] ?? null,
            'provincia' => $lugar['provincia'] ?? ($zonaProvincia[1] ?? null),
            'lugar' => implode(' · ', array_unique(array_filter([$lugar['nombre'] ?? null, $lugar['provincia'] ?? ($zonaProvincia[1] ?? null), $region]))),
        ]);
    }

    private function nombreClave(string $nombre): string
    {
        return preg_replace('/[^A-Z0-9]+/', '', Str::upper(Str::ascii($nombre)));
    }

    private function actualizar(array $previo): array
    {
        try {
            $respuesta = Http::accept('application/rss+xml')->connectTimeout(2)->timeout(4)->get(self::RSS);
            $nuevos = $respuesta->ok() ? $this->leer($respuesta->body()) : null;
        } catch (ConnectionException) {
            $nuevos = null;
        }

        $datos = $previo;
        if ($nuevos !== null) {
            $datos = [
                'reportes' => collect($nuevos)->concat($previo['reportes'])->sortByDesc('corte')
                    ->unique('url')->take(90)->values()->all(),
                'consultado_en' => now('America/Lima')->toIso8601String(),
            ];
            Cache::put(self::REPORTES, $datos, now()->addDays(30));
        }

        $datos['disponible'] = $nuevos !== null;
        $datos['desactualizado'] = $nuevos === null && $datos['consultado_en'] !== null;
        Cache::put(self::CONSULTA, $datos, 180);

        return $datos;
    }

    /**
     * @return list<array{url: string, titulo: string, corte: string, region: string, tipo: string}>|null
     */
    private function leer(string $xml): ?array
    {
        if (strlen($xml) > 1_000_000 || str_contains($xml, '<!DOCTYPE')) {
            return null;
        }

        $canal = simplexml_load_string($xml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        if ($canal === false || ! isset($canal->channel)) {
            return null;
        }

        $reportes = [];
        foreach ($canal->channel->item as $item) {
            $reporte = $this->parte((string) $item->title, trim((string) $item->link));
            if ($reporte !== null) {
                $reportes[] = $reporte;
            }
        }

        return $reportes;
    }

    private function parte(string $texto, string $url): ?array
    {
        $titular = Str::squish(strip_tags($texto));
        if (! str_starts_with($url, 'https://portal.indeci.gob.pe/emergencias/') || ! filter_var($url, FILTER_VALIDATE_URL)) {
            return null;
        }
        if (! preg_match('~(\d{1,2})/(\d{1,2})/(20\d{2}).*?\b([01]?\d|2[0-3]):([0-5]\d)\s+HORAS\b\s*(?:\([^)]*\)\s*)?(.+)$~iu', $titular, $partes)) {
            return null;
        }
        [, $dia, $mes, $anio, $hora, $minuto, $titulo] = $partes;
        if (! checkdate((int) $mes, (int) $dia, (int) $anio)
            || ! preg_match('/^(?:POR\s+)?(?:LLUVIAS INTENSAS|INUNDACI[ÓO]N|DESBORDE|HUAICO|ACTIVACI[ÓO]N DE QUEBRADA|DESLIZAMIENTO)\b/iu', $titulo)) {
            return null;
        }
        preg_match('/(?:[–—-]\s*|\bDEPARTAMENTO DE\s+)([\p{L}\s]+)$/iu', $titulo, $region);

        return [
            'url' => $url,
            'titulo' => $titulo,
            'corte' => sprintf('%04d-%02d-%02dT%02d:%02d:00-05:00', $anio, $mes, $dia, $hora, $minuto),
            'region' => trim($region[1] ?? ''),
            'tipo' => str_contains($titular, 'PELIGRO INMINENTE') ? 'aviso' : (Str::contains(Str::ascii($titulo), 'DESBORDE') ? 'desborde' : 'oficial'),
        ];
    }
}
