"""Utilitaires de recherche normalisee (insensible a la casse et aux accents)."""
import re
import unicodedata


def normaliser_texte(valeur):
    """Minuscule, sans accents, espaces normalises. '' si None."""
    if valeur is None:
        return ''
    t = unicodedata.normalize('NFD', str(valeur))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', t).strip().lower()


def _haystacks_participant(participant):
    """Retourne (texte_normal, texte_sans_espaces) couvrant tous les champs,
    le nom complet dans les deux ordres, et les variantes collees."""
    champs = [
        normaliser_texte(getattr(participant, f, None))
        for f in ('nom', 'prenom', 'email', 'telephone', 'organisme')
    ]
    nom, prenom = champs[0], champs[1]
    complets = [
        f'{nom} {prenom}'.strip(),
        f'{prenom} {nom}'.strip(),
    ]
    bases = [c for c in champs + complets if c]
    normal = ' '.join(bases)
    sans_espaces = ' '.join(b.replace(' ', '') for b in bases)
    return normal, sans_espaces


def participant_repond_a_la_recherche(participant, query):
    """AND multi-mots : chaque mot de la requete doit apparaitre dans l'un
    des champs (ou dans le nom complet, ou dans la version sans espaces)."""
    q = normaliser_texte(query)
    if not q:
        return True
    hn, hs = _haystacks_participant(participant)
    return all(m in hn or m in hs for m in q.split())


def ids_correspondants(queryset, query, predicat):
    """Filtre un queryset en Python (normalisation impossible en SQL sur SQLite).
    Retourne None si la requete est vide (pas de filtre)."""
    if not normaliser_texte(query):
        return None
    return [obj.id for obj in queryset.only('id', 'nom', 'prenom', 'email', 'telephone', 'organisme')
            if predicat(obj, query)]
