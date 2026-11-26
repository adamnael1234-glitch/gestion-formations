"""Paramètres SQLite en mémoire, réservés aux tests locaux sans PostgreSQL."""

# `manage.py test --settings=config.settings_sqlite` sélectionne explicitement
# ce module. La configuration normale reste PostgreSQL et ne bascule pas ici.
from .settings import *  # noqa: F401,F403
