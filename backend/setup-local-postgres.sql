-- Creates the local mtsms user and database (PostgreSQL 16/17).
--
-- The password is passed in, never written here. Use the value of POSTGRES_PASSWORD
-- from your .env:
--
--   psql postgres -v app_password="$(grep ^POSTGRES_PASSWORD= .env | cut -d= -f2-)" -f backend/setup-local-postgres.sql
--
\if :{?app_password}
\else
  \echo 'Pass the password: psql postgres -v app_password=... -f setup-local-postgres.sql'
  \quit
\endif

-- Create the mtsms role if it doesn't exist
SELECT format('CREATE ROLE mtsms WITH LOGIN PASSWORD %L', :'app_password')
WHERE NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'mtsms')\gexec

-- Grant privileges
ALTER ROLE mtsms CREATEDB;
ALTER ROLE mtsms WITH SUPERUSER;  -- Needed for Hibernate DDL operations

-- Create the database if it doesn't exist
SELECT 'CREATE DATABASE mtsms OWNER mtsms'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'mtsms')\gexec

-- Grant all privileges
GRANT ALL PRIVILEGES ON DATABASE mtsms TO mtsms;

\echo 'Local database ready. User: mtsms (password: the one you passed in)'
