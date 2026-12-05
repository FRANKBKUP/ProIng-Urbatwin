<?php

namespace App\Services\Territorio;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use SimpleXMLElement;

class ReportesCoen
{
    private const RSS = 'https://portal.indeci.gob.pe/emergencias/feed/';

    /**
     * @return array{reportes: list<array{url: string, titulo: string, corte: string, region: string, tipo: string}>, consultado_en: ?string, disponible: bool}
     */
    public function consultar(): array
    {
        return Cache::remember('coen:consulta:v1', 180, fn (): array => $this->actualizar());
    }

    private function actualizar(): array
    {
        $previo = Cache::get('coen:reportes:v1', ['reportes' => [], 'consultado_en' => null]);

        try {
            $respuesta = Http::accept('application/rss+xml')->connectTimeout(2)->timeout(4)->get(self::RSS);
            $nuevos = $respuesta->ok() ? $this->leer($respuesta->body()) : null;
        } catch (ConnectionException) {
            $nuevos = null;
        }

        if ($nuevos === null) {
            return $previo + ['disponible' => false];
        }

        $datos = [
            'reportes' => collect($nuevos)->concat($previo['reportes'])->sortByDesc('corte')
                ->unique('url')->take(90)->values()->all(),
            'consultado_en' => now('America/Lima')->toIso8601String(),
        ];
        Cache::put('coen:reportes:v1', $datos, now()->addDays(30));

        return $datos + ['disponible' => true];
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
            $titular = Str::squish(strip_tags((string) $item->title));
            $url = trim((string) $item->link);
            if (! str_starts_with($url, 'https://portal.indeci.gob.pe/emergencias/') || ! filter_var($url, FILTER_VALIDATE_URL)) {
                continue;
            }
            if (! preg_match('~(\d{1,2})/(\d{1,2})/(20\d{2}).*?\b([01]?\d|2[0-3]):([0-5]\d)\s+HORAS\b\s*(?:\([^)]*\)\s*)?(.+)$~iu', $titular, $partes)) {
                continue;
            }
            [, $dia, $mes, $anio, $hora, $minuto, $titulo] = $partes;
            if (! checkdate((int) $mes, (int) $dia, (int) $anio)
                || ! preg_match('/^(?:POR\s+)?(?:LLUVIAS INTENSAS|INUNDACI[ÓO]N|DESBORDE|HUAICO|ACTIVACI[ÓO]N DE QUEBRADA|DESLIZAMIENTO)\b/iu', $titulo)) {
                continue;
            }
            preg_match('/[–—-]\s*([\p{L}\s]+)$/u', $titulo, $region);
            $corte = sprintf('%04d-%02d-%02dT%02d:%02d:00-05:00', $anio, $mes, $dia, $hora, $minuto);
            $reportes[] = [
                'url' => $url,
                'titulo' => $titulo,
                'corte' => $corte,
                'region' => trim($region[1] ?? ''),
                'tipo' => str_contains($titular, 'PELIGRO INMINENTE') ? 'aviso' : (Str::contains(Str::ascii($titulo), 'DESBORDE') ? 'desborde' : 'oficial'),
            ];
        }

        return $reportes;
    }
}
