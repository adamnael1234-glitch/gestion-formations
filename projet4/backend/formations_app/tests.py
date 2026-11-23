from datetime import date, timedelta

from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import (
    Formateur, Formation, Participant, Inscription, Presence,
    peut_etre_supprimee,
)
from .utils import normaliser_texte, participant_repond_a_la_recherche


def _formation(titre='Formation test', statut='planifiee', capacite=10):
    return Formation.objects.create(
        titre=titre,
        description='',
        duree=8,
        date_debut=date.today() + timedelta(days=10),
        date_fin=date.today() + timedelta(days=12),
        capacite=capacite,
        statut=statut,
    )


def _participant(email='p@test.dev'):
    return Participant.objects.create(
        nom='Test', prenom='Participant', email=email,
        telephone='', organisme='',
    )


class PeutEtreSupprimeeTest(TestCase):
    def test_planifiee_sans_donnees(self):
        ok, raison = peut_etre_supprimee(_formation(statut='planifiee'))
        self.assertTrue(ok)
        self.assertEqual(raison, '')

    def test_annulee_sans_donnees(self):
        ok, _ = peut_etre_supprimee(_formation(statut='annulee'))
        self.assertTrue(ok)

    def test_en_cours_jamais(self):
        ok, raison = peut_etre_supprimee(_formation(statut='en_cours'))
        self.assertFalse(ok)
        self.assertIn('en cours', raison)

    def test_terminee_jamais(self):
        ok, _ = peut_etre_supprimee(_formation(statut='terminee'))
        self.assertFalse(ok)

    def test_planifiee_avec_inscriptions_reste_supprimable(self):
        f = _formation()
        p = _participant()
        ins = Inscription.objects.create(formation=f, participant=p)
        Presence.objects.create(inscription=ins, date_seance=f.date_debut, present=True)
        ok, _ = peut_etre_supprimee(f)
        self.assertTrue(ok)  # supprimable mais seulement via force=true


class FormationDeleteAPITest(APITestCase):
    def test_delete_planifiee_vide(self):
        f = _formation()
        url = reverse('formation-detail', args=[f.id])
        res = self.client.delete(url)
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Formation.objects.filter(pk=f.id).exists())

    def test_delete_avec_donnees_sans_force_refuse(self):
        f = _formation()
        p = _participant()
        Inscription.objects.create(formation=f, participant=p)
        url = reverse('formation-detail', args=[f.id])
        res = self.client.delete(url)
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'confirmation_force_requise')
        self.assertEqual(res.data['nb_inscriptions'], 1)
        self.assertTrue(Formation.objects.filter(pk=f.id).exists())

    def test_delete_avec_donnees_force_ok(self):
        f = _formation()
        p = _participant()
        ins = Inscription.objects.create(formation=f, participant=p)
        Presence.objects.create(inscription=ins, date_seance=f.date_debut, present=False)
        url = reverse('formation-detail', args=[f.id])
        res = self.client.delete(url + '?force=true')
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Formation.objects.filter(pk=f.id).exists())
        self.assertFalse(Inscription.objects.filter(pk=ins.id).exists())
        self.assertFalse(Presence.objects.exists())
        # Le participant n'est PAS supprimé (il est independant)
        self.assertTrue(Participant.objects.filter(pk=p.id).exists())

    def test_delete_en_cours_bloque(self):
        f = _formation(statut='en_cours')
        url = reverse('formation-detail', args=[f.id])
        res = self.client.delete(url + '?force=true')
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'formation_non_supprimable')
        self.assertTrue(Formation.objects.filter(pk=f.id).exists())

    def test_serializer_expose_champs_suppression(self):
        f = _formation(statut='annulee')
        p = _participant()
        Inscription.objects.create(formation=f, participant=p)
        url = reverse('formation-detail', args=[f.id])
        res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data['supprimable'])
        self.assertEqual(res.data['raison_non_supprimable'], '')
        self.assertEqual(res.data['nb_inscriptions'], 1)
        self.assertEqual(res.data['nb_presences'], 0)

    def test_serializer_en_cours_non_supprimable(self):
        f = _formation(statut='en_cours')
        url = reverse('formation-detail', args=[f.id])
        res = self.client.get(url)
        self.assertFalse(res.data['supprimable'])
        self.assertTrue(res.data['raison_non_supprimable'])


class RechercheParticipantTest(TestCase):
    def setUp(self):
        self.alami = Participant.objects.create(
            nom='Alami', prenom='Farah', email='f.alami@mail.com',
            telephone='0611223344', organisme='Entreprise B',
        )
        self.fassi = Participant.objects.create(
            nom='El Fassi', prenom='Imane', email='imane.f@mail.com',
            telephone='', organisme='',
        )
        self.hajji = Participant.objects.create(
            nom='Hajji', prenom='Omar', email='o.hajji@mail.com',
            telephone='0622334455', organisme='',
        )

    def _match(self, p, q):
        return participant_repond_a_la_recherche(p, q)

    def test_normalisation(self):
        self.assertEqual(normaliser_texte('  ÉLÉphant  BOUGIE '), 'elephant bougie')
        self.assertEqual(normaliser_texte(None), '')

    def test_prenom(self):
        self.assertTrue(self._match(self.alami, 'farah'))
        self.assertTrue(self._match(self.alami, 'FARAH'))

    def test_nom(self):
        self.assertTrue(self._match(self.alami, 'Alami'))
        self.assertTrue(self._match(self.alami, 'ALAMI'))
        self.assertTrue(self._match(self.hajji, 'Hajji'))

    def test_nom_complet_deux_ordres(self):
        self.assertTrue(self._match(self.alami, 'farah alami'))
        self.assertTrue(self._match(self.alami, 'Alami Farah'))

    def test_sans_espace(self):
        self.assertTrue(self._match(self.fassi, 'elfassi'))
        self.assertTrue(self._match(self.fassi, 'imane fassi'))

    def test_email_telephone_organisme(self):
        self.assertTrue(self._match(self.alami, 'f.alami@mail.com'))
        self.assertTrue(self._match(self.alami, 'mail.com'))
        self.assertTrue(self._match(self.alami, '0611'))
        self.assertTrue(self._match(self.alami, 'Entreprise B'))

    def test_multi_mots_and(self):
        self.assertTrue(self._match(self.alami, 'farah entreprise'))
        self.assertFalse(self._match(self.alami, 'farah hajji'))  # 'hajji' absent

    def test_aucun_resultat_et_vide(self):
        self.assertFalse(self._match(self.alami, 'xyz'))
        self.assertTrue(self._match(self.alami, ''))
        self.assertTrue(self._match(self.alami, '   '))

    def test_api_search(self):
        url = reverse('participant-list')
        res = self.client.get(url, {'search': 'farah'})
        self.assertEqual(res.status_code, 200)
        ids = [p['id'] for p in res.data['results']]
        self.assertIn(self.alami.id, ids)
        self.assertNotIn(self.hajji.id, ids)

        res = self.client.get(url, {'search': 'elfassi'})
        ids = [p['id'] for p in res.data['results']]
        self.assertIn(self.fassi.id, ids)

        res = self.client.get(url, {'search': 'xyz'})
        self.assertEqual(res.data['count'], 0)
