<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/png" href="{{ asset('img/acceso-icono.png') }}">
    <title>@yield('titulo') · UrbanTwin Perú</title>
    <link rel="stylesheet" href="{{ asset('css/urbantwin.css') }}">
    <link rel="stylesheet" href="{{ asset('css/acceso.css') }}?v={{ filemtime(public_path('css/acceso.css')) }}">
</head>
<body class="territorio-auth">
<main class="territorio-auth-layout">
    <header class="territorio-auth-cabecera">
        <a href="{{ url('/') }}" class="territorio-auth-marca">
            <img src="{{ asset('img/acceso-icono.png') }}" width="44" height="44" alt="">
            <span>UrbanTwin <small>Perú</small></span>
        </a>
        @if(Route::has('geo.portal'))
            <a class="btn-sec territorio-auth-visor" href="{{ route('geo.portal') }}">
                <x-icono n="mapa"/> Explorar el visor sin cuenta
            </a>
        @endif
    </header>
    <section class="territorio-auth-form" aria-labelledby="titulo-acceso">
        @if($errors->any())
            <div class="alerta err" role="alert" id="errores-acceso"><ul>
                @foreach($errors->all() as $error)<li>{{ $error }}</li>@endforeach
            </ul></div>
        @endif
        @yield('formulario')
    </section>
    @if(Route::has('geo.portal'))
        <aside class="territorio-auth-contexto" aria-labelledby="titulo-contexto">
            <img class="territorio-auth-imagen" src="{{ asset('img/piura-modis-2017.jpg') }}" alt="Vista satelital de la costa y de áreas inundadas al sur del río Piura">
            <div class="territorio-auth-contexto-texto">
                <h2 id="titulo-contexto">Lluvias y riesgo territorial</h2>
                <p>Ubica tu distrito y consulta lluvias, avisos y el estado de las vías.</p>
                <a class="territorio-auth-credito" href="https://science.nasa.gov/earth/earth-observatory/flood-waters-inundate-coastal-peru-89931/" target="_blank" rel="noopener noreferrer">Piura · Imagen histórica del 23 mar 2017 · NASA</a>
            </div>
        </aside>
    @endif
</main>
@yield('scripts')
</body>
</html>
