"""One-command setup of a local MySQL database for BloomSurvey.

Run from the backend/ folder, with the virtual environment active:
    python -m scripts.setup_local_db            # set up (safe to run again)
    python -m scripts.setup_local_db --reset    # delete the local database and start fresh

What it does:
  1. Connects to the MySQL server on this computer using an admin account (usually root).
  2. Creates the `bloomsurvey` database and a `bloom` user that can only use that database.
  3. Writes backend/.env with the connection details and a random login secret.
  4. Creates the tables (alembic upgrade head) and loads the sample data (scripts.seed).

You need MySQL 8.0 or newer installed and running. See backend/README.md.
"""

import argparse
import getpass
import re
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

import pymysql

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"
ENV_EXAMPLE = BACKEND_DIR / ".env.example"

DB_NAME = "bloomsurvey"
APP_USER = "bloom"
APP_USER_HOSTS = ("localhost", "127.0.0.1")


def ask(prompt: str, default: str) -> str:
    value = input(f"{prompt} [{default}]: ").strip()
    return value or default


def fail(message: str) -> None:
    print(f"\n✗ {message}")
    sys.exit(1)


def connect_as_admin(host: str, port: int, user: str, password: str) -> pymysql.connections.Connection:
    try:
        return pymysql.connect(host=host, port=port, user=user, password=password, charset="utf8mb4")
    except pymysql.err.OperationalError as exc:
        code = exc.args[0] if exc.args else None
        if code == 2003:
            fail(
                f"Could not reach MySQL at {host}:{port}. Is the MySQL server installed and running?\n"
                "  macOS:   brew services start mysql\n"
                "  Windows: open Services and start 'MySQL84' (or the name you chose in MySQL Configurator)"
            )
        if code == 1045:
            fail(f"MySQL refused the login for '{user}'. Check the admin password and try again.")
        fail(f"Could not connect to MySQL: {exc}")
    raise AssertionError("unreachable")


def check_version(conn: pymysql.connections.Connection) -> str:
    with conn.cursor() as cur:
        cur.execute("SELECT VERSION()")
        version = cur.fetchone()[0]
    major = int(re.match(r"(\d+)", version).group(1))
    if major < 8:
        fail(f"MySQL {version} is too old. Please install MySQL 8.0 or newer.")
    return version


def create_database_and_user(conn, app_password: str, reset: bool) -> None:
    with conn.cursor() as cur:
        if reset:
            cur.execute(f"DROP DATABASE IF EXISTS `{DB_NAME}`")
            print(f"  • Deleted the old `{DB_NAME}` database")
        cur.execute(
            f"CREATE DATABASE IF NOT EXISTS `{DB_NAME}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
        )
        for host in APP_USER_HOSTS:
            cur.execute("CREATE USER IF NOT EXISTS %s@%s IDENTIFIED BY %s", (APP_USER, host, app_password))
            # If the user already existed, give it the new password we are writing to .env.
            cur.execute("ALTER USER %s@%s IDENTIFIED BY %s", (APP_USER, host, app_password))
            cur.execute(f"GRANT ALL PRIVILEGES ON `{DB_NAME}`.* TO %s@%s", (APP_USER, host))
    conn.commit()


def set_env_value(text: str, key: str, value: str) -> str:
    line = f"{key}={value}"
    pattern = re.compile(rf"^{re.escape(key)}=.*$", re.MULTILINE)
    if pattern.search(text):
        return pattern.sub(lambda _m: line, text)
    return text.rstrip("\n") + f"\n{line}\n"


def write_env(database_url: str) -> None:
    if ENV_FILE.exists():
        text = ENV_FILE.read_text(encoding="utf-8")
        backup = ENV_FILE.with_name(".env.backup")
        shutil.copyfile(ENV_FILE, backup)
        print(f"  • Saved your previous settings to {backup.name}")
    else:
        text = ENV_EXAMPLE.read_text(encoding="utf-8")

    text = set_env_value(text, "DATABASE_URL", database_url)
    text = set_env_value(text, "DB_SSL_CA", "")
    # Keep an existing login secret; create one if it's missing or empty.
    current_secret = re.search(r"^JWT_SECRET=(.*)$", text, re.MULTILINE)
    if not current_secret or len(current_secret.group(1).strip()) < 32:
        text = set_env_value(text, "JWT_SECRET", secrets.token_urlsafe(48))

    ENV_FILE.write_text(text, encoding="utf-8")
    print(f"  • Wrote {ENV_FILE.relative_to(BACKEND_DIR.parent)}")


def run_step(description: str, args: list[str]) -> None:
    print(f"  • {description} ...")
    result = subprocess.run([sys.executable, *args], cwd=BACKEND_DIR)
    if result.returncode != 0:
        fail(f"'{' '.join(args)}' failed (see the messages above).")


def main() -> None:
    parser = argparse.ArgumentParser(description="Set up a local MySQL database for BloomSurvey.")
    parser.add_argument("--reset", action="store_true", help="delete the local database and rebuild it")
    args = parser.parse_args()

    print("BloomSurvey: local database setup\n")
    print("This needs an admin account on your MySQL server (usually 'root').")
    print("Its password is used only now and is not saved.\n")

    host = ask("MySQL host", "127.0.0.1")
    port = int(ask("MySQL port", "3306"))
    admin_user = ask("Admin user", "root")
    admin_password = getpass.getpass(f"Password for '{admin_user}' (just press Enter if it has none): ")

    if args.reset:
        answer = input(f"\nThis deletes ALL data in the local `{DB_NAME}` database. Type 'yes' to continue: ")
        if answer.strip().lower() != "yes":
            fail("Cancelled. Nothing was changed.")

    print()
    conn = connect_as_admin(host, port, admin_user, admin_password)
    try:
        version = check_version(conn)
        print(f"  • Connected to MySQL {version}")
        # Hex only, so the password never needs escaping inside the URL.
        app_password = secrets.token_hex(16)
        create_database_and_user(conn, app_password, args.reset)
        print(f"  • Database `{DB_NAME}` and user `{APP_USER}` are ready")
    finally:
        conn.close()

    write_env(f"mysql+pymysql://{APP_USER}:{app_password}@{host}:{port}/{DB_NAME}")
    run_step("Creating tables", ["-m", "alembic", "upgrade", "head"])
    run_step("Loading sample data", ["-m", "scripts.seed"])

    print("\n✓ Done. Start the API with:")
    print("    uvicorn app.main:app --reload --host 0.0.0.0")
    print("  then open http://localhost:8000/api/v1/health")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nCancelled.")
        sys.exit(1)
