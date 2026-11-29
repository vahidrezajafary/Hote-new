#!/usr/bin/env python3
"""One-time, checksummed import into a disposable database before services use it."""
import getpass
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
DEPLOY = ROOT / "deploy"
IMPORT = DEPLOY / "import"
ENV_FILE = os.environ.get("HOTEL_ENV_FILE", "/etc/hotel-concierge/runtime.env")
DC = ["docker", "compose", "--env-file", ENV_FILE]


def run(args, *, data=None, text=True, capture=False):
    return subprocess.run(
        args,
        cwd=DEPLOY,
        input=data,
        text=text,
        capture_output=capture,
        check=True,
    )


def sql(query, *, db="postgres"):
    result = run(
        DC + ["exec", "-T", "db", "psql", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-Atc", query],
        capture=True,
    )
    return result.stdout.strip()


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_manifest(manifest):
    for relative, expected in manifest["sha256"].items():
        path = IMPORT / relative
        if not path.is_file() or digest(path) != expected:
            raise SystemExit(f"Transfer checksum failed: {relative}")


def main():
    manifest_path = IMPORT / "manifest.json"
    if not manifest_path.is_file():
        raise SystemExit("No Cloud transfer package found; use the normal fresh-install path.")
    manifest = json.loads(manifest_path.read_text())
    verify_manifest(manifest)
    if sql("SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname='hotel')") == "t" and sql(
        "SELECT to_regclass('hotel_deploy.state') IS NOT NULL", db="hotel"
    ) == "t" and sql("SELECT value FROM hotel_deploy.state WHERE key='cloud_import_complete'", db="hotel") == "yes":
        print("Cloud import already completed; existing hotel data preserved.")
        return

    print("Preparing an isolated transfer database; the main database is untouched.")
    # The Cloud export carries read-only ACLs for this managed role. A NOLOGIN
    # compatibility role lets pg_restore preserve those ACLs without adding access.
    sql("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='dashboard_user') THEN CREATE ROLE dashboard_user NOLOGIN; END IF; END $$")
    sql("DROP DATABASE IF EXISTS hotel WITH (FORCE)")
    sql("CREATE DATABASE hotel TEMPLATE template0")
    sql("ALTER DATABASE hotel SET \"app.settings.jwt_exp\" TO '3600'")
    sql("CREATE SCHEMA extensions; CREATE SCHEMA auth AUTHORIZATION supabase_admin; CREATE SCHEMA drizzle; CREATE SCHEMA storage AUTHORIZATION supabase_admin; CREATE EXTENSION pgcrypto WITH SCHEMA extensions; CREATE EXTENSION \"uuid-ossp\" WITH SCHEMA extensions; CREATE EXTENSION pg_stat_statements WITH SCHEMA extensions", db="hotel")
    # template0 already owns the default public schema. The generated restore
    # list selects only Auth/Storage/app objects and omits that duplicate schema
    # plus unrelated Cloud-only GraphQL, Vault and Realtime internals.
    run(DC + ["cp", str(IMPORT / "cloud-base.backup"), "db:/tmp/hotel-cloud-base.backup"])
    run(DC + ["cp", str(IMPORT / "cloud-base.list"), "db:/tmp/hotel-cloud-base.list"])
    try:
        run(DC + ["exec", "-T", "db", "pg_restore", "-U", "postgres", "-d", "hotel", "--exit-on-error", "--use-list=/tmp/hotel-cloud-base.list", "/tmp/hotel-cloud-base.backup"])
    finally:
        run(DC + ["exec", "-T", "db", "rm", "-f", "/tmp/hotel-cloud-base.backup", "/tmp/hotel-cloud-base.list"])
    sql("GRANT USAGE ON SCHEMA auth TO supabase_auth_admin; GRANT USAGE ON SCHEMA storage TO supabase_storage_admin", db="hotel")
    sql("CREATE SCHEMA IF NOT EXISTS hotel_deploy; CREATE TABLE IF NOT EXISTS hotel_deploy.state(key text PRIMARY KEY,value text NOT NULL);", db="hotel")

    profiles = json.loads((IMPORT / "public" / "profiles.json").read_text())
    profile_json = json.dumps(profiles, ensure_ascii=False, separators=(",", ":"))
    incoming = f"jsonb_to_recordset({literal(profile_json)}::jsonb) AS x(id uuid,username text)"
    missing = int(sql(f"SELECT count(*) FROM {incoming} LEFT JOIN auth.users u ON u.id=x.id WHERE u.id IS NULL", db="hotel"))
    temporary = None
    if missing:
        temporary = os.environ.get("HOTEL_TRANSFER_TEMP_PASSWORD")
        if not temporary:
            print(f"{missing} newer accounts need one temporary password; four backup accounts keep their passwords.")
            temporary = getpass.getpass("Temporary password for those accounts (hidden): ")
            if temporary != getpass.getpass("Repeat temporary password: "):
                raise SystemExit("Passwords do not match.")
        if not 6 <= len(temporary) <= 128:
            raise SystemExit("Temporary password must contain 6 to 128 characters.")
        password = literal(temporary)
        sql(f"""
            WITH incoming AS (SELECT * FROM {incoming})
            INSERT INTO auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_anonymous)
            SELECT '00000000-0000-0000-0000-000000000000',x.id,'authenticated','authenticated',x.username||'@accounts.hotel.internal',extensions.crypt({password},extensions.gen_salt('bf')),now(),
                   '{{"provider":"email","providers":["email"]}}'::jsonb,'{{"email_verified":true}}'::jsonb,now(),now(),false
            FROM incoming x LEFT JOIN auth.users u ON u.id=x.id WHERE u.id IS NULL ON CONFLICT DO NOTHING;
        """, db="hotel")
        sql(f"""
            WITH incoming AS (SELECT * FROM {incoming})
            INSERT INTO auth.identities(provider_id,user_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
            SELECT x.id::text,x.id,jsonb_build_object('sub',x.id::text,'email',x.username||'@accounts.hotel.internal','email_verified',true),'email',now(),now(),now()
            FROM incoming x JOIN auth.users u ON u.id=x.id LEFT JOIN auth.identities i ON i.user_id=x.id AND i.provider='email'
            WHERE i.user_id IS NULL ON CONFLICT DO NOTHING;
        """, db="hotel")
        temporary = None

    tables = manifest["table_order"]
    quoted = ",".join("public." + table for table in tables)
    # Historical rows must remain byte-for-byte snapshots: normal order/finance
    # triggers are for new mutations and would reject or recalculate old rows.
    for table in tables:
        sql(f"ALTER TABLE public.{table} DISABLE TRIGGER USER", db="hotel")
    sql(f"TRUNCATE {quoted} RESTART IDENTITY CASCADE", db="hotel")
    for table in tables:
        rows = json.loads((IMPORT / "public" / f"{table}.json").read_text())
        if table == "hotel_ai_settings":
            for row in rows:
                row["encrypted_key"] = None
                row["blocked_reason"] = None
        if not rows:
            continue
        payload = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
        sql(f"INSERT INTO public.{table} SELECT * FROM jsonb_populate_recordset(NULL::public.{table},{literal(payload)}::jsonb)", db="hotel")
    for table in tables:
        sql(f"ALTER TABLE public.{table} ENABLE TRIGGER USER", db="hotel")

    sql("SELECT setval('public.hotel_ticket_code',greatest(1001,coalesce(max((data->>'code')::bigint),1000)+1),false) FROM public.tickets", db="hotel")
    latest = ROOT / "drizzle" / "migrations" / "0010_order_creator_immutable_audit.sql"
    if sql("SELECT NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='order_attribution_guard' AND tgrelid='public.tickets'::regclass)", db="hotel") == "t":
        run(DC + ["exec", "-T", "db", "psql", "-U", "postgres", "-d", "hotel", "-v", "ON_ERROR_STOP=1"], data=latest.read_text())
    sql("CREATE TABLE IF NOT EXISTS hotel_deploy.applied_migrations(name text PRIMARY KEY,sha256 text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())", db="hotel")
    for path in sorted((ROOT / "drizzle" / "migrations").glob("*.sql")):
        sql(f"INSERT INTO hotel_deploy.applied_migrations(name,sha256) VALUES({literal(path.name)},{literal(digest(path))}) ON CONFLICT DO NOTHING", db="hotel")
    sql("INSERT INTO hotel_deploy.state(key,value) VALUES('cloud_import_complete','yes') ON CONFLICT(key) DO UPDATE SET value='yes'", db="hotel")

    expected = manifest["counts"]
    checks = {"auth_users": "SELECT count(*) FROM auth.users", "storage_files": "SELECT count(*) FROM storage.objects WHERE bucket_id='hotel-menu-images'"}
    for table in tables:
        checks[table] = f"SELECT count(*) FROM public.{table}"
    for key, query in checks.items():
        if key == "storage_files":
            continue
        actual = int(sql(query, db="hotel"))
        if actual != expected[key]:
            raise SystemExit(f"Import verification failed for {key}: expected {expected[key]}, got {actual}")
    print(f"Cloud data verified: {expected['auth_users']} accounts and {expected['tickets']} orders. Gemini key must be entered again.")
    print("Photo upload remains and will run after Storage starts.")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print("Cloud import stopped safely before the hotel services switched to the transfer database.", file=sys.stderr)
        raise SystemExit(error.returncode or 1)
