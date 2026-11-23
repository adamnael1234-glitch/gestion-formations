from django.db import models
from django.core.validators import MinValueValidator, RegexValidator

phone_regex = RegexValidator(
    regex=r'^(?:\+212|0)[5-7]\d{8}$',
    message="Le numéro de téléphone doit être un numéro marocain valide "
            "(ex: 0612345678 ou +212612345678).",
)


class Formateur(models.Model):
    nom = models.CharField(max_length=100)
    prenom = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    telephone = models.CharField(max_length=20, blank=True, validators=[phone_regex])
    specialite = models.CharField(max_length=150, blank=True)

    class Meta:
        ordering = ['nom', 'prenom']

    def __str__(self):
        return f"{self.prenom} {self.nom}"


class Formation(models.Model):
    STATUT_CHOICES = [
        ('planifiee', 'Planifiée'),
        ('en_cours', 'En cours'),
        ('terminee', 'Terminée'),
        ('annulee', 'Annulée'),
    ]

    titre = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    duree = models.PositiveIntegerField(validators=[MinValueValidator(1)], help_text="Durée en heures")
    date_debut = models.DateField()
    date_fin = models.DateField()
    capacite = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='planifiee')
    formateurs = models.ManyToManyField(
        Formateur,
        through='AffectationFormateur',
        related_name='formations',
        blank=True,
    )

    class Meta:
        ordering = ['-date_debut']

    def __str__(self):
        return self.titre

    @property
    def inscriptions_actives(self):
        return self.inscriptions.filter(statut='active')

    @property
    def nb_inscrits_actifs(self):
        return self.inscriptions_actives.count()

    @property
    def places_disponibles(self):
        return max(0, self.capacite - self.nb_inscrits_actifs)


class AffectationFormateur(models.Model):
    formation = models.ForeignKey(Formation, on_delete=models.CASCADE)
    formateur = models.ForeignKey(Formateur, on_delete=models.CASCADE)

    class Meta:
        db_table = 'affectations_formateurs'
        unique_together = ('formation', 'formateur')

    def __str__(self):
        return f"{self.formateur} -> {self.formation}"


class Participant(models.Model):
    nom = models.CharField(max_length=100)
    prenom = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    telephone = models.CharField(max_length=20, blank=True, validators=[phone_regex])
    organisme = models.CharField(max_length=150, blank=True)

    class Meta:
        ordering = ['nom', 'prenom']

    def __str__(self):
        return f"{self.prenom} {self.nom}"


class Inscription(models.Model):
    STATUT_CHOICES = [
        ('active', 'Active'),
        ('annulee', 'Annulée'),
    ]

    formation = models.ForeignKey(Formation, on_delete=models.CASCADE, related_name='inscriptions')
    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name='inscriptions')
    date_inscription = models.DateField(auto_now_add=True)
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='active')

    class Meta:
        unique_together = ('formation', 'participant')
        ordering = ['-date_inscription']

    def __str__(self):
        return f"{self.participant} - {self.formation} ({self.statut})"


def peut_etre_supprimee(formation):
    """Source unique de verite pour la suppression d'une formation.

    Retourne (supprimable, raison) :
    - 'planifiee' / 'annulee'  -> supprimable (avec force=true si des donnees existent)
    - 'en_cours' / 'terminee'  -> JAMAIS supprimable physiquement.
    """
    if formation.statut in ('en_cours', 'terminee'):
        return False, (
            "Cette formation est en cours ou terminée : sa suppression physique "
            "est interdite. Annulez-la d'abord ou archivez-la."
        )
    return True, ''


class Presence(models.Model):
    inscription = models.ForeignKey(Inscription, on_delete=models.CASCADE, related_name='presences')
    date_seance = models.DateField()
    present = models.BooleanField(default=True)
    observation = models.TextField(blank=True)

    class Meta:
        unique_together = ('inscription', 'date_seance')
        ordering = ['-date_seance']

    def __str__(self):
        return f"{self.inscription.participant} le {self.date_seance}"
