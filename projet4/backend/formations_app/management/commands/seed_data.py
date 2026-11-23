import random
from datetime import date, timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from formations_app.models import (
    Formateur, Formation, Participant, Inscription, Presence,
)


class Command(BaseCommand):
    help = "Remplit la base de données avec des données de démonstration"

    def handle(self, *args, **options):
        if Formateur.objects.exists():
            self.stdout.write(self.style.WARNING("La base contient déjà des données, seed ignoré."))
            return

        random.seed(42)
        aujourd_hui = timezone.localdate()

        # --- Formateurs ---
        formateurs_data = [
            ("Benali", "Youssef", "y.benali@centre-formation.ma", "0600000001", "Informatique / Python"),
            ("Tazi", "Salma", "s.tazi@centre-formation.ma", "0600000002", "Gestion de projet"),
            ("El Amrani", "Karim", "k.elamrani@centre-formation.ma", "0600000003", "Marketing digital"),
            ("Bennani", "Laila", "l.bennani@centre-formation.ma", "0600000004", "Comptabilité"),
            ("Chraibi", "Omar", "o.chraibi@centre-formation.ma", "0600000005", "Langues / Anglais"),
        ]
        formateurs = [
            Formateur.objects.create(nom=n, prenom=p, email=e, telephone=t, specialite=s)
            for n, p, e, t, s in formateurs_data
        ]

        # --- Participants ---
        participants_data = [
            ("Alami", "Nadia", "n.alami@mail.com", "0611111111", "Entreprise A"),
            ("Bouziane", "Mehdi", "m.bouziane@mail.com", "0611111112", "Entreprise B"),
            ("Chafik", "Sara", "s.chafik@mail.com", "0611111113", "Indépendant"),
            ("El Fassi", "Rachid", "r.elfassi@mail.com", "0611111114", "Entreprise C"),
            ("Fassi", "Imane", "i.fassi@mail.com", "0611111115", "Entreprise A"),
            ("Ghazouani", "Yassine", "y.ghazouani@mail.com", "0611111116", "Entreprise D"),
            ("Hajji", "Amina", "a.hajji@mail.com", "0611111117", "Indépendant"),
            ("Idrissi", "Bilal", "b.idrissi@mail.com", "0611111118", "Entreprise E"),
            ("Joundy", "Salma", "s.joundy@mail.com", "0611111119", "Entreprise B"),
            ("Kabbaj", "Othmane", "o.kabbaj@mail.com", "0611111120", "Entreprise C"),
            ("Lahlou", "Meryem", "m.lahlou@mail.com", "0611111121", "Entreprise D"),
            ("Mansouri", "Anas", "a.mansouri@mail.com", "0611111122", "Indépendant"),
            ("Naciri", "Zineb", "z.naciri@mail.com", "0611111123", "Entreprise A"),
            ("Ouali", "Hicham", "h.ouali@mail.com", "0611111124", "Entreprise E"),
            ("Rami", "Dounia", "d.rami@mail.com", "0611111125", "Indépendant"),
        ]
        participants = [
            Participant.objects.create(nom=n, prenom=p, email=e, telephone=t, organisme=o)
            for n, p, e, t, o in participants_data
        ]

        # --- Formations ---
        formations_def = [
            {
                "titre": "Python pour la Data Science",
                "description": "Initiation à Python et aux bibliothèques pandas/numpy.",
                "duree": 40, "capacite": 20, "statut": "en_cours",
                "debut": aujourd_hui - timedelta(days=10), "fin": aujourd_hui + timedelta(days=30),
            },
            {
                "titre": "Gestion de projet Agile (Scrum)",
                "description": "Méthodologies agiles, rôles et cérémonie Scrum.",
                "duree": 24, "capacite": 15, "statut": "planifiee",
                "debut": aujourd_hui + timedelta(days=20), "fin": aujourd_hui + timedelta(days=50),
            },
            {
                "titre": "Marketing digital & Réseaux sociaux",
                "description": "Stratégie digitale, SEO, SEA et gestion des campagnes.",
                "duree": 32, "capacite": 25, "statut": "planifiee",
                "debut": aujourd_hui + timedelta(days=45), "fin": aujourd_hui + timedelta(days=80),
            },
            {
                "titre": "Comptabilité & Gestion d'entreprise",
                "description": "Bases comptables, états financiers et fiscalité.",
                "duree": 48, "capacite": 18, "statut": "terminee",
                "debut": aujourd_hui - timedelta(days=90), "fin": aujourd_hui - timedelta(days=20),
            },
            {
                "titre": "Anglais professionnel niveau B2",
                "description": "Communication orale et écrite en contexte professionnel.",
                "duree": 36, "capacite": 12, "statut": "en_cours",
                "debut": aujourd_hui - timedelta(days=15), "fin": aujourd_hui + timedelta(days=25),
            },
            {
                "titre": "DevOps & CI/CD",
                "description": "Docker, GitLab CI et déploiement continu.",
                "duree": 40, "capacite": 10, "statut": "annulee",
                "debut": aujourd_hui + timedelta(days=5), "fin": aujourd_hui + timedelta(days=35),
            },
        ]
        formations = []
        for fd in formations_def:
            f = Formation.objects.create(
                titre=fd["titre"], description=fd["description"], duree=fd["duree"],
                capacite=fd["capacite"], statut=fd["statut"],
                date_debut=fd["debut"], date_fin=fd["fin"],
            )
            nb_form = random.randint(1, 2)
            f.formateurs.set(random.sample(formateurs, nb_form))
            formations.append(f)

        # --- Inscriptions + Présences ---
        for f in formations:
            nb = min(f.capacite, random.randint(4, min(14, f.capacite)))
            choisis = random.sample(participants, nb)
            for i, p in enumerate(choisis):
                statut = 'active' if f.statut != 'annulee' else 'annulee'
                if f.statut == 'terminee' and i % 3 == 0:
                    statut = 'annulee'
                ins = Inscription.objects.create(
                    formation=f, participant=p, statut=statut,
                    date_inscription=aujourd_hui - timedelta(days=random.randint(1, 60)),
                )
                # présences pour les formations en cours ou terminées
                if f.statut in ('en_cours', 'terminee') and statut == 'active':
                    nb_seances = random.randint(2, 5)
                    span = max(1, (min(aujourd_hui, f.date_fin) - f.date_debut).days)
                    jours = random.sample(range(span + 1), min(nb_seances, span + 1))
                    for j in jours:
                        seance = f.date_debut + timedelta(days=j)
                        if seance > aujourd_hui:
                            continue
                        Presence.objects.create(
                            inscription=ins, date_seance=seance,
                            present=random.random() > 0.2,
                            observation="" if random.random() > 0.8 else "Retard mineur",
                        )

        self.stdout.write(self.style.SUCCESS(
            f"Seed terminé : {Formateur.objects.count()} formateurs, "
            f"{Participant.objects.count()} participants, "
            f"{Formation.objects.count()} formations, "
            f"{Inscription.objects.count()} inscriptions, "
            f"{Presence.objects.count()} présences."
        ))
