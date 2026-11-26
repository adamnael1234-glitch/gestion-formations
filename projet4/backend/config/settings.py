import os
import secrets
import sys
from pathlib import Path
from datetime import timedelta
from urllib.parse import parse_qs, unquote, urlsplit

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')

# SECRET_KEY : jamais de fallback faible en production.
# En dev (DEBUG) sans cle, on en genere une aleatoire (sessions remises a zero au redemarrage).
DEBUG = os.environ.get('DEBUG', 'False') == 'True'
_env_secret = os.environ.get('SECRET_KEY', '').strip()
if _env_secret:
    SECRET_KEY = _env_secret
elif DEBUG:
    SECRET_KEY = secrets.token_urlsafe(50)
    print('ATTENTION : SECRET_KEY absente de .env — cle aleatoire generee (dev uniquement).', file=sys.stderr)
else:
    raise RuntimeError('SECRET_KEY manquante : definissez-la dans backend/.env (voir .env.example).')

# Hotes autorises : liste separee par virgules dans .env, defaut localhost only.
_allowed = os.environ.get('ALLOWED_HOSTS', '').strip()
ALLOWED_HOSTS = [h.strip() for h in _allowed.split(',') if h.strip()] or ['127.0.0.1', 'localhost']

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'corsheaders',
    'django_filters',
    'formations_app',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

def _required_db_setting(name):
    value = os.environ.get(name, '').strip()
    if not value:
        raise RuntimeError(
            f'{name} manquant : configurez PostgreSQL dans backend/.env '
            '(voir backend/.env.example).'
        )
    return value


DATABASE_URL = os.environ.get('DATABASE_URL', '').strip()
if os.environ.get('DJANGO_SETTINGS_MODULE') == 'config.settings_sqlite':
    # Backend de test local explicitement choisi; aucune bascule automatique.
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': ':memory:',
        }
    }
elif DATABASE_URL:
    parsed_database_url = urlsplit(DATABASE_URL)
    if parsed_database_url.scheme not in ('postgres', 'postgresql'):
        raise RuntimeError('DATABASE_URL doit utiliser le schéma postgres:// ou postgresql://.')
    if not parsed_database_url.path.strip('/'):
        raise RuntimeError('DATABASE_URL doit inclure le nom de la base de données.')

    DATABASE_OPTIONS = {}
    query_options = parse_qs(parsed_database_url.query)
    if 'sslmode' in query_options:
        DATABASE_OPTIONS['sslmode'] = query_options['sslmode'][-1]

    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': unquote(parsed_database_url.path.lstrip('/')),
            'USER': unquote(parsed_database_url.username or ''),
            'PASSWORD': unquote(parsed_database_url.password or ''),
            'HOST': parsed_database_url.hostname or '',
            'PORT': parsed_database_url.port or 5432,
            'OPTIONS': DATABASE_OPTIONS,
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': _required_db_setting('DB_NAME'),
            'USER': _required_db_setting('DB_USER'),
            'PASSWORD': _required_db_setting('DB_PASSWORD'),
            'HOST': _required_db_setting('DB_HOST'),
            'PORT': os.environ.get('DB_PORT', '5432'),
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'Africa/Casablanca'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

CORS_ALLOWED_ORIGINS = [
    'http://localhost:5173',
]
CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^https?://(localhost|127\.0\.0\.1)(:\d+)?$',
]
CORS_ALLOW_CREDENTIALS = True

# Dev uniquement : autorise tous les origines (évite les "Network Error" CORS)
if DEBUG:
    CORS_ALLOW_ALL_ORIGINS = True

SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_HTTPONLY = False  # le frontend doit lire le cookie csrftoken
if os.environ.get('SECURE_SSL', 'False') == 'True':
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = True
    SECURE_HSTS_SECONDS = 31536000

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'formations_app.pagination.StandardResultsSetPagination',
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
    ],
}
