<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Registration, login, logout and current-user endpoints.
 *
 * Authentication uses Sanctum personal access tokens (Bearer). The React app
 * and the realtime server present the same token.
 */
class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        // Emails are stored in lowercase so uniqueness and login are case-insensitive.
        $request->merge(['email' => Str::lower((string) $request->input('email'))]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            // bcrypt only uses the first 72 bytes of a password.
            'password' => ['required', 'string', 'min:8', 'max:72'],
        ]);

        $user = User::create($data); // the model casts `password` to a hash

        return response()->json([
            'user' => $this->userPayload($user),
            'token' => $user->createToken('react-app')->plainTextToken,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower((string) $request->input('email'))]);

        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        // One message for "unknown email" and "wrong password", so the API does
        // not reveal which emails are registered. Bad credentials answer 422 so
        // that 401 stays reserved for missing or expired tokens, which the
        // client handles differently (log the user out).
        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        return response()->json([
            'user' => $this->userPayload($user),
            'token' => $user->createToken('react-app')->plainTextToken,
        ]);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json($this->userPayload($request->user()));
    }

    /** Deletes only the token used for this request, so other devices stay signed in. */
    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    /** Fields exposed to clients. Never return the whole model. */
    private function userPayload(User $user): array
    {
        return $user->only(['id', 'name', 'email']);
    }
}
