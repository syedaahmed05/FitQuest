
-- Up Migration

CREATE TABLE student_badges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES students(user_id)
        ON DELETE CASCADE,

    badge_id INTEGER NOT NULL
        REFERENCES badges(id)
        ON DELETE CASCADE,

    earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (student_id, badge_id)
);

CREATE INDEX student_badges_student_id_idx
ON student_badges (student_id);


-- Down Migration

DROP TABLE student_badges;
