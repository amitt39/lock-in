begin;

-- The position appends the exercise to the catalog. Individual proposals
-- provide its learning order and the completion criteria.
insert into public.full_stack_extra_steps (position, topic_id, prerequisites, prerequisite_only) values
  (165, 'fullstack-sql-and-postgresql-exercise-connect-node-js-to-postgresql', array['fullstack-node-js-exercise-create-an-http-server-without-express', 'fullstack-sql-and-postgresql-exercise-implement-database-migrations'], false);

commit;
