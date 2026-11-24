from datetime import date
from django.db import transaction  # <-- ZDna hadi
from django.db.models import Count, Q
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Formateur, Formation, Participant, Inscription, Presence,
    peut_etre_supprimee,
)
from .serializers import (
    FormateurSerializer, FormationSerializer, ParticipantSerializer,
    InscriptionSerializer, PresenceSerializer,
)
from .utils import ids_correspondants, participant_repond_a_la_recherche


def erreur(message, http_status=status.HTTP_400_BAD_REQUEST):
    return Response({'detail': message}, status=http_status)


# ---------- Formateurs ----------

class FormateurViewSet(viewsets.ModelViewSet):
    queryset = Formateur.objects.all()
    serializer_class = FormateurSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['nom', 'prenom', 'specialite']
    ordering_fields = ['nom', 'prenom', 'email']
    ordering = ['nom', 'prenom']

    @action(detail=True, methods=['get'], url_path='formations')
    def formations(self, request, pk=None):
        formateur = self.get_object()
        formations = formateur.formations.all()
        serializer = FormationSerializer(formations, many=True, context={'request': request})
        return Response(serializer.data)


# ---------- Formations ----------

class FormationViewSet(viewsets.ModelViewSet):
    queryset = Formation.objects.annotate(
        nb_inscriptions=Count('inscriptions', distinct=True),
        nb_presences=Count('inscriptions__presences', distinct=True),
    ).prefetch_related('formateurs').all()
    serializer_class = FormationSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = {
        'statut': ['exact', 'in'],  # <-- ZDna 'in' bach nfiltriw bzzaf dyal statuts f d9a
        'date_debut': ['gte', 'lte'],
        'date_fin': ['gte', 'lte'],
    }
    search_fields = ['titre']
    ordering_fields = ['titre', 'date_debut', 'date_fin', 'duree', 'capacite', 'statut']
    ordering = ['-date_debut']

    def destroy(self, request, *args, **kwargs):
        formation = self.get_object()

        # Regle centrale : jamais de suppression physique si en_cours / terminee
        ok, raison = peut_etre_supprimee(formation)
        if not ok:
            return Response(
                {'detail': raison, 'code': 'formation_non_supprimable'},
                status=status.HTTP_409_CONFLICT,
            )

        nb_inscriptions = formation.inscriptions.count()
        nb_presences = Presence.objects.filter(inscription__formation=formation).count()

        # Des donnees existent -> suppression seulement avec confirmation explicite
        force = request.query_params.get('force', '').lower() in ('1', 'true', 'yes')
        if (nb_inscriptions or nb_presences) and not force:
            return Response(
                {
                    'detail': (
                        f"Cette formation contient {nb_inscriptions} inscription(s) "
                        f"et {nb_presences} présence(s). Confirmez la suppression "
                        "définitive pour continuer."
                    ),
                    'code': 'confirmation_force_requise',
                    'nb_inscriptions': nb_inscriptions,
                    'nb_presences': nb_presences,
                },
                status=status.HTTP_409_CONFLICT,
            )

        if nb_inscriptions or nb_presences:
            # CASCADE : affectations + inscriptions + presences, en une transaction
            with transaction.atomic():
                formation.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['get'], url_path='participants')
    def participants(self, request, pk=None):
        formation = self.get_object()
        inscriptions = (
            formation.inscriptions
            .filter(statut='active')
            .select_related('participant')
            .order_by('participant__nom', 'participant__prenom')
        )
        data = [{
            'inscription_id': ins.id,
            'date_inscription': ins.date_inscription,
            'participant': {
                'id': ins.participant.id,
                'nom': ins.participant.nom,
                'prenom': ins.participant.prenom,
                'email': ins.participant.email,
                'telephone': ins.participant.telephone,
                'organisme': ins.participant.organisme,
            },
        } for ins in inscriptions]
        return Response(data)

    @action(detail=True, methods=['get'], url_path='places')
    def places(self, request, pk=None):
        formation = self.get_object()
        occupees = formation.inscriptions.filter(statut='active').count()
        return Response({
            'capacite': formation.capacite,
            'occupees': occupees,
            'disponibles': max(0, formation.capacite - occupees),
        })


# ---------- Participants ----------

