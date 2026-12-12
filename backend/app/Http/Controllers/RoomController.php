<?php

namespace App\Http\Controllers;

use App\Models\Room;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Room lifecycle: create, look up by code, end.
 *
 * The realtime server calls `show` with the user's token to confirm that a
 * room exists and is active before letting a socket join it.
 */
class RoomController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        $room = Room::create([
            'name' => $data['name'],
            'code' => Room::generateCode(),
            'owner_id' => $request->user()->id,
            'status' => Room::STATUS_ACTIVE,
        ]);

        return response()->json($this->payload($room), 201);
    }

    /** Ended rooms are still returned (with status "ended") so clients can show why joining failed. */
    public function show(Room $room): JsonResponse
    {
        return response()->json($this->payload($room));
    }

    public function end(Request $request, Room $room): JsonResponse
    {
        abort_unless(
            (int) $room->owner_id === (int) $request->user()->id,
            403,
            'Only the room owner can end the room.'
        );

        $room->update(['status' => Room::STATUS_ENDED]);

        return response()->json($this->payload($room));
    }

    private function payload(Room $room): array
    {
        return $room->only(['id', 'name', 'code', 'status', 'owner_id']);
    }
}
