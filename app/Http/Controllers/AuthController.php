<?php

namespace App\Http\Controllers;

use App\Models\Rol;
use App\Models\User;
use Illuminate\Contracts\View\View;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function showLogin(Request $request): View
    {
        return view('auth.login', ['continuar' => $this->accionVisor($request->query('continuar'))]);
    }

    public function formularioRegistro(Request $request): View
    {
        return view('auth.registro', ['continuar' => $this->accionVisor($request->query('continuar'))]);
    }

    public function registrar(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:100'],
            'email' => ['bail', 'required', 'string', 'max:120', 'email'],
            'password' => ['required', 'string', 'min:12', 'max:72', 'confirmed'],
        ], [
            'password.min' => 'Usa al menos 12 caracteres.',
            'password.confirmed' => 'Las contraseñas deben coincidir.',
        ]);
        if (strlen($datos['password']) > 72) {
            throw ValidationException::withMessages(['password' => 'Usa una contraseña de hasta 72 bytes.']);
        }

        $correo = Str::lower($datos['email']);
        $rol = Rol::where('nombre', 'Consulta')->value('id');
        abort_if($rol === null, 503);

        try {
            $usuario = User::create([
                'nombre' => $datos['nombre'],
                'email' => $correo,
                'password' => $datos['password'],
                'rol_id' => $rol,
                'activo' => true,
            ]);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'Ya existe una cuenta con este correo.']);
        }

        Auth::login($usuario);
        $request->session()->regenerate();

        return $this->continuarEnVisor($request) ?? redirect()->route('geo.dashboard');
    }

    public function login(Request $request): RedirectResponse
    {
        $credenciales = $request->validate([
            'email' => ['bail', 'required', 'string', 'max:120', 'email'],
            'password' => ['required', 'string'],
        ]);

        // 'activo' => 1 impide entrar a usuarios desactivados.
        if (Auth::attempt($credenciales + ['activo' => 1])) {
            $request->session()->regenerate();

            return $this->continuarEnVisor($request)
                ?? redirect()->intended(config('database.default') === 'pgsql' ? '/visor' : '/mapa');
        }

        return back()
            ->withErrors(['email' => 'Credenciales incorrectas o usuario inactivo.'])
            ->onlyInput('email');
    }

    private function accionVisor(mixed $accion): ?string
    {
        return config('database.default') === 'pgsql' && in_array($accion, ['reportar', 'mi-zona'], true)
            ? $accion : null;
    }

    private function continuarEnVisor(Request $request): ?RedirectResponse
    {
        $accion = $this->accionVisor($request->input('continuar'));
        if ($accion === null) {
            return null;
        }

        $request->session()->forget('url.intended');

        return redirect()->route('geo.portal', ['accion' => $accion]);
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/login');
    }
}
