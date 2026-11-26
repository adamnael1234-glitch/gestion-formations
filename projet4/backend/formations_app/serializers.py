from django.db.models import Count, Q
from django.core.validators import validate_email
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import (
    Formateur, Formation,
    Participant, Inscription, Presence,
    peut_etre_supprimee,
)


# ---------- Formateur ----------

class FormateurSerializer(serializers.ModelSerializer):
    class Meta:
        model = Formateur
        fields = ['id', 'nom', 'prenom', 'email', 'telephone', 'specialite']
        read_only_fields = ['id']

    def validate_email(self, value):
        value = value.lower().strip()
        try:
            validate_email(value)
        except DjangoValidationError:
            raise serializers.ValidationError("Format d'email invalide.")
        return value


# ---------- Formation ----------

class FormationSerializer(serializers.ModelSerializer):
    formateurs = FormateurSerializer(many=True, read_only=True)
    formateurs_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True, required=False, allow_empty=True,
    )
    nb_inscrits_actifs = serializers.IntegerField(read_only=True)
    places_disponibles = serializers.IntegerField(read_only=True)
    supprimable = serializers.SerializerMethodField()
    raison_non_supprimable = serializers.SerializerMethodField()
    nb_inscriptions = serializers.SerializerMethodField()
    nb_presences = serializers.SerializerMethodField()

    class Meta:
        model = Formation
        fields = [
            'id', 'titre', 'description', 'duree', 'date_debut', 'date_fin',
            'capacite', 'statut', 'formateurs', 'formateurs_ids',
            'nb_inscrits_actifs', 'places_disponibles',
            'supprimable', 'raison_non_supprimable', 'nb_inscriptions', 'nb_presences',
        ]
        read_only_fields = [
            'id', 'nb_inscrits_actifs', 'places_disponibles',
            'supprimable', 'raison_non_supprimable', 'nb_inscriptions', 'nb_presences',
        ]

    def _counts(self, obj):
        cached = getattr(obj, '_delete_counts', None)
        if cached is not None:
            return cached
        nb_inscriptions = getattr(obj, 'nb_inscriptions', None)
        nb_presences = getattr(obj, 'nb_presences', None)
        if nb_inscriptions is None:
            nb_inscriptions = obj.inscriptions.count()
        if nb_presences is None:
            nb_presences = Presence.objects.filter(inscription__formation=obj).count()
        obj._delete_counts = (nb_inscriptions, nb_presences)
        return obj._delete_counts

    def get_supprimable(self, obj):
        return peut_etre_supprimee(obj)[0]

    def get_raison_non_supprimable(self, obj):
        return peut_etre_supprimee(obj)[1]

    def get_nb_inscriptions(self, obj):
        return self._counts(obj)[0]

    def get_nb_presences(self, obj):
        return self._counts(obj)[1]

    def validate_capacite(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("La capacité doit être strictement positive.")
        return value

    def validate(self, attrs):
        date_debut = attrs.get('date_debut') or getattr(self.instance, 'date_debut', None)
        date_fin = attrs.get('date_fin') or getattr(self.instance, 'date_fin', None)
        if date_debut and date_fin and date_fin <= date_debut:
            raise serializers.ValidationError({
                'date_fin': "La date de fin doit être strictement supérieure à la date de début."
            })
        return attrs

    def validate_formateurs_ids(self, value):
        if value:
            existants = set(Formateur.objects.filter(id__in=value).values_list('id', flat=True))
            manquants = set(value) - existants
            if manquants:
                raise serializers.ValidationError(
                    f"Formateur(s) inexistant(s) : {sorted(manquants)}."
                )
        return value

    def create(self, validated_data):
        formateurs_ids = validated_data.pop('formateurs_ids', [])
        formation = Formation.objects.create(**validated_data)
        if formateurs_ids:
            formation.formateurs.set(formateurs_ids)
        return formation

    def update(self, instance, validated_data):
        formateurs_ids = validated_data.pop('formateurs_ids', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if formateurs_ids is not None:
            instance.formateurs.set(formateurs_ids)
        return instance


# ---------- Participant ----------

class ParticipantSerializer(serializers.ModelSerializer):
    taux_presence = serializers.SerializerMethodField()
    nb_inscriptions = serializers.SerializerMethodField()

    class Meta:
        model = Participant
        fields = ['id', 'nom', 'prenom', 'email', 'telephone', 'organisme', 'taux_presence', 'nb_inscriptions']
        read_only_fields = ['id', 'taux_presence', 'nb_inscriptions']

    def get_nb_inscriptions(self, obj):
        nb = getattr(obj, 'nb_inscriptions', None)
        if nb is None:
            nb = obj.inscriptions.count()
        return nb

    def get_taux_presence(self, obj):
        presences = Presence.objects.filter(inscription__participant=obj)
        total = presences.count()
        if total == 0:
            return 0.0
        presents = presences.filter(present=True).count()
        return round((presents / total) * 100, 2)

    def validate_email(self, value):
        value = value.lower().strip()
        try:
            validate_email(value)
        except DjangoValidationError:
            raise serializers.ValidationError("Format d'email invalide.")
        qs = Participant.objects.filter(email__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Cet email est déjà utilisé par un autre participant.")
        return value


# ---------- Inscription ----------

class InscriptionParticipantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Participant
        fields = ['id', 'nom', 'prenom', 'email', 'telephone', 'organisme']


class InscriptionFormationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Formation
        fields = ['id', 'titre', 'date_debut', 'date_fin', 'capacite', 'statut']


class InscriptionSerializer(serializers.ModelSerializer):
    participant = InscriptionParticipantSerializer(read_only=True)
    formation = InscriptionFormationSerializer(read_only=True)
    participant_id = serializers.PrimaryKeyRelatedField(
        queryset=Participant.objects.all(), source='participant', write_only=True
    )
    formation_id = serializers.PrimaryKeyRelatedField(
        queryset=Formation.objects.all(), source='formation', write_only=True
    )

    class Meta:
        model = Inscription
        fields = [
            'id', 'participant', 'formation', 'participant_id', 'formation_id',
            'date_inscription', 'statut',
        ]
        read_only_fields = ['id', 'date_inscription']

    def validate(self, attrs):
        participant = attrs.get('participant') or getattr(self.instance, 'participant', None)
        formation = attrs.get('formation') or getattr(self.instance, 'formation', None)

        if self.instance is None:  # création uniquement pour ces règles
            # R4 : unicité participant/formation (même inscription annulée)
            existante = Inscription.objects.filter(formation=formation, participant=participant).first()
            if existante is not None:
                if existante.statut == 'annulee':
                    raise serializers.ValidationError({
                        'detail': ("Une inscription annulée existe déjà pour ce participant "
                                   "à cette formation. Réactivez-la via l'endpoint d'annulation "
                                   "ou créez une nouvelle inscription active.")
                    })
                raise serializers.ValidationError({
                    'detail': "Ce participant est déjà inscrit à cette formation."
                })

            # R6 : formation terminée ou annulée
            if formation.statut in ('terminee', 'annulee'):
                raise serializers.ValidationError({
                    'detail': f"Impossible d'inscrire : la formation est {formation.get_statut_display().lower()}."
                })

            # R5 : capacité (inscriptions actives uniquement - R7)
            actives = formation.inscriptions.filter(statut='active').count()
            if actives >= formation.capacite:
                raise serializers.ValidationError({
                    'detail': "Cette formation est complète (capacité atteinte)."
                })
        elif self.instance is not None:
            # Mise à jour : ne re-valider que si participant ou formation change
            participant_change = attrs.get('participant') is not None and attrs['participant'] != self.instance.participant
            formation_change = attrs.get('formation') is not None and attrs['formation'] != self.instance.formation
            if participant_change or formation_change:
                # R6 : formation cible terminée ou annulée
                if formation.statut in ('terminee', 'annulee'):
                    raise serializers.ValidationError({
                        'detail': f"Impossible de modifier : la formation est {formation.get_statut_display().lower()}."
                    })
                # R5 : capacité sur la nouvelle formation (hors cette inscription)
                if participant_change or formation_change:
                    actives = formation.inscriptions.filter(statut='active').exclude(pk=self.instance.pk).count()
                    if actives >= formation.capacite:
                        raise serializers.ValidationError({
                            'detail': "Cette formation est complète (capacité atteinte)."
                        })
        return attrs


# ---------- Presence ----------

class PresenceSessionSerializer(serializers.Serializer):
    formation_id = serializers.PrimaryKeyRelatedField(
        source='formation', queryset=Formation.objects.only('id', 'date_debut', 'date_fin')
    )
    date_seance = serializers.DateField()

    def validate(self, attrs):
        formation = attrs['formation']
        date_seance = attrs['date_seance']
        if not formation.date_debut <= date_seance <= formation.date_fin:
            raise serializers.ValidationError({
                'date_seance': (
                    "La date de séance doit être comprise entre le début et la fin de la formation."
                )
            })
        return attrs

class PresenceInscriptionSerializer(serializers.ModelSerializer):
    participant = InscriptionParticipantSerializer(read_only=True)
    formation = serializers.SerializerMethodField()

    class Meta:
        model = Inscription
        fields = ['id', 'participant', 'formation', 'statut', 'date_inscription']

    def get_formation(self, obj):
        return {
            'id': obj.formation.id,
            'titre': obj.formation.titre,
            'date_debut': obj.formation.date_debut,
            'date_fin': obj.formation.date_fin,
        }


class PresenceSerializer(serializers.ModelSerializer):
    inscription = PresenceInscriptionSerializer(read_only=True)
    inscription_id = serializers.PrimaryKeyRelatedField(
        queryset=Inscription.objects.select_related('formation', 'participant'),
        source='inscription', write_only=True
    )
    observation = serializers.CharField(max_length=1000, allow_blank=True, required=False)
    taux_presence = serializers.SerializerMethodField()

    class Meta:
        model = Presence
        fields = ['id', 'inscription', 'inscription_id', 'date_seance', 'present', 'observation', 'taux_presence']
        read_only_fields = ['id']

    def get_taux_presence(self, obj):
        total = getattr(obj, 'taux_presence_total', None)
        presents = getattr(obj, 'taux_presence_presents', None)
        if self.context.get('refresh_presence_rate') or total is None or presents is None:
            presences = Presence.objects.filter(
                inscription__participant_id=obj.inscription.participant_id,
            )
            formation_id = self.context.get('formation_id')
            if formation_id:
                presences = presences.filter(inscription__formation_id=formation_id)
            stats = presences.aggregate(
                total=Count('id'),
                presents=Count('id', filter=Q(present=True)),
            )
            total = stats['total']
            presents = stats['presents']
        if total == 0:
            return 0.0
        return round((presents / total) * 100, 2)

    def validate(self, attrs):
        inscription = attrs.get('inscription') or getattr(self.instance, 'inscription', None)
        date_seance = attrs.get('date_seance') or getattr(self.instance, 'date_seance', None)

        if inscription:
            # R8 : inscription active
            if inscription.statut != 'active':
                raise serializers.ValidationError({
                    'detail': "Impossible d'enregistrer une présence : l'inscription est annulée."
                })
            formation = inscription.formation
            if date_seance and not (formation.date_debut <= date_seance <= formation.date_fin):
                raise serializers.ValidationError({
                    'date_seance': ("La date de séance doit être comprise entre le début "
                                    "et la fin de la formation "
                                    f"({formation.date_debut} au {formation.date_fin}).")
                })
        return attrs
