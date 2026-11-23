# Gestion des formations et des inscriptions

Application full-stack : backend Django REST + frontend React (Vite).

## Démarrage rapide sous Windows

Double-cliquez sur `demarrer.bat` dans le dossier `projet4`. Le script démarre le backend Django avec SQLite et le frontend Vite, puis ouvre l'application dans le navigateur à l'adresse `http://127.0.0.1:5173/`.

Node.js, `backend/venv` et `frontend/node_modules` doivent être installés. Si une dépendance manque, suivez les commandes de la section Installation ci-dessous. Les journaux de démarrage sont enregistrés dans `%TEMP%\gestion-formations-app`.

## Préparer le logo

Le fichier source `frontend/logo-original.png` est détouré et recadré avec le script `frontend/scripts/prepare_logo.py`. Pour régénérer le logo et les icônes, lancez `python -m pip install -r scripts/requirements.txt`, puis `python scripts/prepare_logo.py --input logo-original.png --output-dir public` depuis `frontend`.

## Arborescence

```
projet4/
├── backend/
│   ├── config/            # settings.py, urls.py, wsgi.py, asgi.py, settings_sqlite.py (test sans PostgreSQL)
│   ├── formations_app/    # models, serializers, views, urls, admin, pagination
│   │   └── management/commands/seed_data.py
│   ├── .env
│   ├── requirements.txt
│   └── manage.py
└── frontend/
    ├── src/
    │   ├── api/           # axios.js + services par ressource
    │   ├── components/    # Layout, Loader, AlertBox, ConfirmModal, StatCard, Pagination, SearchBar, StatusBadge
    │   ├── hooks/         # useDebounce
    │   ├── pages/         # 10 écrans
    │   ├── utils/         # format.js
    │   └── styles/
    ├── .env              # VITE_API_URL=http://localhost:8000/api
    └── package.json
```

## Installation

### 1. PostgreSQL

```sql
CREATE USER formations_user WITH PASSWORD 'formations_pass';
CREATE DATABASE formations_db OWNER formations_user;
```

### 2. Backend

```bash
cd backend
python -m venv venv
# Windows : venv\Scripts\activate   |   Linux/Mac : source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data      # données de démonstration
python manage.py createsuperuser  # optionnel (admin Django)
python manage.py runserver      # http://localhost:8000
```

> Sans PostgreSQL, vous pouvez tester avec SQLite : `set DJANGO_SETTINGS_MODULE=config.settings_sqlite` puis `python manage.py migrate && python manage.py seed_data && python manage.py runserver`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

## URLs

| Interface | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API REST | http://localhost:8000/api/ |
| Admin Django | http://localhost:8000/admin/ |

## Endpoints API

| Méthode | Endpoint | Description |
|---|---|---|
| GET/POST | `/api/formations/` | Liste (filtres `statut`, `date_debut__gte`, `date_fin__lte`, `search`, tri, pagination 10/page) / création (`formateurs_ids`) |
| GET/PUT/PATCH/DELETE | `/api/formations/{id}/` | Détail / modification / suppression (règle R9) |
| GET | `/api/formations/{id}/participants/` | Inscrits actifs |
| GET | `/api/formations/{id}/places/` | `{capacite, occupees, disponibles}` |
| GET/POST | `/api/formateurs/` | Liste (recherche nom/prénom/spécialité) / création |
| GET/PUT/PATCH/DELETE | `/api/formateurs/{id}/` | CRUD |
| GET | `/api/formateurs/{id}/formations/` | Formations assurées |
| GET/POST | `/api/participants/` | Liste (recherche `search` nom/email) / création |
| GET/PUT/PATCH/DELETE | `/api/participants/{id}/` | CRUD |
| GET | `/api/participants/{id}/taux-presence/` | Taux global + par formation |
| GET/POST | `/api/inscriptions/` | Liste (filtres `formation`, `participant`, `statut`) / inscription (R4-R7) |
| GET/PUT/PATCH/DELETE | `/api/inscriptions/{id}/` | CRUD |
| POST | `/api/inscriptions/{id}/annuler/` | Annule l'inscription |
| GET/POST | `/api/presences/` | Liste (filtres `inscription`, `inscription__formation`, `inscription__participant`, `date_seance`) / enregistrement |
| GET/PUT/PATCH/DELETE | `/api/presences/{id}/` | CRUD |
| GET | `/api/statistiques/` | Statistiques globales |

## Exemples de requêtes

```bash
# Créer une formation
curl -X POST http://localhost:8000/api/formations/ \
  -H "Content-Type: application/json" \
  -d '{
    "titre": "Python avancé",
    "description": "Programmation avancée",
    "duree": 40,
    "date_debut": "2026-12-01",
    "date_fin": "2026-12-20",
    "capacite": 15,
    "statut": "planifiee",
    "formateurs_ids": [1, 2]
  }'

# Inscrire un participant
curl -X POST http://localhost:8000/api/inscriptions/ \
  -H "Content-Type: application/json" \
  -d '{"participant_id": 3, "formation_id": 1}'

# Réactiver une inscription annulée (renvoie 200 avec l'inscription réactivée)
curl -X POST http://localhost:8000/api/inscriptions/ \
  -H "Content-Type: application/json" \
  -d '{"participant_id": 3, "formation_id": 1}'

# Enregistrer une présence
curl -X POST http://localhost:8000/api/presences/ \
  -H "Content-Type: application/json" \
  -d '{"inscription_id": 1, "date_seance": "2026-12-05", "present": true, "observation": ""}'

# Annuler une inscription
curl -X POST http://localhost:8000/api/inscriptions/1/annuler/

# Statistiques
curl http://localhost:8000/api/statistiques/
```

## Tests rapides (règles de gestion)

| Règle | Test |
|---|---|
| R1 email unique | `POST /api/participants/` avec un email existant → 400 |
| R2 capacité > 0 | `POST /api/formations/` avec `capacite: 0` → 400 |
| R3 date_fin > date_debut | `POST /api/formations/` avec `date_fin <= date_debut` → 400 |
| R4 pas de doublon | `POST /api/inscriptions/` 2× même couple → 2ᵉ renvoie l'ancienne réactivée (si annulée) ou 400 |
| R5 capacité max | Inscrire au-delà de `capacite` → 400 « formation complète » |
| R6 formation fermée | Inscription sur formation `terminee`/`annulee` → 400 |
| R7 annulée non comptée | `GET /api/formations/{id}/places/` après annulation → `occupees` diminue |
| R8 présence valide | `POST /api/presences/` avec `date_seance` hors période ou inscription annulée → 400 |
| R9 suppression | `DELETE /api/formations/{id}/` sur formation commencée ou avec inscrits → 400 |
| R10 format erreurs | Toutes les erreurs → JSON `{"champ": ["message"]}` ou `{"detail": "..."}` |
