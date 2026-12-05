-- Up Migration
CREATE TABLE body_measurements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES students(user_id)
        ON DELETE CASCADE,

    weight_lb NUMERIC(5,1) NOT NULL
        CHECK (weight_lb > 0),

    measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX body_measurements_student_id_measured_at_idx
ON body_measurements (student_id, measured_at);

-- Down Migration
DROP TABLE body_measurements;