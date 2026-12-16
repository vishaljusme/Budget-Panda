-- Run on a dedicated database. The installer creates and validates the roles first.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO anon,authenticated,bp_auth,bp_owner;
GRANT CREATE ON SCHEMA public TO bp_owner;
GRANT anon,authenticated TO bp_api;
CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION bp_auth;
CREATE SCHEMA IF NOT EXISTS hearth_private AUTHORIZATION bp_owner;
REVOKE ALL ON SCHEMA auth,hearth_private FROM PUBLIC;
GRANT USAGE ON SCHEMA auth TO bp_owner,authenticated,anon;
ALTER ROLE bp_auth SET search_path=auth,public;
ALTER ROLE bp_api SET statement_timeout='15s';
ALTER ROLE bp_api SET idle_in_transaction_session_timeout='15s';
