from datetime import date
from io import BytesIO

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction  # <-- ZDna hadi
from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from django.utils.text import slugify
from django_filters.rest_framework import DjangoFilterBackend
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Side, Border
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.properties import PageSetupProperties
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
    InscriptionSerializer, PresenceSerializer, PresenceSessionSerializer,
)
from .utils import ids_correspondants, participant_repond_a_la_recherche
from .mail_utils import envoyer_email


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
    queryset = Participant.objects.annotate(nb_inscriptions=Count('inscriptions', distinct=True)).all()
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

    def destroy(self, request, *args, **kwargs):
        participant = self.get_object()
        stats = participant.inscriptions.aggregate(
            total=Count('id'),
            actives=Count('id', filter=Q(statut='active')),
        )
        if stats['total'] > 0:
            return Response(
                {
                    'detail': (
                        f"Ce participant possède {stats['total']} inscription(s) "
                        f"({stats['actives']} active(s)). La suppression est "
                        "interdite pour préserver l'historique. Annulez ses "
                        "inscriptions ou conservez le dossier."
                    ),
                    'code': 'participant_a_des_inscriptions',
                    'nb_inscriptions': stats['total'],
                    'nb_inscriptions_actives': stats['actives'],
                },
                status=status.HTTP_409_CONFLICT,
            )
        return super().destroy(request, *args, **kwargs)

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
                envoyer_email(
                    existante.participant.email,
                    f"Inscription réactivée — {formation.titre}",
                    f"Bonjour {existante.participant.prenom},\n\n"
                    f"Votre inscription à la formation « {formation.titre} » "
                    f"({formation.date_debut} → {formation.date_fin}) a été réactivée.",
                )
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
        inscription = serializer.save()
        envoyer_email(
            inscription.participant.email,
            f"Confirmation d'inscription — {formation.titre}",
            f"Bonjour {inscription.participant.prenom},\n\n"
            f"Votre inscription à la formation « {formation.titre} » "
            f"({formation.date_debut} → {formation.date_fin}) est confirmée.",
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='annuler')
    def annuler(self, request, pk=None):
        inscription = self.get_object()
        if inscription.statut == 'annulee':
            return erreur("Cette inscription est déjà annulée.")
        inscription.statut = 'annulee'
        inscription.save(update_fields=['statut'])
        envoyer_email(
            inscription.participant.email,
            f"Inscription annulée — {inscription.formation.titre}",
            f"Bonjour {inscription.participant.prenom},\n\n"
            f"Votre inscription à la formation « {inscription.formation.titre} » a été annulée.",
        )
        serializer = self.get_serializer(inscription)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='reactiver')
    def reactiver(self, request, pk=None):
        inscription = self.get_object()
        if inscription.statut == 'active':
            return erreur("Cette inscription est déjà active.")
        formation = inscription.formation
        if formation.statut in ('terminee', 'annulee'):
            return erreur(
                f"Impossible de réactiver : la formation est {formation.get_statut_display().lower()}."
            )
        # Doublon actif déjà présent → on refuse
        doublon = inscription.formation.inscriptions.filter(
            participant=inscription.participant, statut='active'
        ).exclude(pk=inscription.pk).exists()
        if doublon:
            return erreur("Ce participant possède déjà une inscription active à cette formation.")
        actives = formation.inscriptions.filter(statut='active').count()
        if actives >= formation.capacite:
            return erreur("Formation complète : impossible de réactiver l'inscription.")
        inscription.statut = 'active'
        inscription.save(update_fields=['statut'])
        envoyer_email(
            inscription.participant.email,
            f"Inscription réactivée — {formation.titre}",
            f"Bonjour {inscription.participant.prenom},\n\n"
            f"Votre inscription à la formation « {formation.titre} » a été réactivée.",
        )
        return Response(self.get_serializer(inscription).data)


# ---------- Presences ----------

