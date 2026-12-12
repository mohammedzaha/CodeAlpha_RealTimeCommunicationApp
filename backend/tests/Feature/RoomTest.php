<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Room creation, lookup by code and ending (FR-3, FR-4 server side). */
class RoomTest extends TestCase
{
    use RefreshDatabase;

    private function makeRoom(User $owner): Room
    {
        return Room::create([
            'name' => 'Demo',
            'code' => 'abcdefghij12',
            'owner_id' => $owner->id,
            'status' => Room::STATUS_ACTIVE,
        ]);
    }

    public function test_a_logged_in_user_can_create_a_room(): void
    {
        $owner = User::factory()->create();

        $response = $this->asUser($owner)->postJson('/api/rooms', ['name' => 'Team sync']);

        $response->assertCreated()
            ->assertJsonStructure(['id', 'name', 'code', 'status', 'owner_id'])
            ->assertJsonPath('status', 'active')
            ->assertJsonPath('owner_id', $owner->id);

        $this->assertMatchesRegularExpression('/^[a-z0-9]{12}$/', $response->json('code'));
    }

    public function test_creating_a_room_requires_login(): void
    {
        $this->postJson('/api/rooms', ['name' => 'Team sync'])->assertUnauthorized();
    }

    public function test_creating_a_room_requires_a_name(): void
    {
        $owner = User::factory()->create();

        $this->asUser($owner)->postJson('/api/rooms', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
    }

    public function test_any_logged_in_user_can_view_a_room_by_code(): void
    {
        $room = $this->makeRoom(User::factory()->create());
        $visitor = User::factory()->create();

        $this->asUser($visitor)->getJson("/api/rooms/{$room->code}")
            ->assertOk()
            ->assertJsonPath('code', $room->code)
            ->assertJsonPath('status', 'active');
    }

    public function test_an_unknown_room_code_returns_404(): void
    {
        $user = User::factory()->create();

        $this->asUser($user)->getJson('/api/rooms/doesnotexist')->assertNotFound();
    }

    public function test_the_owner_can_end_a_room(): void
    {
        $owner = User::factory()->create();
        $room = $this->makeRoom($owner);

        $this->asUser($owner)->postJson("/api/rooms/{$room->code}/end")
            ->assertOk()
            ->assertJsonPath('status', 'ended');

        $this->assertDatabaseHas('rooms', ['id' => $room->id, 'status' => 'ended']);
    }

    public function test_a_non_owner_cannot_end_a_room(): void
    {
        $room = $this->makeRoom(User::factory()->create());
        $intruder = User::factory()->create();

        $this->asUser($intruder)->postJson("/api/rooms/{$room->code}/end")->assertForbidden();

        $this->assertDatabaseHas('rooms', ['id' => $room->id, 'status' => 'active']);
    }
}
