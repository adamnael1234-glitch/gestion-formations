# Gestion des formations et des inscriptions

Application full-stack : backend Django REST + frontend React (Vite).

## Démarrage rapide sous Windows

Double-cliquez sur `demarrer.bat` dans le dossier `projet4`. Le script démarre le backend Django connecté à PostgreSQL et le frontend Vite, puis ouvre l'application dans le navigateur à l'adresse `http://127.0.0.1:5173/`.

Node.js, `backend/venv` et `frontend/node_modules` doivent être installés. Si une dépendance manque, suivez les commandes de la section Installation ci-dessous. Les journaux de démarrage sont enregistrés dans `%TEMP%\gestion-formations-app`.

## Préparer le logo

Le fichier source `frontend/logo-original.png` est détouré et recadré avec le script `frontend/scripts/prepare_logo.py`. Pour régénérer le logo et les icônes, lancez `python -m pip install -r scripts/requirements.txt`, puis `python scripts/prepare_logo.py --input logo-original.png --output-dir public` depuis `frontend`.

## Arborescence

```
projet4/
├── backend/
│   ├── config/            # settings.py, urls.py, wsgi.py, asgi.py
│   ├── formations_app/    # models, serializers, views, urls, admin, pagination
│   │   └── management/commands/seed_data.py
│   ├── .env               # local, jamais versionne
│   ├── .env.example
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

### 1. PostgreSQL et variables d'environnement

Depuis une session `psql` d'administration, créez le rôle sans mot de passe en ligne de commande, définissez son mot de passe de façon interactive, puis créez la base :

```sql
CREATE ROLE votre_utilisateur LOGIN;
\password votre_utilisateur
CREATE DATABASE votre_base OWNER votre_utilisateur;
```

Dans `backend`, copiez `.env.example` vers `.env`, puis définissez `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` et `DB_PORT` avec les paramètres de votre environnement. Vous pouvez définir `DATABASE_URL` à la place des variables `DB_*`; elle est prioritaire si les deux formats sont renseignés. Le fichier `.env` est ignoré par Git et ne doit pas être partagé.

### 2. Backend

```bash
cd backend
python -m venv venv
# Windows : venv\Scripts\activate   |   Linux/Mac : source venv/bin/activate
pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py seed_data      # données de démonstration
python manage.py createsuperuser  # optionnel (admin Django)
python manage.py runserver      # http://localhost:8000
```

La configuration normale exige PostgreSQL et échoue clairement si les variables de connexion manquent. Pour vérifier la connexion avec une requête simple :

```bash
python manage.py shell -c "from django.db import connection; c=connection.cursor(); c.execute('SELECT 1'); print(c.fetchone()[0])"
```

Les migrations créent notamment `Formation`, `Participant`, `Inscription`, `AffectationFormateur` et `Presence`. Les inscriptions ont une clé étrangère vers la formation et le participant, avec unicité du couple formation-participant. Les présences dépendent d'une inscription. Le projet ne définit pas de modèle distinct pour les sessions ou les groupes.

Pour lancer les tests avec PostgreSQL : `python manage.py test`. Django crée une base de test temporaire; l'utilisateur PostgreSQL doit donc avoir le droit de créer une base.

Si PostgreSQL n'est pas disponible, lancez `python manage.py test --settings=config.settings_sqlite`. Cette configuration SQLite en mémoire est explicite et sert aux tests locaux; elle ne valide pas le comportement spécifique à PostgreSQL.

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
