@extends('layouts.acceso')
@section('titulo', 'Crear cuenta')

@section('formulario')
    <form class="formulario" method="post" action="{{ route('registro') }}">
        @csrf
        @if($continuar)
            <input type="hidden" name="continuar" value="{{ $continuar }}">
        @endif
        <h1 id="titulo-acceso">Crear cuenta ciudadana</h1>
        <p class="territorio-auth-intro">Guarda tus ubicaciones de forma privada y comparte reportes de vías interrumpidas.</p>
        <label for="nombre">Nombre</label>
        <input id="nombre" name="nombre" maxlength="100" value="{{ old('nombre') }}" autocomplete="name" required
            @error('nombre') aria-invalid="true" aria-describedby="errores-acceso" @enderror>
        <label for="email">Correo electrónico</label>
        <input id="email" name="email" type="email" maxlength="120" value="{{ old('email') }}" autocomplete="email" autocapitalize="none" required
            @error('email') aria-invalid="true" aria-describedby="errores-acceso" @enderror>
        <label for="password">Contraseña</label>
        <input id="password" name="password" type="password" minlength="12" maxlength="72" autocomplete="new-password" required
            aria-describedby="registro-clave{{ $errors->has('password') ? ' errores-acceso' : '' }}" @error('password') aria-invalid="true" @enderror>
        <small id="registro-clave">Al menos 12 caracteres.</small>
        <label for="password_confirmation">Repite la contraseña</label>
        <input id="password_confirmation" name="password_confirmation" type="password" autocomplete="new-password" required>
        <button class="btn btn-bloque" type="submit">Crear cuenta</button>
    </form>
    <div class="territorio-auth-alternativa">
        <span>¿Ya tienes cuenta?</span>
        <a class="btn-sec" href="{{ route('login', $continuar ? ['continuar' => $continuar] : []) }}">Iniciar sesión</a>
    </div>
@endsection
