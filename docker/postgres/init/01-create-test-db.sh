#!/bin/sh
# Runs once, when the Postgres data volume is first created.
# Creates the isolated databases used by automated tests (never the dev DB).
set -e
for db in littlesteps_test littlesteps_e2e; do
  # \gexec is a psql meta-command, so the SQL must come through stdin (not -c).
  echo "SELECT 'CREATE DATABASE $db' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$db')\\gexec" |
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB"
done
