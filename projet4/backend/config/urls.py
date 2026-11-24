import mimetypes
import re
from pathlib import Path

from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import path, include, re_path

BASE_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = BASE_DIR.parent / 'frontend' / 'dist'


def _fichier_dist(chemin):
    """Resout un chemin sous frontend/dist en bloquant la traversee de repertoire."""
    cible = (DIST_DIR / chemin).resolve()
    try:
        cible.relative_to(DIST_DIR.resolve())
    except ValueError:
        return None
    return cible if cible.is_file() else None


def spa(request, path=''):
    """Sert le build React : assets statiques + fallback index.html (SPA)."""
    if DIST_DIR.exists():
        fichier = _fichier_dist(path)
        if fichier is not None:
            content_type = mimetypes.guess_type(str(fichier))[0]
            return FileResponse(fichier.open('rb'), content_type=content_type or 'application/octet-stream')
        index = DIST_DIR / 'index.html'
        if index.exists():
            return FileResponse(index.open('rb'), content_type='text/html')
    return Http404('Build frontend introuvable : lancez npm run build dans frontend/.')


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('formations_app.urls')),
    # Catch-all SPA : tout ce qui n'est ni /api ni /admin -> frontend/dist
    re_path(r'^(?!api/|admin/)(?P<path>.*)$', spa),
]