class ParticipantViewSet(viewsets.ModelViewSet):
    queryset = Participant.objects.all()
    serializer_class = ParticipantSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    # Recherche geree dans get_queryset() : normalisee (casse/accents),
    # multi-mots AND, nom complet dans les deux ordres, tous champs.
    search_fields = []
    ordering_fields = ['nom', 'prenom', 'email']
    ordering = ['nom', 'prenom']

    def get_queryset(self):
        qs = super().get_queryset()
        query = self.request.query_params.get('search', '')
        ids = ids_correspondants(qs, query, participant_repond_a_la_recherche)
        if ids is not None:
            qs = qs.filter(id__in=ids)
        return qs

    @action(detail=True, methods=['get'], url_path='taux-presence')
    def taux_presence(self, request, pk=None):
        participant = self.get_object()
        presences = Presence.objects.filter(inscription__participant=participant)
        total = presences.count()
        presents = presences.filter(present=True).count()
        taux_global = round((presents / total) * 100, 2) if total else 0.0

        par_formation = {}
        for ins in participant.inscriptions.select_related('formation').all():
            ps = ins.presences.all()
            t = ps.count()
            p = ps.filter(present=True).count()
            par_formation[ins.formation.titre] = {
                'formation_id': ins.formation.id,
                'formation_titre': ins.formation.titre,
                'statut_inscription': ins.statut,
                'total_seances': t,
                'presences': p,
                'taux': round((p / t) * 100, 2) if t else 0.0,
            }

        return Response({
            'participant': f"{participant.prenom} {participant.nom}",
            'taux_global': taux_global,
            'total_enregistrements': total,
            'total_presences': presents,
            'par_formation': par_formation,
        })


# ---------- Inscriptions ----------

class InscriptionViewSet(viewsets.ModelViewSet):
    queryset = Inscription.objects.select_related('participant', 'formation').all()
    serializer_class = InscriptionSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['formation', 'participant', 'statut']
    search_fields = ['participant__nom', 'participant__prenom', 'participant__email', 'formation__titre']
    ordering_fields = ['date_inscription', 'statut']
    ordering = ['-date_inscription']

    def _resoudre_participant(self, request):
        """Retourne (participant_ou_None, serializer_participant_ou_None, erreur).

        Pour un nouveau participant, on valide les données mais on NE SAUVE PAS
        encore : la création est différée jusqu'après toutes les règles métier,
        pour éviter les participants orphelins en cas d'erreur (transaction).
        """
        participant_data = request.data.get('participant')
        if isinstance(participant_data, dict):
            # Création à la volée : l'email doit être strictement unique (R1)
            email = str(participant_data.get('email') or '').strip().lower()
            if email and Participant.objects.filter(email__iexact=email).exists():
                return None, None, erreur("Cet email est déjà utilisé par un autre participant.")
            serializer = ParticipantSerializer(data=participant_data)
            if not serializer.is_valid():
                return None, None, Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            return None, serializer, None

        try:
            return Participant.objects.get(pk=request.data.get('participant_id')), None, None
        except (Participant.DoesNotExist, TypeError, ValueError):
            return None, None, erreur("participant_id et formation_id valides sont requis.")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        formation_id = request.data.get('formation_id')
        try:
            formation = Formation.objects.select_for_update().get(pk=formation_id)
        except (Formation.DoesNotExist, TypeError, ValueError):
            return erreur("participant_id et formation_id valides sont requis.")

        participant, participant_serializer, err = self._resoudre_participant(request)
        if err is not None:
            return err

        # R4 : doublon / réactivation (uniquement pour un participant existant)
        if participant is not None:
            existante = Inscription.objects.filter(formation=formation, participant=participant).first()
            if existante is not None:
                if existante.statut == 'active':
                    return erreur("Ce participant est déjà inscrit à cette formation.")
                # R4 : réactiver l'inscription annulée au lieu d'en créer une nouvelle
                if formation.statut in ('terminee', 'annulee'):
                    return erreur(
                        f"Impossible de réactiver l'inscription : la formation est "
                        f"{formation.get_statut_display().lower()}."
                    )
                actives = formation.inscriptions.filter(statut='active').count()
                if actives >= formation.capacite:
                    return erreur("Cette formation est complète (capacité atteinte).")
                existante.statut = 'active'
                existante.save(update_fields=['statut'])
                serializer = self.get_serializer(existante)
                return Response(serializer.data, status=status.HTTP_200_OK)

        # R6 + R5 : vérifiées AVANT de créer le participant (pas d'orphelin)
        if formation.statut in ('terminee', 'annulee'):
            return erreur(
                f"Impossible d'inscrire : la formation est {formation.get_statut_display().lower()}."
            )
        actives = formation.inscriptions.filter(statut='active').count()
        if actives >= formation.capacite:
            return erreur("Cette formation est complète (capacité atteinte).")

        # Tout est validé : on peut créer le participant à la volée si besoin
        if participant is None:
            participant = participant_serializer.save()

        serializer = self.get_serializer(data={
            'participant_id': participant.id,
            'formation_id': formation.id,
        })
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='annuler')
    def annuler(self, request, pk=None):
        inscription = self.get_object()
        if inscription.statut == 'annulee':
            return erreur("Cette inscription est déjà annulée.")
        inscription.statut = 'annulee'
        inscription.save(update_fields=['statut'])
        serializer = self.get_serializer(inscription)
        return Response(serializer.data)


