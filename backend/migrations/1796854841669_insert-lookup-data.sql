-- Up Migration
-- Lookup data the app needs to work (logging a workout looks up its type by name).
INSERT INTO workout_types (name, category) VALUES
  ('Walk', 'cardio'),
  ('Run', 'cardio'),
  ('Ride', 'cardio'),
  ('Swim', 'cardio'),
  ('Workout', 'strength'),
  ('Stretch', 'flexibility')
ON CONFLICT (name) DO NOTHING;

-- Down Migration
DELETE FROM workout_types WHERE name IN ('Walk', 'Run', 'Ride', 'Swim', 'Workout', 'Stretch');
