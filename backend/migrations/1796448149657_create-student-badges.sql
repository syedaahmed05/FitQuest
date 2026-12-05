-- Up Migration
CREATE TABLE student_badges (
  student_id uuid    NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  badge_id   integer NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, badge_id)
);

-- Down Migration
DROP TABLE student_badges;