# ---------- Presences ----------

class PresenceViewSet(viewsets.ModelViewSet):
    serializer_class = PresenceSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['inscription__participant__nom', 'inscription__participant__prenom',
                     'inscription__participant__email', 'observation']
    ordering_fields = ['date_seance']
    ordering = ['-date_seance']

    def get_queryset(self):
        qs = Presence.objects.select_related(
            'inscription__participant', 'inscription__formation'
        ).annotate(
            taux_presence_total=Count(
                'inscription__participant__inscriptions__presences', distinct=True
            ),
            taux_presence_presents=Count(
                'inscription__participant__inscriptions__presences',
                filter=Q(inscription__participant__inscriptions__presences__present=True),
                distinct=True,
            ),
        )

        # Gestion des filtres
        present = self.request.query_params.get('present', None)
        if present is not None:
            v = str(present).strip().lower()
            if v in ('true', '1', 'yes'):
                qs = qs.filter(present=True)
            elif v in ('false', '0', 'no'):
                qs = qs.filter(present=False)

        # Gestion du search (ne pas confondre avec inscription__formation)
        search = self.request.query_params.get('search', None)
        if search:
            qs = qs.filter(
                Q(inscription__participant__nom__icontains=search) |
                Q(inscription__participant__prenom__icontains=search) |
                Q(inscription__participant__email__icontains=search) |
                Q(inscription__formation__titre__icontains=search)
            )

        # Gestion de la formation (filtre direct sur la formation de l'inscription)
        formation_filter = self.request.query_params.get('inscription__formation', None)
        if formation_filter is not None:
            qs = qs.filter(inscription__formation_id=formation_filter)

        return qs


# ---------- Statistiques ----------

class StatistiquesView(APIView):
    def get(self, request):
        formations = Formation.objects.all()
        inscriptions = Inscription.objects.all()

        formations_par_statut = {
            choice[0]: formations.filter(statut=choice[0]).count()
            for choice in Formation.STATUT_CHOICES
        }

        total_inscr_actives = inscriptions.filter(statut='active').count()

        taux_list = []
        for f in formations:
            occ = f.inscriptions.filter(statut='active').count()
            if f.capacite > 0:
                taux_list.append((occ / f.capacite) * 100)
        taux_remplissage_moyen = round(sum(taux_list) / len(taux_list), 2) if taux_list else 0.0

        total_presences = Presence.objects.count()
        presents = Presence.objects.filter(present=True).count()
        taux_presence_global = round((presents / total_presences) * 100, 2) if total_presences else 0.0

        top = []
        for f in formations.annotate(nb=Count('inscriptions', filter=Q(inscriptions__statut='active'))):
            top.append({'titre': f.titre, 'inscrits': f.nb, 'capacite': f.capacite})
        top.sort(key=lambda x: x['inscrits'], reverse=True)
        top = top[:5]

        aujourdhui = timezone.localdate().replace(day=1)
        inscriptions_par_mois = {}
        for i in range(12):
            mois = aujourdhui.month - i
            annee = aujourdhui.year
            while mois <= 0:
                mois += 12
                annee -= 1
            debut = date(annee, mois, 1)
            if mois == 12:
                fin = date(annee + 1, 1, 1)
            else:
                fin = date(annee, mois + 1, 1)
            cle = debut.strftime('%Y-%m')
            inscriptions_par_mois[cle] = inscriptions.filter(
                date_inscription__gte=debut, date_inscription__lt=fin
            ).count()

        # Répartition des participants par formation (équilibre / balance)
        repartition = []
        for f in formations.annotate(nb=Count('inscriptions', filter=Q(inscriptions__statut='active'))):
            repartition.append({
                'id': f.id,
                'titre': f.titre,
                'statut': f.statut,
                'capacite': f.capacite,
                'nb_participants': f.nb,
                'places_disponibles': max(0, f.capacite - f.nb),
                'taux_remplissage': round((f.nb / f.capacite) * 100, 2) if f.capacite else 0.0,
            })
        repartition.sort(key=lambda x: x['nb_participants'], reverse=True)

        return Response({
            'repartition_participants_par_formation': repartition,
            'total_formations': formations.count(),
            'participants_non_affectes': Participant.objects.annotate(
                nb_inscriptions_actives=Count(
                    'inscriptions', filter=Q(inscriptions__statut='active')
                )
            ).filter(nb_inscriptions_actives=0).count(),
            'formations_par_statut': formations_par_statut,
            'total_formateurs': Formateur.objects.count(),
            'total_participants': Participant.objects.count(),
            'total_inscriptions_actives': total_inscr_actives,
            'taux_remplissage_moyen': taux_remplissage_moyen,
            'taux_presence_global': taux_presence_global,
            'top_formations': top,
            'inscriptions_par_mois': dict(sorted(inscriptions_par_mois.items())),
        })
