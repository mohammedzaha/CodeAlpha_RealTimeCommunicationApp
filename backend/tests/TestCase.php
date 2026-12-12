<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /** Logs in through the real endpoint and returns the Bearer token. */
    protected function tokenFor(User $user, string $password = 'password'): string
    {
        return $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => $password,
        ])->assertOk()->json('token');
    }

    /**
     * Authenticates the following requests as $user.
     *
     * Guards are reset first: Laravel keeps the resolved user between requests
     * inside one test, which would otherwise leak the previous user.
     * Note: login is rate limited to 5 per minute, so avoid calling this more
     * than 4 times in a single test.
     */
    protected function asUser(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($this->tokenFor($user));
    }
}
