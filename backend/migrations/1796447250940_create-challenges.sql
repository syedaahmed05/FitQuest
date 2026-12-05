-- Up Migration
CREATE TABLE challenges (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by  uuid NOT NULL REFERENCES admins(user_id) ON DELETE RESTRICT,
  title       text NOT NULL,
  description text,
  goal_type   text NOT NULL,
  goal_value  numeric(10,2) NOT NULL CHECK (goal_value > 0),
  start_date  date NOT NULL,
  end_date    date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

-- Down Migration
DROP TABLE challenges;