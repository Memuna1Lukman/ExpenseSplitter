from logging.config import fileConfig
from urllib.parse import quote_plus

from sqlalchemy import engine_from_config, pool
from alembic import context

from raw.models import Base
from raw.config import settings

config = context.config

if settings.database_hostname.startswith("postgresql://"):
    db_url = settings.database_hostname
else:
    ssl = "?sslmode=require" if settings.database_hostname not in {"localhost", "127.0.0.1", "postgres"} else ""
    db_url = (
        f"postgresql://{settings.database_username}:{quote_plus(settings.database_password)}"
        f"@{settings.database_hostname}:{settings.database_port}/{settings.database_name}{ssl}"
    )
config.set_main_option("sqlalchemy.url", db_url.replace("%", "%%"))

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()
        connection.commit()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
