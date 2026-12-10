#!/bin/sh
set -eu

# Initialize separate schemas and least-privilege roles for Django (public) and Prisma (gateway).
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  DO \$\$
  BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DJANGO_DB_USER}') THEN
      EXECUTE format('CREATE ROLE %I WITH LOGIN PASSWORD %L NOBYPASSRLS', '${DJANGO_DB_USER}', '${DJANGO_DB_PASSWORD}');
    END IF;

    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${GATEWAY_DB_USER}') THEN
      EXECUTE format('CREATE ROLE %I WITH LOGIN PASSWORD %L NOBYPASSRLS', '${GATEWAY_DB_USER}', '${GATEWAY_DB_PASSWORD}');
    END IF;
  END
  \$\$;

  CREATE SCHEMA IF NOT EXISTS gateway AUTHORIZATION "${GATEWAY_DB_USER}";

  -- Restrict gateway user to the gateway schema only
  REVOKE ALL ON SCHEMA public FROM "${GATEWAY_DB_USER}";
  REVOKE ALL ON ALL TABLES IN SCHEMA public FROM "${GATEWAY_DB_USER}";
  GRANT USAGE, CREATE ON SCHEMA gateway TO "${GATEWAY_DB_USER}";

  -- Grant Django API user ownership of public schema objects
  GRANT ALL ON SCHEMA public TO "${DJANGO_DB_USER}";
  REVOKE ALL ON SCHEMA gateway FROM "${DJANGO_DB_USER}";
EOSQL
