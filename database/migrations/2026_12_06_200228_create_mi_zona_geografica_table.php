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

        DB::statement('CREATE TABLE app.mi_zona_geografica (
            usuario_id bigint PRIMARY KEY REFERENCES app.usuarios ON DELETE CASCADE,
            datos text NOT NULL,
            actualizado_en timestamptz NOT NULL
        )');
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP TABLE app.mi_zona_geografica');
        }
    }
};