class PresenceViewSet(viewsets.ModelViewSet):
    serializer_class = PresenceSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['inscription__participant__nom', 'inscription__participant__prenom',
                     'inscription__participant__email', 'observation']
    ordering_fields = ['date_seance']
    ordering = ['-date_seance']

    def get_serializer_context(self):
        context = super().get_serializer_context()
        formation_id = self.request.query_params.get('inscription__formation')
        if formation_id and str(formation_id).isdigit():
            context['formation_id'] = int(formation_id)
            context['refresh_presence_rate'] = self.request.method in ('PUT', 'PATCH')
        return context

    def _session_queryset(self, formation, date_seance):
        return Presence.objects.filter(
            inscription__formation=formation,
            inscription__statut='active',
            date_seance=date_seance,
        ).select_related(
            'inscription__participant', 'inscription__formation'
        ).annotate(
            taux_presence_total=Count(
                'inscription__participant__inscriptions__presences',
                filter=Q(inscription__participant__inscriptions__formation=formation),
                distinct=True,
            ),
            taux_presence_presents=Count(
                'inscription__participant__inscriptions__presences',
                filter=Q(
                    inscription__participant__inscriptions__formation=formation,
                    inscription__participant__inscriptions__presences__present=True,
                ),
                distinct=True,
            ),
        ).order_by('inscription__participant__nom', 'inscription__participant__prenom')

    def _initialiser_seance(self, formation, date_seance):
        inscriptions = Inscription.objects.filter(
            formation=formation,
            statut='active',
        ).values_list('id', flat=True)
        Presence.objects.bulk_create(
            [
                Presence(inscription_id=inscription_id, date_seance=date_seance, present=True)
                for inscription_id in inscriptions
            ],
            ignore_conflicts=True,
        )
        return self._session_queryset(formation, date_seance)

    @staticmethod
    def _session_data(formation, date_seance, presences):
        total = len(presences)
        presents = sum(1 for presence in presences if presence.present)
        return {
            'formation': {'id': formation.id, 'titre': formation.titre},
            'date_seance': date_seance,
            'total': total,
            'presents': presents,
            'absents': total - presents,
            'taux_presence_global': round((presents / total) * 100, 2) if total else 0.0,
            'results': PresenceSerializer(presences, many=True).data,
        }

    @action(detail=False, methods=['post'], url_path='initialiser')
    def initialiser(self, request):
        input_serializer = PresenceSessionSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)
        formation = input_serializer.validated_data['formation']
        date_seance = input_serializer.validated_data['date_seance']

        with transaction.atomic():
            formation = Formation.objects.select_for_update().get(pk=formation.pk)
            presences = list(self._initialiser_seance(formation, date_seance))

        return Response(self._session_data(formation, date_seance, presences))

    @action(detail=False, methods=['get'], url_path='rapport-excel')
    def rapport_excel(self, request):
        input_serializer = PresenceSessionSerializer(data=request.query_params)
        input_serializer.is_valid(raise_exception=True)
        formation = input_serializer.validated_data['formation']
        date_seance = input_serializer.validated_data['date_seance']

        presences = list(self._session_queryset(formation, date_seance))

        classeur = Workbook()
        feuille = classeur.active
        feuille.title = 'Présences'
        feuille.sheet_view.showGridLines = False
        feuille.merge_cells('A1:D1')
        feuille['A1'] = 'Rapport de présence'
        feuille['A1'].font = Font(name='Calibri', size=18, bold=True, color='FFFFFF')
        feuille['A1'].fill = PatternFill('solid', fgColor='173B4F')
        feuille['A1'].alignment = Alignment(vertical='center')
        feuille.row_dimensions[1].height = 34

        feuille['A2'] = 'Formation'
        feuille['B2'] = self._excel_text(formation.titre)
        feuille['A3'] = 'Date de séance'
        feuille['B3'] = date_seance
        feuille['B3'].number_format = 'dd/mm/yyyy'
        for cell in (feuille['A2'], feuille['A3']):
            cell.font = Font(bold=True, color='173B4F')

        ligne_entete = 5
        entetes = ['Participant', 'Statut', 'Observation', 'Taux de présence']
        for colonne, libelle in enumerate(entetes, start=1):
            cellule = feuille.cell(row=ligne_entete, column=colonne, value=libelle)
            cellule.font = Font(bold=True, color='FFFFFF')
            cellule.fill = PatternFill('solid', fgColor='367D83')
            cellule.alignment = Alignment(vertical='center')
        feuille.row_dimensions[ligne_entete].height = 24

        presents = 0
        for index, presence in enumerate(presences, start=ligne_entete + 1):
            participant = presence.inscription.participant
            est_present = bool(presence.present)
            presents += int(est_present)
            total_participant = presence.taux_presence_total or 0
            taux_participant = (
                (presence.taux_presence_presents or 0) / total_participant
                if total_participant else 0
            )
            valeurs = [
                self._excel_text(f'{participant.prenom} {participant.nom}'),
                'Présent' if est_present else 'Absent',
                self._excel_text(presence.observation),
                taux_participant,
            ]
            for colonne, valeur in enumerate(valeurs, start=1):
                cellule = feuille.cell(row=index, column=colonne, value=valeur)
                cellule.alignment = Alignment(vertical='top', wrap_text=colonne in (1, 3))
                if index % 2 == 0:
                    cellule.fill = PatternFill('solid', fgColor='F4F7F6')
            feuille.cell(row=index, column=4).number_format = '0.0%'

        derniere_ligne = max(ligne_entete, ligne_entete + len(presences))
        feuille.auto_filter.ref = f'A{ligne_entete}:D{derniere_ligne}'
        feuille.freeze_panes = 'A6'
        feuille.column_dimensions['A'].width = 32
        feuille.column_dimensions['B'].width = 16
        feuille.column_dimensions['C'].width = 48
        feuille.column_dimensions['D'].width = 20

        ligne_recap = derniere_ligne + 2
        feuille.merge_cells(start_row=ligne_recap, start_column=1, end_row=ligne_recap, end_column=4)
        cellule_titre = feuille.cell(row=ligne_recap, column=1, value='Récapitulatif de la séance')
        cellule_titre.font = Font(bold=True, color='173B4F', size=12)
        feuille.cell(row=ligne_recap + 1, column=1, value='Total participants').font = Font(bold=True)
        feuille.cell(row=ligne_recap + 1, column=2, value='Présents').font = Font(bold=True)
        feuille.cell(row=ligne_recap + 1, column=3, value='Absents').font = Font(bold=True)
        feuille.cell(row=ligne_recap + 1, column=4, value='Taux global').font = Font(bold=True)
        total = len(presences)
        taux_global = presents / total if total else 0
        feuille.cell(row=ligne_recap + 2, column=1, value=total)
        feuille.cell(row=ligne_recap + 2, column=2, value=presents)
        feuille.cell(row=ligne_recap + 2, column=3, value=total - presents)
        feuille.cell(row=ligne_recap + 2, column=4, value=taux_global).number_format = '0.0%'
        for ligne in feuille.iter_rows(min_row=ligne_recap, max_row=ligne_recap + 2, min_col=1, max_col=4):
            for cellule in ligne:
                cellule.border = Border(bottom=Side(style='thin', color='E2E8E6'))

        feuille.sheet_properties.pageSetUpPr = PageSetupProperties(
            fitToPage=True,
            autoPageBreaks=False,
        )
        feuille.page_setup.orientation = 'landscape'
        feuille.page_setup.fitToWidth = 1
        feuille.page_setup.fitToHeight = 0
        classeur.properties.title = f'Présences - {formation.titre} - {date_seance}'

        sortie = BytesIO()
        classeur.save(sortie)
        nom_formation = slugify(formation.titre) or 'formation'
        response = HttpResponse(
            sortie.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        response['Content-Disposition'] = (
            f'attachment; filename="rapport-presences-{nom_formation}-{date_seance}.xlsx"'
        )
        response['Cache-Control'] = 'no-store'
        return response

    @staticmethod
    def _excel_text(value):
        texte_excel = str(value or '')
        if texte_excel.startswith(('=', '+', '-', '@', '\t', '\r')):
            return "'" + texte_excel
        return texte_excel

    def get_queryset(self):
        formation_filter = self.request.query_params.get('inscription__formation')
        filtre_taux = Q()
        if formation_filter and str(formation_filter).isdigit():
            filtre_taux = Q(
                inscription__participant__inscriptions__formation_id=int(formation_filter)
            )

        qs = Presence.objects.select_related(
            'inscription__participant', 'inscription__formation'
        ).annotate(
            taux_presence_total=Count(
                'inscription__participant__inscriptions__presences',
                filter=filtre_taux,
                distinct=True,
            ),
            taux_presence_presents=Count(
                'inscription__participant__inscriptions__presences',
                filter=filtre_taux & Q(
                    inscription__participant__inscriptions__presences__present=True
                ),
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


# ---------- Export / Import CSV ----------

import csv
import io

from django.http import HttpResponse


def _reponse_csv(nom_fichier, entetes, lignes):
    """CSV UTF-8 avec BOM (Excel) et separateur point-virgule."""
    output = io.StringIO()
    writer = csv.writer(output, delimiter=';')
    writer.writerow(entetes)
    writer.writerows(lignes)
    response = HttpResponse('\ufeff' + output.getvalue(), content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="{nom_fichier}"'
    return response


def _valeur_excel(value):
    if isinstance(value, str) and value.startswith(('=', '+', '-', '@', '\t', '\r')):
        return "'" + value
    return value


def _reponse_excel(nom_fichier, entetes, lignes):
    """Construit un XLSX lisible avec colonnes, filtres et styles coherents."""
    classeur = Workbook()
    feuille = classeur.active
    feuille.title = 'Donnees'
    feuille.sheet_view.showGridLines = False
    feuille.freeze_panes = 'A2'
    feuille.sheet_view.zoomScale = 90

    bordure_sable = Side(style='thin', color='D1C7B7')
    bordure_or = Side(style='medium', color='C9A227')
    for index, entete in enumerate(entetes, start=1):
        cellule = feuille.cell(row=1, column=index, value=_valeur_excel(entete))
        cellule.fill = PatternFill('solid', fgColor='E8C766')
        cellule.font = Font(name='Calibri', size=11, bold=True, color='3B2A1A')
        cellule.alignment = Alignment(horizontal='left', vertical='center', wrap_text=True)
        cellule.border = Border(
            left=bordure_sable, right=bordure_sable, top=bordure_sable, bottom=bordure_or
        )
    feuille.row_dimensions[1].height = 30

    for numero_ligne, valeurs in enumerate(lignes, start=2):
        couleur = 'FFFFFF' if numero_ligne % 2 == 0 else 'FBF9F4'
        for numero_colonne, valeur in enumerate(valeurs, start=1):
            cellule = feuille.cell(
                row=numero_ligne,
                column=numero_colonne,
                value=_valeur_excel(valeur),
            )
            cellule.fill = PatternFill('solid', fgColor=couleur)
            cellule.font = Font(name='Calibri', size=11, color='30291F')
            cellule.alignment = Alignment(vertical='top', wrap_text=True)
            cellule.border = Border(
                left=bordure_sable,
                right=bordure_sable,
                top=bordure_sable,
                bottom=bordure_sable,
            )
            if hasattr(valeur, 'year') and hasattr(valeur, 'month') and hasattr(valeur, 'day'):
                cellule.number_format = 'dd/mm/yyyy'

    derniere_colonne = get_column_letter(len(entetes))
    feuille.auto_filter.ref = f'A1:{derniere_colonne}{max(1, feuille.max_row)}'
    feuille.print_title_rows = '1:1'
    feuille.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True, autoPageBreaks=False)
    feuille.page_setup.orientation = 'landscape'
    feuille.page_setup.fitToWidth = 1
    feuille.page_setup.fitToHeight = 0

    for numero_colonne, entete in enumerate(entetes, start=1):
        valeurs_colonne = [str(entete or '')]
        valeurs_colonne.extend(
            str(ligne[numero_colonne - 1] or '')
            for ligne in lignes
            if len(ligne) >= numero_colonne
        )
        largeur = min(max(max(map(len, valeurs_colonne), default=0) + 2, 14), 48)
        feuille.column_dimensions[get_column_letter(numero_colonne)].width = largeur

    sortie = BytesIO()
    classeur.save(sortie)
    nom_xlsx = nom_fichier.rsplit('.', 1)[0] + '.xlsx'
    response = HttpResponse(
        sortie.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = f'attachment; filename="{nom_xlsx}"'
    response['Cache-Control'] = 'no-store'
    return response


class ExportCSVView(APIView):
    """GET /api/export/<entite>/ -> telecharge un CSV des donnees."""

    DEFS = {
        'participants': {
            'model': Participant.objects.order_by('nom', 'prenom'),
            'entetes': ['ID', 'Nom', 'Prénom', 'Email', 'Téléphone', 'Organisme', "Nombre d'inscriptions"],
            'lignes': lambda qs: [
                [p.id, p.nom, p.prenom, p.email, p.telephone, p.organisme,
                 getattr(p, 'nb_inscriptions', p.inscriptions.count())]
                for p in qs
            ],
            'nom': 'participants.csv',
        },
        'formations': {
            'model': Formation.objects.prefetch_related('formateurs').annotate(
                nb_inscr=Count('inscriptions', filter=Q(inscriptions__statut='active'))),
            'entetes': ['ID', 'Titre', 'Description', 'Durée (h)', 'Date de début', 'Date de fin',
                        'Capacite', 'Statut', 'Inscrits actifs', 'Formateurs'],
            'lignes': lambda qs: [
                [f.id, f.titre, f.description, f.duree, f.date_debut, f.date_fin,
                 f.capacite, f.get_statut_display(), f.nb_inscr,
                 ' | '.join(str(fo) for fo in f.formateurs.all())]
                for f in qs
            ],
            'nom': 'formations.csv',
        },
        'formateurs': {
            'model': Formateur.objects.order_by('nom', 'prenom'),
            'entetes': ['ID', 'Nom', 'Prénom', 'Email', 'Téléphone', 'Spécialité'],
            'lignes': lambda qs: [
                [fo.id, fo.nom, fo.prenom, fo.email, fo.telephone, fo.specialite]
                for fo in qs
            ],
            'nom': 'formateurs.csv',
        },
        'inscriptions': {
            'model': Inscription.objects.select_related('participant', 'formation').order_by('-date_inscription'),
            'entetes': ['ID', 'Participant', 'Email participant', 'Formation', "Date d'inscription", 'Statut'],
            'lignes': lambda qs: [
                [i.id, f"{i.participant.prenom} {i.participant.nom}", i.participant.email,
                 i.formation.titre, i.date_inscription, i.get_statut_display()]
                for i in qs
            ],
            'nom': 'inscriptions.csv',
        },
        'presences': {
            'model': Presence.objects.select_related('inscription__participant', 'inscription__formation').order_by('-date_seance'),
            'entetes': ['ID', 'Participant', 'Formation', 'Date de séance', 'Présence', 'Observation'],
            'lignes': lambda qs: [
                [pr.id, f"{pr.inscription.participant.prenom} {pr.inscription.participant.nom}",
                 pr.inscription.formation.titre, pr.date_seance,
                 'Oui' if pr.present else 'Non', pr.observation]
                for pr in qs
            ],
            'nom': 'presences.csv',
        },
    }

    def get(self, request, entite):
        d = self.DEFS.get(entite)
        if d is None:
            return Response({'detail': f'Entite inconnue : {entite}.'}, status=404)
        qs = d['model'].all() if hasattr(d['model'], 'all') else d['model']
        lignes = d['lignes'](qs)
        if request.query_params.get('export_format', '').lower() == 'xlsx':
            return _reponse_excel(d['nom'], d['entetes'], lignes)
        return _reponse_csv(d['nom'], d['entetes'], lignes)


class ImportParticipantsView(APIView):
    """POST /api/import/participants/ (multipart, champ 'fichier').
    Colonnes attendues : nom;prenom;email;telephone;organisme
    Les doublons (email existant) sont ignores et rapportes."""

    COLONNES_REQUISES = ['nom', 'prenom', 'email']

    def post(self, request):
        fichier = request.FILES.get('fichier')
        if not fichier:
            return Response({'detail': 'Aucun fichier fourni (champ "fichier").'}, status=400)
        if not fichier.name.lower().endswith('.csv'):
            return Response({'detail': 'Le fichier doit etre un CSV.'}, status=400)

        try:
            brut = fichier.read().decode('utf-8-sig')
        except UnicodeDecodeError:
            return Response({'detail': 'Encodage invalide : utilisez UTF-8.'}, status=400)

        lecteur = csv.DictReader(io.StringIO(brut), delimiter=';')
        if lecteur.fieldnames is None:
            return Response({'detail': 'Fichier CSV vide.'}, status=400)
        colonnes = [c.strip().lower() for c in lecteur.fieldnames]
        manquantes = [c for c in self.COLONNES_REQUISES if c not in colonnes]
        if manquantes:
            return Response(
                {'detail': f"Colonnes manquantes : {', '.join(manquantes)}.",
                 'colonnes_trouvees': lecteur.fieldnames},
                status=400,
            )

        crees, ignores, erreurs = 0, 0, []
        emails_existants = set(
            Participant.objects.values_list('email', flat=True)
        )
        emails_dans_fichier = set()

        for num, row in enumerate(lecteur, start=2):
            get = lambda k: (row.get(k) or '').strip()  # noqa: E731
            nom, prenom, email = get('nom'), get('prenom'), get('email').lower()
            telephone, organisme = get('telephone'), get('organisme')
            if not (nom and prenom and email):
                erreurs.append({'ligne': num, 'raison': 'nom, prenom et email requis'})
                continue
            if email in emails_existants or email in emails_dans_fichier:
                ignores += 1
                continue
            try:
                p = Participant(
                    nom=nom, prenom=prenom, email=email,
                    telephone=telephone, organisme=organisme,
                )
                p.full_clean()
            except DjangoValidationError as e:
                erreurs.append({'ligne': num, 'raison': '; '.join(e.messages)})
                continue
            p.save()
            emails_dans_fichier.add(email)
            crees += 1

        return Response({
            'crees': crees,
            'ignores_doublons': ignores,
            'erreurs': erreurs[:50],
            'total_erreurs': len(erreurs),
        })
