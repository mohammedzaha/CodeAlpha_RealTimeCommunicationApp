<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * A video-call room.
 *
 * Access is link-based: any logged-in user who knows the code may join while
 * the room is active. The code is therefore the room's secret and must stay
 * unguessable.
 */
class Room extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_ENDED = 'ended';

    protected $fillable = ['name', 'code', 'owner_id', 'status'];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** Random, unique 12-character code (about 60 bits of entropy). */
    public static function generateCode(): string
    {
        do {
            $code = Str::lower(Str::random(12));
        } while (static::where('code', $code)->exists());

        return $code;
    }
}
