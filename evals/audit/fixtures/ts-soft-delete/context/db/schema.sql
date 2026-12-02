-- The projects table as it is before migration 0042.
CREATE TABLE projects (
    id         serial PRIMARY KEY,
    owner_id   integer NOT NULL REFERENCES users (id),
    name       text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX projects_owner ON projects (owner_id);
