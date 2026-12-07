<?php

namespace App\Services\Territorio;

use DateTimeImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use SimpleXMLElement;

class PrensaMeteorologica
{
    private const CANAL = 'https://rpp.pe/feed/peru';

    private const CONSULTA = 'prensa:rpp:consulta:v1';

    private const NOTICIAS = 'prensa:rpp:noticias:v1';

    public function __construct(private AtlasTerritorial $atlas) {}

    public function consultar(): array
    {
        $datos = $this->copia();
        $disponible = Cache::get(self::CONSULTA);
        if ($disponible === null) {
            defer(fn () => $this->refrescar(), self::CONSULTA);
        }

        return [
            'noticias' => $datos['noticias'],
            'prensa_consultada_en' => $datos['consultado_en'],
            'prensa_disponible' => $disponible === true,
            'prensa_desactualizada' => $disponible !== true && $datos['consultado_en'] !== null,
        ];
    }

    public function refrescar(): array
    {
        return Cache::lock(self::CONSULTA.':actualizar', 12)->get(function (): array {
            $previo = $this->copia();
            $disponible = Cache::get(self::CONSULTA);
            if ($disponible !== null) {
                return $previo + ['disponible' => $disponible];
            }

            $noticias = $this->leerCanal();
            if ($noticias === null) {
                Cache::put(self::CONSULTA, false, 90);

                return $previo + ['disponible' => false];
            }

            $datos = [
                'noticias' => collect($noticias)->concat($previo['noticias'])
                    ->sortByDesc('corte')->unique('url')->take(36)->values()->all(),
                'consultado_en' => now('America/Lima')->toIso8601String(),
            ];
            Cache::put(self::NOTICIAS, $datos, now()->addDays(7));
            Cache::put(self::CONSULTA, true, 300);

            return $datos + ['disponible' => true];
        }) ?: $this->copia() + ['disponible' => false];
    }

    private function copia(): array
    {
        $datos = Cache::get(self::NOTICIAS, ['noticias' => [], 'consultado_en' => null]);
        $desde = now('America/Lima')->subDays(7)->toIso8601String();
        $datos['noticias'] = array_values(array_filter($datos['noticias'], fn (array $noticia): bool => $noticia['corte'] >= $desde));

        return $datos;
    }

    private function leerCanal(): ?array
    {
        try {
            $respuesta = Http::accept('application/rss+xml, text/xml')
                ->connectTimeout(2)->timeout(4)->withoutRedirecting()->get(self::CANAL);
        } catch (ConnectionException) {
            return null;
        }

        if (! $respuesta->ok() || strlen($respuesta->body()) > 250_000) {
            return null;
        }

        $rss = @simplexml_load_string($respuesta->body(), SimpleXMLElement::class, LIBXML_NONET);
        if (! $rss instanceof SimpleXMLElement || $rss->getName() !== 'rss' || ! isset($rss->channel)) {
            return null;
        }
        if (! isset($rss->channel->item[0])) {
            return [];
        }

        $departamentos = $this->atlas->departamentos()->pluck('nombre')
            ->mapWithKeys(fn (string $nombre): array => [$this->nombreClave($nombre) => $nombre]);
        $noticias = [];
        foreach ($rss->channel->item as $item) {
            $noticia = $this->noticia($item, $departamentos);
            if ($noticia !== null) {
                $noticias[] = $noticia;
            }
        }

        return $noticias;
    }

    /** @param Collection<string, string> $departamentos */
    private function noticia(SimpleXMLElement $item, Collection $departamentos): ?array
    {
        $titulo = Str::squish(html_entity_decode(strip_tags((string) $item->title), ENT_QUOTES, 'UTF-8'));
        $clave = $this->nombreClave($titulo);
        $url = trim((string) $item->link);
        if (preg_match('~\Ahttps://rpp\.pe/peru/[a-z0-9/-]+-noticia-\d+\z~i', $url) !== 1
            || preg_match('/\b(lluvias?|aniegos?|anegamientos?|inunda(?:cion(?:es)?|n|das?|dos?)|huaicos?|desbordes?)\b/u', $clave) !== 1) {
            return null;
        }

        $regiones = $departamentos->filter(fn (string $nombre, string $region): bool => str_contains(' '.$clave.' ', ' '.$region.' '))
            ->values()->all();
        if ($regiones === []) {
            return null;
        }

        $publicada = DateTimeImmutable::createFromFormat(DATE_RSS, (string) $item->pubDate);
        $ahora = now('America/Lima');
        if ($publicada === false || $publicada < $ahora->copy()->subDays(7) || $publicada > $ahora->copy()->addMinutes(10)) {
            return null;
        }
        $corte = $publicada->setTimezone($ahora->getTimezone());

        return [
            'id' => $url,
            'url' => $url,
            'titulo' => Str::limit($titulo, 200),
            'corte' => $corte->format(DATE_ATOM),
            'fecha' => $corte->format('Y-m-d'),
            'region' => count($regiones) === 1 ? $regiones[0] : '',
            'regiones' => $regiones,
            'lugar' => implode(' · ', $regiones),
            'tipo' => 'prensa',
            'origen' => 'RPP Noticias',
            'fuentes' => [['nombre' => 'RPP Noticias · leer la noticia y ver su material visual', 'url' => $url]],
            'soloParte' => true,
        ];
    }

    private function nombreClave(string $texto): string
    {
        return str_replace('-', ' ', Str::slug($texto));
    }
}
