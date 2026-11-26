from datetime import date, timedelta

from django.contrib.auth.models import User
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import (
    Formateur, Formation, Participant, Inscription, Presence,
    peut_etre_supprimee,
)
from .utils import normaliser_texte, participant_repond_a_la_recherche


def _user():
    return User.objects.create_user(username='testuser', password='TestPass123!')


def _login_api(test_case):
    """Authentifie le client API de test (session auth)."""
    test_case.client.force_login(_user())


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
    def setUp(self):
        _login_api(self)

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
        self.client.force_login(_user())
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


# ---------- Authentification ----------

class AuthAPITest(APITestCase):
    def test_acces_anonyme_refuse(self):
        res = self.client.get(reverse('formation-list'))
        self.assertIn(res.status_code, (401, 403))
        res = self.client.post(reverse('formation-list'), {}, format='json')
        self.assertIn(res.status_code, (401, 403))

    def test_login_logout_me(self):
        User.objects.create_user(username='alice', password='MotDePasse1!')
        res = self.client.post(reverse('auth-login'), {'username': 'alice', 'password': 'MotDePasse1!'})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['user']['username'], 'alice')

        res = self.client.get(reverse('auth-me'))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['user']['username'], 'alice')

        # API protegee accessible une fois connecte
        self.assertEqual(self.client.get(reverse('formation-list')).status_code, 200)

        res = self.client.post(reverse('auth-logout'))
        self.assertEqual(res.status_code, 200)
        self.assertIn(self.client.get(reverse('auth-me')).status_code, (401, 403))

    def test_mauvais_identifiants(self):
        User.objects.create_user(username='bob', password='MotDePasse1!')
        res = self.client.post(reverse('auth-login'), {'username': 'bob', 'password': 'faux'})
        self.assertEqual(res.status_code, 401)

    def test_setup_premier_compte(self):
        res = self.client.get(reverse('auth-setup'))
        self.assertTrue(res.data['needs_setup'])
        res = self.client.post(reverse('auth-setup'), {
            'username': 'admin', 'password': 'SuperMotDePasse1!', 'email': 'a@b.c',
        })
        self.assertEqual(res.status_code, 201)
        # Deuxieme tentative refusee
        res = self.client.post(reverse('auth-setup'), {
            'username': 'admin2', 'password': 'SuperMotDePasse1!',
        })
        self.assertEqual(res.status_code, 403)


# ---------- Participant : protection suppression ----------

class ParticipantDeleteAPITest(APITestCase):
    def setUp(self):
        _login_api(self)

    def test_delete_sans_inscriptions_ok(self):
        p = _participant()
        res = self.client.delete(reverse('participant-detail', args=[p.id]))
        self.assertEqual(res.status_code, 204)

    def test_delete_avec_inscriptions_refuse(self):
        p = _participant()
        f = _formation()
        Inscription.objects.create(formation=f, participant=p)
        res = self.client.delete(reverse('participant-detail', args=[p.id]))
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'participant_a_des_inscriptions')
        self.assertEqual(res.data['nb_inscriptions'], 1)
        self.assertTrue(Participant.objects.filter(pk=p.id).exists())

    def test_serializer_expose_nb_inscriptions(self):
        p = _participant()
        f = _formation()
        Inscription.objects.create(formation=f, participant=p)
        res = self.client.get(reverse('participant-detail', args=[p.id]))
        self.assertEqual(res.data['nb_inscriptions'], 1)


# ---------- Inscription : regles metier via API ----------

