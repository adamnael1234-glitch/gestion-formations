---
name: bat_usage_guide
description: Guide d'utilisation du fichier batch demarrer.bat
metadata:
  type: user
---

## Fichier : `demarrer.bat`

### Contenu du fichier
```
@echo off
rem Lanceur invisible : passe par wscript (aucune fenetre ne reste ouverte)
wscript //nologo "%~dp0demarrer.vbs"
```

### Fonctionnement

Ce fichier batch sert de **touche de lancement** pour l'application. Voici ce qu'il fait :

#### 1. **Lancement silencieux**
- Utilise `wscript //nologo` pour démarrer sans fenêtre console visible
- L'icône de commande ne s'affiche pas dans la barre des tâches

#### 2. **Chaîne d'exécution**
```
demarrer.bat
  ↓ exécute wscript
    ↓ lance demarrer.vbs
      ↓ exécute le script VBScript
        ↓ appelle demarrer.ps1 (PowerShell)
          ↓ PowerShell fait :
            • Vérifie le port 8000
            • Installe les dépendances le cas échéant
            • Lance les migrations Django
            • Build le frontend React/Vite
            • Démarre le backend Django sur http://127.0.0.1:8000
            • Ouvre le navigateur vers http://127.0.0.1:8000/
```

#### 2. **Ce que OUVRE le navigateur**

Le script PowerShell `demarrer.ps1` ouvre le navigateur vers :
- **`http://127.0.0.1:8000/`** — C'est le **backend Django**
- **Non** : `http://localhost:5176/` — C'est le port du frontend React en développement

#### 3. **Pour accéder au frontend (React)**

Le frontend React tourne normalement sur `http://localhost:5176/` mais :
- En mode **développement** : `npm run dev` sur le dossier frontend
- En mode **production** : Après `npm run build`, les fichiers sont dans `frontend/dist/`
- Via **Claude Code** : Le navigateur intégré ouvre sur l'application complète

#### 4. **Après lancement de demarrer.bat**

Une fois le script exécuté :

1. **Fonctionnement en arrière-plan** :
   - Aucune fenêtre console ne reste ouverte
   - Le processus tourne en silencieux

2. **Accès à l'application** :
   - Le navigateur s'ouvre automatiquement sur `http://127.0.0.1:8000/`
   - C'est l'interface Django complète avec :
     - Tableau de bord des formations
     - Gestion des formateurs
     - Inscription des participants
     - Statistiques

3. **Accéder manuellement au frontend React** :
   - Si vous voulez spécifiquement l'interface React de développement :
     - Ouvrez `http://localhost:5176/` dans votre navigateur
   - Ou utilisez Claude Code (navigateur intégré) qui donne accès aux deux

#### 5. **Démarrage alternatif**

Si vous voulez lancer uniquement le frontend React sans le backend Django :

```batch
:: Lancer juste le frontend React
cd "C:\Users\adamn\OneDrive\Desktop\gestion des formations et des inscriptions\projet4\frontend"
npm.cmd run dev
```

Cela ouvrira `http://localhost:5176/` sans démarrer le backend Django.

#### 6. **Démarrage complet (recommandé)**

Utilisez le fichier batch existant :
1. Double-cliquez sur `demarrer.bat` (ou sur le raccourci "Centre deFormation.lnk" sur le Bureau)
2. Le navigateur s'ouvrira sur `http://127.0.0.1:8000/`
   - C'est l'interface complète de gestion
   - Toutes les fonctionnalités (formations, formateurs, participants, stats) sont disponibles
   - L'API backend est incluse

#### 7. **Structure des fichiers**

```
projet4/
├── demarrer.bat          ← Nouveau fichier batch (lanceur silencieux)
├── demarrer.vbs         ← VBScript (lance le PowerShell)
├── demarrer.ps1         ← PowerShell (gestion complet)
├── backend/             ← Django backend
│   └── venv/            ← Environnement Python
├── frontend/            ← React frontend
│   ├── src/             ← Source
│   ├── dist/            ← Build de production
│   │   └── favicon.ico  ← Icône du raccourci
│   └── package.json
└── .claude/             ← Configuration Claude Code
```

### ✅ Résumé

| Action | Résultat |
|--------|----------|
| `demarrer.bat` | Lance tout (backend + frontend cache), ouvre `http://127.0.0.1:8000/` |
| `http://localhost:5176/` | Frontend React en développement seulement |
| Raccourci Bureau | Même chose que `demarrer.bat` |
| `npm run dev` (frontend) | Uniquement frontend React |

### 🎯 **Recommandation**

Utilisez le **raccourci Bureau "Centre de Formation"** ou le fichier **`demarrer.bat`** :
- ✅ Tout démarre (backend + frontend combiné)
- ✅ Navigation vers `http://127.0.0.1:8000/`
- ✅ Interface complète disponible
- ✅ Pas de fenêtre console visible

C'est la méthode recommandée pour une utilisation quotidienne de l'application de gestion des formations.