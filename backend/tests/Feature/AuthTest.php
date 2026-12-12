<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** Registration, login, logout, current user, token expiry (FR-1, FR-2, NFR-1). */
class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_creates_a_user_and_returns_a_token(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Ada Lovelace',
            'email' => 'Ada@Example.com',
            'password' => 'secret-pass-1',
        ]);

        $response->assertCreated()
            ->assertJsonStructure(['user' => ['id', 'name', 'email'], 'token'])
            ->assertJsonPath('user.email', 'ada@example.com')
            ->assertJsonMissingPath('user.password');

        $this->assertDatabaseHas('users', ['email' => 'ada@example.com']);
    }

    public function test_register_stores_a_hashed_password(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'password' => 'secret-pass-1',
        ])->assertCreated();

        $stored = User::firstOrFail()->password;

        $this->assertNotSame('secret-pass-1', $stored);
        $this->assertTrue(Hash::check('secret-pass-1', $stored));
    }

    public function test_register_rejects_a_duplicate_email_regardless_of_case(): void
    {
        User::factory()->create(['email' => 'ada@example.com']);

        $this->postJson('/api/register', [
            'name' => 'Ada Two',
            'email' => 'ADA@example.com',
            'password' => 'secret-pass-1',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_register_rejects_a_short_password(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Ada',
            'email' => 'ada@example.com',
            'password' => 'short',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_login_returns_a_token_for_valid_credentials(): void
    {
        $user = User::factory()->create(['email' => 'ada@example.com']);

        $this->postJson('/api/login', [
            'email' => 'Ada@Example.com',
            'password' => 'password', // the factory's default password
        ])->assertOk()
            ->assertJsonStructure(['user' => ['id', 'name', 'email'], 'token'])
            ->assertJsonPath('user.id', $user->id);
    }

    public function test_login_rejects_a_wrong_password(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_login_is_rate_limited(): void
    {
        $user = User::factory()->create();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ])->assertUnprocessable();
        }

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_user_endpoint_returns_the_current_user(): void
    {
        $user = User::factory()->create();

        $this->asUser($user)->getJson('/api/user')
            ->assertOk()
            ->assertJson(['id' => $user->id, 'email' => $user->email])
            ->assertJsonMissingPath('password');
    }

    public function test_user_endpoint_requires_a_token(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_api_errors_are_json_even_without_an_accept_header(): void
    {
        $this->get('/api/user')
            ->assertUnauthorized()
            ->assertJson(['message' => 'Unauthenticated.']);
    }

    public function test_logout_deletes_the_token(): void
    {
        $user = User::factory()->create();

        $this->asUser($user)->postJson('/api/logout')->assertNoContent();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_tokens_expire_after_the_configured_lifetime(): void
    {
        $this->assertSame(480, config('sanctum.expiration'));

        $user = User::factory()->create();
        $token = $this->tokenFor($user);

        $this->travel(481)->minutes();

        $this->withToken($token)->getJson('/api/user')->assertUnauthorized();
    }
}