class InscriptionAPITest(APITestCase):
    def setUp(self):
        _login_api(self)
        self.f = _formation(capacite=1)
        self.p = _participant()

    def _payload(self, **kw):
        d = {'participant_id': self.p.id, 'formation_id': self.f.id}
        d.update(kw)
        return d

    def test_inscription_ok_puis_doublon_refuse(self):
        res = self.client.post(reverse('inscription-list'), self._payload(), format='json')
        self.assertEqual(res.status_code, 201)
        res = self.client.post(reverse('inscription-list'), self._payload(), format='json')
        self.assertEqual(res.status_code, 400)

    def test_capacite_atteinte(self):
        p2 = _participant(email='p2@test.dev')
        Inscription.objects.create(formation=self.f, participant=p2)
        res = self.client.post(reverse('inscription-list'), self._payload(), format='json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('complète', str(res.data).lower() + str(res.content).lower())

    def test_formation_fermee_refusee(self):
        self.f.statut = 'annulee'
        self.f.save()
        res = self.client.post(reverse('inscription-list'), self._payload(), format='json')
        self.assertEqual(res.status_code, 400)

    def test_annulation_puis_reactivation(self):
        res = self.client.post(reverse('inscription-list'), self._payload(), format='json')
        ins_id = res.data['id']
        res = self.client.post(reverse('inscription-annuler', args=[ins_id]))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['statut'], 'annulee')
        # Reactivation via POST /api/inscriptions/ (meme participant+formation)
        res = self.client.post(reverse('inscription-list'), self._payload(), format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['statut'], 'active')
        self.assertEqual(res.data['id'], ins_id)

    def test_annulee_ne_compte_pas_dans_capacite(self):
        ins = Inscription.objects.create(formation=self.f, participant=self.p)
        ins.statut = 'annulee'
        ins.save()
        p2 = _participant(email='p2@test.dev')
        res = self.client.post(
            reverse('inscription-list'),
            {'participant_id': p2.id, 'formation_id': self.f.id},
            format='json',
        )
        # capacite=1, l'inscription annulee ne compte pas -> creation OK
        self.assertEqual(res.status_code, 201)


class FormationInscriptionRelationsAPITest(APITestCase):
    """Vérifie en base la création et la lecture des relations principales."""

    def setUp(self):
        _login_api(self)

    def test_creer_formation_et_lister_ses_inscriptions(self):
        formation_response = self.client.post(
            reverse('formation-list'),
            {
                'titre': 'Relations base de données',
                'description': '',
                'duree': 8,
                'date_debut': str(date.today() + timedelta(days=10)),
                'date_fin': str(date.today() + timedelta(days=12)),
                'capacite': 5,
                'statut': 'planifiee',
            },
            format='json',
        )
        self.assertEqual(formation_response.status_code, 201, formation_response.data)

        participant_response = self.client.post(
            reverse('participant-list'),
            {
                'nom': 'Relation',
                'prenom': 'Test',
                'email': 'relation@test.dev',
                'telephone': '',
                'organisme': '',
            },
            format='json',
        )
        self.assertEqual(participant_response.status_code, 201, participant_response.data)

        formation_id = formation_response.data['id']
        participant_id = participant_response.data['id']
        inscription_response = self.client.post(
            reverse('inscription-list'),
            {'formation_id': formation_id, 'participant_id': participant_id},
            format='json',
        )
        self.assertEqual(inscription_response.status_code, 201, inscription_response.data)

        liste_response = self.client.get(
            reverse('inscription-list'),
            {'formation': formation_id},
        )
        self.assertEqual(liste_response.status_code, 200)
        self.assertEqual(liste_response.data['count'], 1)
        inscription = liste_response.data['results'][0]
        self.assertEqual(inscription['formation']['id'], formation_id)
        self.assertEqual(inscription['participant']['id'], participant_id)


# ---------- Presence : regles metier ----------

