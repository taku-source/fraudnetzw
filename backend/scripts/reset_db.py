import os
import sys
import subprocess
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from app.config import settings


def main():
    db_url = settings.DATABASE_URL
    try:
        parsed = make_url(db_url)
        driver = parsed.get_backend_name() if hasattr(parsed, 'get_backend_name') else parsed.drivername
        target_db = parsed.database
    except Exception:
        driver = None
        target_db = db_url.rsplit('/', 1)[-1]

    if driver and driver.startswith('sqlite'):
        # For sqlite, attempt a metadata drop_all to remove all tables.
        if not target_db:
            print('SQLite in-memory or invalid DB path; cannot reset automatically.')
            sys.exit(1)
        print('Detected SQLite DB; dropping all tables via SQLAlchemy metadata.drop_all')
        try:
            from app.database import Base
            engine = create_engine(db_url)
            Base.metadata.drop_all(bind=engine)
            print('Dropped all tables from sqlite DB')
        except Exception as e:
            print('Failed to drop sqlite tables, will attempt file removal as fallback:', e)
            # fallback to file removal
            backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
            db_path = target_db
            if db_path.startswith('./') or db_path.startswith('.\\'):
                db_path = os.path.join(backend_dir, db_path[2:])
            db_path = os.path.abspath(db_path)
            if os.path.exists(db_path):
                print('Removing sqlite DB file:', db_path)
                try:
                    os.remove(db_path)
                except Exception as e2:
                    print('Failed to remove sqlite file:', e2)
                    sys.exit(2)
            else:
                print('SQLite DB file not found, nothing to remove:', db_path)

    else:
        if not target_db:
            print('Could not determine target database from DATABASE_URL:', db_url)
            sys.exit(1)
        admin_db = 'postgres'
        admin_url = db_url.replace(f'/{target_db}', f'/{admin_db}', 1)

        print('Using admin URL:', admin_url)
        print('Target DB:', target_db)

        engine = create_engine(admin_url)
        try:
            with engine.connect() as conn:
                conn = conn.execution_options(isolation_level='AUTOCOMMIT')
                print('Dropping database if exists:', target_db)
                conn.execute(text(f'DROP DATABASE IF EXISTS "{target_db}"'))
                print('Creating database:', target_db)
                conn.execute(text(f'CREATE DATABASE "{target_db}"'))
        except Exception as e:
            print('Error dropping/creating database:', e)
            sys.exit(2)

    # Run alembic migrations
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    print('Running alembic migrations in', backend_dir)
    r = subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', 'head'], cwd=backend_dir)
    if r.returncode != 0:
        print('Alembic failed with exit code', r.returncode)
        sys.exit(r.returncode)

    print('Database reset and migrations applied successfully.')


if __name__ == '__main__':
    main()
