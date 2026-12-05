-- Up Migration
CREATE TABLE challenge_participants (
  challenge_id uuid NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  student_id   uuid NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  joined_at    timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY (challenge_id, student_id)
);

CREATE INDEX challenge_participants_student_id_idx
ON challenge_participants (student_id);

-- Down Migration
DROP TABLE challenge_participants;