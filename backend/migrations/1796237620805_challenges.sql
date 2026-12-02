-- Up Migration

CREATE TABLE challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    title VARCHAR(100) NOT NULL,

    description TEXT,

    goal_type VARCHAR(50) NOT NULL,

    goal_value NUMERIC(10,2) NOT NULL
        CHECK (goal_value > 0),

    start_date DATE NOT NULL,

    end_date DATE NOT NULL,

    created_by UUID NOT NULL
        REFERENCES admins(user_id)
        ON DELETE RESTRICT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (end_date >= start_date)
);


-- Down Migration

DROP TABLE challenges;
