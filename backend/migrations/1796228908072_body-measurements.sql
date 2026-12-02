-- Up Migration

CREATE TABLE body_measurements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES students(user_id)
        ON DELETE CASCADE,

    weight_kg NUMERIC(5,2) NOT NULL
        CHECK (weight_kg > 0),

    measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX body_measurements_student_id_idx
ON body_measurements (student_id);


-- Down Migration

DROP TABLE body_measurements;