class PresenceAPITest(APITestCase):
    def setUp(self):
        _login_api(self)
        self.f = _formation()
        self.p = _participant()
        self.ins = Inscription.objects.create(formation=self.f, participant=self.p)
        self.url = reverse('presence-list')

    def _payload(self, **kw):
        d = {'inscription_id': self.ins.id, 'date_seance': str(self.f.date_debut), 'present': True}
        d.update(kw)
        return d

    def test_presence_ok(self):
        res = self.client.post(self.url, self._payload(), format='json')
        self.assertEqual(res.status_code, 201)
        self.assertIn('taux_presence', res.data)

    def test_doublon_meme_seance_refuse(self):
        self.client.post(self.url, self._payload(), format='json')
        res = self.client.post(self.url, self._payload(present=False), format='json')
        self.assertEqual(res.status_code, 400)

    def test_date_hors_periode_refusee(self):
        res = self.client.post(
            self.url,
            self._payload(date_seance=str(self.f.date_debut - timedelta(days=5))),
            format='json',
        )
        self.assertEqual(res.status_code, 400)

    def test_inscription_inexistante_refusee(self):
        res = self.client.post(self.url, self._payload(inscription_id=99999), format='json')
        self.assertEqual(res.status_code, 400)

    def test_inscription_annulee_refusee(self):
        self.ins.statut = 'annulee'
        self.ins.save()
        res = self.client.post(self.url, self._payload(), format='json')
        self.assertEqual(res.status_code, 400)

    def test_taux_presence_calcule(self):
        self.client.post(self.url, self._payload(), format='json')
        self.client.post(
            self.url,
            self._payload(date_seance=str(self.f.date_debut + timedelta(days=1)), present=False),
            format='json',
        )
        res = self.client.get(self.url)
        tauxs = [p['taux_presence'] for p in res.data['results']]
        self.assertIn(50.0, tauxs)


# ---------- Export CSV ----------

class ExportCSVTest(APITestCase):
    def setUp(self):
        _login_api(self)

    def test_export_participants(self):
        _participant()
        res = self.client.get(reverse('export-csv', args=['participants']))
        self.assertEqual(res.status_code, 200)
        self.assertIn('text/csv', res['Content-Type'])
        self.assertIn('attachment', res['Content-Disposition'])
        self.assertIn('Test', res.content.decode('utf-8-sig'))

    def test_export_entite_inconnue(self):
        res = self.client.get(reverse('export-csv', args=['inconnu']))
        self.assertEqual(res.status_code, 404)

    def test_export_vide_ok(self):
        res = self.client.get(reverse('export-csv', args=['formateurs']))
        self.assertEqual(res.status_code, 200)

    def test_export_anonyme_refuse(self):
        self.client.logout()
        res = self.client.get(reverse('export-csv', args=['participants']))
        self.assertIn(res.status_code, (401, 403))


# ---------- Import CSV participants ----------

class ImportParticipantsTest(APITestCase):
    def setUp(self):
        _login_api(self)

    def _csv(self, contenu):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return SimpleUploadedFile('import.csv', contenu.encode('utf-8'), content_type='text/csv')

    def test_import_valide(self):
        csv_data = "nom;prenom;email;telephone;organisme\nAlami;Farah;f@test.dev;0611223344;Org\n"
        res = self.client.post(
            reverse('import-participants'),
            {'fichier': self._csv(csv_data)},
            format='multipart',
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['crees'], 1)
        self.assertTrue(Participant.objects.filter(email='f@test.dev').exists())

    def test_import_doublon_ignore(self):
        _participant(email='existant@test.dev')
        csv_data = "nom;prenom;email\nX;Y;existant@test.dev\n"
        res = self.client.post(
            reverse('import-participants'),
            {'fichier': self._csv(csv_data)},
            format='multipart',
        )
        self.assertEqual(res.data['crees'], 0)
        self.assertEqual(res.data['ignores_doublons'], 1)

    def test_import_colonnes_manquantes(self):
        csv_data = "nom;email\nX;x@t.dev\n"
        res = self.client.post(
            reverse('import-participants'),
            {'fichier': self._csv(csv_data)},
            format='multipart',
        )
        self.assertEqual(res.status_code, 400)

    def test_import_sans_fichier(self):
        res = self.client.post(reverse('import-participants'), {}, format='multipart')
        self.assertEqual(res.status_code, 400)
