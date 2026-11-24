---
name: user_guide_ar
description: Guide d'utilisation de l'application en arabe
metadata:
  type: user
---

## guide d'utilisation

L'application "Gestion des formations et des inscriptions" est maintenant opérationnelle. Voise comment y accéder et l'utiliser :

### 🌐 Accès à l'application

**Frontend (Interface utilisateur) :**
- URL : `http://localhost:5176` (via le navigateur Claude Code)
- Ou via le raccourci sur le bureau : "Centre de Formation"

**Backend (API Django) :**
- URL : `http://127.0.0.1:8000`
- API formations : `http://127.0.0.1:8000/api/formations/`
- API statistiques : `http://127.0.0.1:8000/api/statistiques/`

### 📋 Fonctionnalités principales

**Tableau de bord :**
- Vue d'ensemble des formations
- Statistiques en temps réel
- Navigation entre les sections

**Formations :**
- Lister toutes les formations
- Voir les détails d'une formation
- Créer une nouvelle formation
- Modifier une formation existante
- Supprimer/Annuler une formation

**Formateurs :**
- Lister les formateurs
- Voir les détails d'un formateur
- Assigner des formateurs à une formation

**Participants :**
- Lister les participants
- S'inscrire à une formation
- Annuler une inscription
- Voir le taux de présence

**Statistiques :**
- Répartition des participants par formation
- Taux de remplissage moyen
- Taux de présence global
- Répartition mensuelle des inscriptions

### 🔧 Points d'entrée API

```
GET  /api/formations/       - Lister les formations avec filtres
GET  /api/formations/{id}/  - Détails d'une formation
POST /api/formations/       - Créer une nouvelle formation
PUT  /api/formations/{id}/  - Modifier une formation
DELETE /api/formations/{id}/ - Supprimer une formation

GET  /api/statistiques/     - Statistiques générales
GET  /api/formations/{id}/participants/ - Participants d'une formation
GET  /api/formations/{id}/places/       - Places disponibles

GET  /api/participants/     - Lister les participants
POST /api/participants/     - Créer un participant

GET  /api/inscriptions/     - Lister les inscriptions
POST /api/inscriptions/     - Créer une inscription
POST /api/inscriptions/{id}/annuler - Annuler une inscription

GET  /api/presences/        - Lister les présences
POST /api/presences/        - Enregistrer une présence
```

### 🚀 Lancer l'application

**Méthode 1 : Raccourci bureau**
- Double-cliquer sur l'icône "Centre de Formation" sur le bureau
- L'application se lance silencieusement en arrière-plan

**Méthode 2 : PowerShell**
```
PowerShell -ExecutionPolicy Bypass -File "C:\Users\adamn\OneDrive\Desktop\gestion des formations et des inscriptions\projet4\demarrer.ps1"
```

**Méthode 3 : Démarrage manuel**
- Backend : `cd backend && .\venv\Scripts\python.exe manage.py runserver 8000`
- Frontend : `cd frontend && npm.cmd run dev`

### ⚠️ Notes importantes

1. Le backend Django tourne sur `http://127.0.0.1:8000`
2. Le frontend React tourne sur `http://localhost:5176` (ou via Claude Code)
3. L'application utilise une base de données SQLite par défaut
4. Les identifiants par défaut ne sont pas requis (pas d'authentification frontend)
5. Les formations ont des capacités limitées (verrouillage au capach)

### 🆘 En cas de problème

- Vérifier que les deux serveurs sont en cours d'exécution
- Consulter les logs dans `projet4/logs/`
- Redémarrer via le raccourci bureau ou le PowerShell
- L'API retourne des erreurs structurées en JSON avec des champs `detail`

### 📊 Exemple de réponse API

```json
GET /api/formations/
{
  "count": 7,
  "results": [
    {
      "id": 1,
      "titre": "Python pour la Data Science",
      "description": "Initiation à Python et aux bibliothèques pandas/numpy.",
      "duree": 40,
      "date_debut": "2026-11-10",
      "date_fin": "2026-12-20",
      "capacite": 20,
      "statut": "en_cours",
      "formateurs": [...],
      "nb_inscrits_actifs": 7,
      "places_disponibles": 13,
      "supprimable": false,
      "raison_non_supprimable": "Cette formation est en cours ou terminée..."
    }
  ]
}
```

L'application est prête à l'emploi ! Vous pouvez commencer à gérer les formations, les formateurs, les participants et consulter les statistiques.

**Bonne utilisation !**