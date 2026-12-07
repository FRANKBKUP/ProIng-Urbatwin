@extends('layouts.acceso')
@section('titulo', 'Iniciar sesión')

@section('formulario')
    <form class="formulario" method="post" action="{{ route('login') }}">
        @csrf
        @if($continuar)
            <input type="hidden" name="continuar" value="{{ $continuar }}">
        @endif
        <h1 id="titulo-acceso">Iniciar sesión</h1>
        @if(Route::has('geo.portal'))
            <p class="territorio-auth-intro">
                @if($continuar === 'reportar')
                    Entra a tu cuenta para reportar una vía interrumpida.
                @elseif($continuar === 'mi-zona')
                    Entra a tu cuenta para guardar tu ubicación y consultar avisos de tu zona.
                @else
                    Entra para consultar tus lugares guardados y reportar incidentes de tu zona.
                @endif
            </p>
        @endif
        <label for="email">Correo electrónico</label>
        <input id="email" name="email" type="email" value="{{ old('email') }}" maxlength="120" autocomplete="username" autocapitalize="none" required
            @error('email') aria-invalid="true" aria-describedby="errores-acceso" @enderror>
        <label for="password">Contraseña</label>
        <div class="campo-clave">
            <input id="password" name="password" type="password" autocomplete="current-password" required
                @error('password') aria-invalid="true" aria-describedby="errores-acceso" @enderror>
            <button id="ver-clave" type="button" aria-controls="password" aria-label="Mostrar contraseña" hidden>Mostrar</button>
        </div>
        <button class="btn btn-bloque" type="submit">Entrar <x-icono n="salir"/></button>
    </form>
    @if(Route::has('registro'))
        <div class="territorio-auth-alternativa">
            <span>¿Primera vez en UrbanTwin?</span>
            <a class="btn-sec" href="{{ route('registro', $continuar ? ['continuar' => $continuar] : []) }}">Crear cuenta ciudadana</a>
        </div>
    @endif
@endsection

@section('scripts')
    <script>
        const clave = document.getElementById('password');
        const mostrarClave = document.getElementById('ver-clave');
        mostrarClave.hidden = false;
        mostrarClave.addEventListener('click', () => {
            const visible = clave.type === 'password';
            clave.type = visible ? 'text' : 'password';
            mostrarClave.textContent = visible ? 'Ocultar' : 'Mostrar';
            mostrarClave.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
        });
    </script>
@endsection
