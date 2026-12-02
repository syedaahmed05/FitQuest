
-- Up Migration
CREATE TABLE challenge_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    participant_id UUID NOT NULL
        REFERENCES challenge_participants(id)
        ON DELETE CASCADE,

    progress_amount NUMERIC(10,2) NOT NULL
        CHECK (progress_amount > 0),

    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE challenge_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    challenge_id UUID NOT NULL
        REFERENCES challenges(id)
        ON DELETE CASCADE,

    student_id UUID NOT NULL
        REFERENCES students(user_id)
        ON DELETE CASCADE,

    current_progress NUMERIC(10,2) NOT NULL DEFAULT 0
        CHECK (current_progress >= 0),

    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    completed_at TIMESTAMPTZ,

    UNIQUE (challenge_id, student_id)
);

CREATE INDEX challenge_participants_student_id_idx
ON challenge_participants (student_id);

CREATE INDEX challenge_participants_challenge_id_idx
ON challenge_participants (challenge_id);


-- Down Migration

DROP TABLE challenge_participants;
