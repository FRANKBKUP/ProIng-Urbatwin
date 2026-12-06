<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            CREATE TABLE app.incidencias_viales (
                id uuid PRIMARY KEY,
                usuario_id bigint REFERENCES app.usuarios ON DELETE SET NULL,
                referencia varchar(120) NOT NULL,
                detalle varchar(500),
                referencia_publica varchar(120),
                causa varchar(20) NOT NULL CHECK (causa IN ('lluvia', 'desborde', 'derrumbe', 'obra', 'accidente', 'manifestacion', 'otro')),
                afectacion varchar(20) NOT NULL CHECK (afectacion IN ('bloqueada', 'restringida', 'zona_afectada')),
                estado varchar(15) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'confirmado', 'rechazado', 'cerrado')),
                geom geometry(Geometry, 4326) NOT NULL CHECK (
                    NOT ST_IsEmpty(geom) AND ST_IsValid(geom)
                    AND (
                        ST_GeometryType(geom) = 'ST_Point'
                        OR (afectacion = 'zona_afectada' AND ST_GeometryType(geom) = 'ST_Polygon')
                        OR (afectacion <> 'zona_afectada' AND ST_GeometryType(geom) = 'ST_LineString')
                    )
                ),
                observado_en timestamptz NOT NULL,
                vence_en timestamptz NOT NULL CHECK (observado_en < vence_en),
                creado_en timestamptz NOT NULL DEFAULT now(),
                confirmado_en timestamptz,
                CHECK ((confirmado_en IS NULL) = (referencia_publica IS NULL)),
                CHECK (estado NOT IN ('confirmado', 'cerrado') OR confirmado_en IS NOT NULL)
            );

            CREATE INDEX incidencias_en_revision_idx ON app.incidencias_viales (estado, observado_en DESC, id DESC);
            CREATE INDEX incidencias_confirmadas_vence_idx ON app.incidencias_viales (vence_en) WHERE estado = 'confirmado';
            CREATE INDEX incidencias_viales_geom_idx ON app.incidencias_viales USING gist (geom) WHERE estado = 'confirmado';
            SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared('DROP TABLE app.incidencias_viales');
    }
};
