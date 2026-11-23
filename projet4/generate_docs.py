# -*- coding: utf-8 -*-
"""
Génère les livrables de soutenance :
  - Rapport_Projet.pdf      (rapport écrit avec python-pptx/reportlab)
  - Presentation_Projet.pptx (présentation PowerPoint 10 slides)

Usage :  python generate_docs.py
"""
import os
from datetime import date

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, HRFlowable,
)

ROOT = os.path.dirname(os.path.abspath(__file__))
PDF_PATH = os.path.join(ROOT, 'Rapport_Projet.pdf')
PPTX_PATH = os.path.join(ROOT, 'Presentation_Projet.pptx')

# Palette marocaine : bordeaux / or / vert
BORDEAUX = RGBColor(0xA8, 0x1E, 0x27)
OR = RGBColor(0xC8, 0x9B, 0x3C)
VERT = RGBColor(0x1F, 0x5C, 0x46)
GRIS = RGBColor(0x44, 0x44, 0x44)
BLANC = RGBColor(0xFF, 0xFF, 0xFF)
CREME = RGBColor(0xFA, 0xF6, 0xEF)

# ---------------------------------------------------------------- PDF

def build_pdf():
    styles = getSampleStyleSheet()
    titre = ParagraphStyle('titre', parent=styles['Title'], fontSize=24,
                           textColor=colors.HexColor('#A81E27'), spaceAfter=14,
                           alignment=TA_CENTER)
    h1 = ParagraphStyle('h1', parent=styles['Heading1'], fontSize=16,
                        textColor=colors.HexColor('#A81E27'), spaceBefore=18,
                        spaceAfter=8)
    h2 = ParagraphStyle('h2', parent=styles['Heading2'], fontSize=13,
                        textColor=colors.HexColor('#1F5C46'), spaceBefore=12,
                        spaceAfter=6)
    corps = ParagraphStyle('corps', parent=styles['BodyText'], fontSize=11,
                           leading=16, alignment=TA_JUSTIFY, spaceAfter=8)
    centre = ParagraphStyle('centre', parent=corps, alignment=TA_CENTER)
    petit = ParagraphStyle('petit', parent=corps, fontSize=9,
                           textColor=colors.grey)

    story = []

    # ---- Page de garde ----
    story.append(Spacer(1, 5 * cm))
    story.append(Paragraph('PROJET 4', centre))
    story.append(Spacer(1, 0.6 * cm))
    story.append(Paragraph('Application de Gestion des Formations<br/>et des Inscriptions', titre))
    story.append(Spacer(1, 0.8 * cm))
    story.append(HRFlowable(width='60%', thickness=2, color=colors.HexColor('#C89B3C')))
    story.append(Spacer(1, 0.8 * cm))
    story.append(Paragraph('Rapport technique de réalisation', ParagraphStyle(
        'sous', parent=corps, alignment=TA_CENTER, fontSize=14,
        textColor=colors.HexColor('#444444'))))
    story.append(Spacer(1, 0.4 * cm))
    story.append(Paragraph('Stack : <b>Django REST Framework</b> + <b>React (Vite)</b> + <b>SQLite / PostgreSQL</b>',
                           centre))
    story.append(Paragraph(f'Réalisé par : <b>Adam</b> &nbsp;—&nbsp; {date.today().strftime("%B %Y")}', centre))
    story.append(PageBreak())

    # ---- Introduction ----
    story.append(Paragraph('1. Introduction', h1))
    story.append(Paragraph(
        "Dans un centre de formation, la gestion manuelle des inscriptions et des présences "
        "engendre des erreurs coûteuses : doubles inscriptions, dépassement de capacité, "
        "perte de dossiers papier et absence de visibilité sur le taux de remplissage des sessions. "
        "Ce projet propose une application web full-stack qui digitalise l'ensemble du cycle de vie "
        "d'une formation : planification, affectation des formateurs, inscription des participants "
        "et suivi des présences en séance.", corps))
    story.append(Paragraph(
        "L'application garantit l'intégrité des données grâce à un ensemble strict de règles de "
        "gestion (R1 à R9) implémentées côté serveur, et offre une interface moderne bilingue "
        "français/arabe adaptée au contexte marocain.", corps))

    # ---- Architecture ----
    story.append(Paragraph('2. Architecture', h1))
    story.append(Paragraph(
        "L'application repose sur une architecture <b>Client-Serveur</b> découplée :", corps))
    story.append(Paragraph(
        "<b>Backend — Django REST Framework</b> : expose une API REST versionnée "
        "(<font face='Courier'>/api/</font>) qui centralise toutes les règles métier, "
        "la validation des données et l'accès à la base via l'ORM Django. "
        "Le SGBD est SQLite en développement (repli automatique) ou PostgreSQL en production.", corps))
    story.append(Paragraph(
        "<b>Frontend — React + Vite</b> : application monopage (SPA) consommant l'API via Axios. "
        "Le routage est géré par React Router, l'interface par Bootstrap 5 et les graphiques "
        "par Recharts. Un système i18n maison assure l'affichage français/arabe.", corps))
    story.append(Paragraph(
        "La communication est sécurisée en développement par django-cors-headers "
        "(origines localhost autorisées) et les erreurs DRF sont normalisées côté client.", corps))

    # ---- Règles de gestion ----
    story.append(Paragraph('3. Règles de gestion (R1 – R9)', h1))
    story.append(Paragraph(
        "Toutes les règles sont appliquées <b>côté backend</b> (serializers et viewsets), "
        "ce qui garantit leur respect quelle que soit l'interface cliente.", corps))

    data = [
        ['Règle', 'Description', 'Implémentation'],
        ['R1', 'Email participant strictement unique',
         'ParticipantSerializer.validate_email + _resoudre_participant'],
        ['R2', 'Capacité strictement positive (> 0)',
         'FormationSerializer.validate_capacite + MinValueValidator'],
        ['R3', 'date_fin strictement > date_debut',
         'FormationSerializer.validate'],
        ['R4', 'Pas de double inscription (annulée réactivée)',
         'InscriptionViewSet.create + unique_together'],
        ['R5', 'Inscriptions actives ≤ capacité',
         'InscriptionViewSet.create + InscriptionSerializer.validate'],
        ['R6', 'Pas d\'inscription sur formation terminée/annulée',
         'InscriptionViewSet.create + InscriptionSerializer.validate'],
        ['R7', 'Inscriptions annulées non comptées',
         'Formation.places_disponibles (filtre statut=active)'],
        ['R8', 'Présence liée à une inscription active + date dans la période',
         'PresenceSerializer.validate + unique_together'],
        ['R9', 'Suppression refusée si formation commencée ou inscrits actifs',
         'FormationViewSet.destroy'],
    ]
    tbl = Table(data, colWidths=[1.4 * cm, 7.2 * cm, 7.4 * cm])
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#A81E27')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#FAF6EF')]),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#C89B3C')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 0.4 * cm))
    story.append(Paragraph(
        "Point fort : l'inscription d'un <b>nouveau participant à la volée</b> est supportée "
        "par le même endpoint <font face='Courier'>POST /api/inscriptions/</font> — le participant "
        "est créé uniquement après validation de toutes les règles, ce qui évite les orphelins.", corps))

    # ---- Optimisations ----
    story.append(Paragraph('4. Optimisations techniques', h1))
    story.append(Paragraph(
        "<b>Intégrité transactionnelle</b> : <font face='Courier'>InscriptionViewSet.create</font> "
        "est décoré par <font face='Courier'>@transaction.atomic</font> et utilise "
        "<font face='Courier'>select_for_update</font> sur la formation. Le participant n'est "
        "persisté qu'après le succès de toutes les validations (email, capacité, statut), "
        "éliminant tout risque de participant orphelin.", corps))
    story.append(Paragraph(
        "<b>Requêtes N+1 résolues</b> : le taux de présence de chaque ligne de l'historique "
        "est calculé dans <font face='Courier'>PresenceSerializer</font> via une annotation "
        "<font face='Courier'>Count(..., distinct=True)</font> au niveau queryset — une seule "
        "requête SQL pour toute la liste, au lieu d'une requête par ligne.", corps))
    story.append(Paragraph(
        "<b>Frontend parallèle</b> : l'enregistrement des présences dans "
        "<font face='Courier'>PresenceManagement.jsx</font> utilise <font face='Courier'>Promise.all</font> "
        "au lieu d'une boucle séquentielle, divisant le temps d'enregistrement par le nombre "
        "de participants. Le Dashboard filtre côté serveur via <font face='Courier'>statut__in</font>.", corps))
    story.append(Paragraph(
        "<b>Lanceur Windows</b> : <font face='Courier'>demarrer.bat</font>/<font face='Courier'>demarrer.ps1</font> "
        "tuent les ports zombies, installent les dépendances, migrent la base et attendent "
        "la réponse HTTP réelle des deux serveurs avant d'ouvrir le navigateur.", corps))

    # ---- Conclusion ----
    story.append(Paragraph('5. Conclusion', h1))
    story.append(Paragraph(
        "Le projet aboutit à une application complète, stable et conforme au cahier des charges : "
        "9 interfaces React, une API REST Django couvrant l'ensemble des endpoints demandés, "
        "et 9 règles de gestion strictement appliquées côté serveur. Les optimisations "
        "(transactions, N+1, appels parallèles) garantissent des performances correctes "
        "même en charge. Perspectives : authentification multi-rôles, export PDF des listes "
        "de présence et notifications par email.", corps))

    doc = SimpleDocTemplate(PDF_PATH, pagesize=A4,
                            leftMargin=2.2 * cm, rightMargin=2.2 * cm,
                            topMargin=2 * cm, bottomMargin=2 * cm,
                            title='Rapport Projet - Gestion des Formations',
                            author='Adam')
    doc.build(story)
    print(f'PDF généré : {PDF_PATH}')


# ---------------------------------------------------------------- PPTX

def _add_text(slide, text, left, top, width, height, size=18, bold=False,
              color=GRIS, align=PP_ALIGN.LEFT):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.alignment = align
    for r in p.runs:
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = color
    return box


def _add_bullets(slide, items, left=1.0, top=1.8, width=8.5, height=4.5,
                 size=20, color=GRIS):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = box.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = item
        p.space_after = Pt(14)
        for r in p.runs:
            r.font.size = Pt(size)
            r.font.color.rgb = color
    return box


def _slide_title(slide, title, subtitle=None):
    bar = slide.shapes.add_shape(1, Inches(0), Inches(0), Inches(10), Inches(1.15))
    bar.fill.solid()
    bar.fill.fore_color.rgb = BORDEAUX
    bar.line.fill.background()
    _add_text(slide, title, 0.8, 0.18, 8.5, 0.8, size=32, bold=True, color=BLANC)
    if subtitle:
        _add_text(slide, subtitle, 0.8, 1.25, 8.5, 0.5, size=16, color=VERT)


def build_pptx():
    prs = Presentation()
    prs.slide_width = Inches(10)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # Slide 1 — Titre
    s = prs.slides.add_slide(blank)
    bg = s.shapes.add_shape(1, 0, 0, prs.slide_width, prs.slide_height)
    bg.fill.solid(); bg.fill.fore_color.rgb = CREME; bg.line.fill.background()
    _add_text(s, 'Gestion des Formations\net des Inscriptions', 0.8, 1.7, 8.4, 2.0,
              size=44, bold=True, color=BORDEAUX, align=PP_ALIGN.CENTER)
    _add_text(s, 'Application Full-Stack — Projet 4', 0.8, 3.9, 8.4, 0.6,
              size=24, color=VERT, align=PP_ALIGN.CENTER)
    _add_text(s, 'Django REST Framework  •  React (Vite)  •  SQLite / PostgreSQL',
              0.8, 4.7, 8.4, 0.5, size=16, color=OR, align=PP_ALIGN.CENTER)
    _add_text(s, 'Présenté par : Adam', 0.8, 6.2, 8.4, 0.5,
              size=18, bold=True, color=GRIS, align=PP_ALIGN.CENTER)

    # Slide 2 — Contexte
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Contexte & Problématique', 'Pourquoi digitaliser ?')
    _add_bullets(s, [
        'Gestion manuelle des inscriptions : doublons, erreurs de saisie, perte de dossiers papier.',
        'Dépassement de capacité : impossible de connaître les places restantes en temps réel.',
        'Aucun suivi de présence : le taux d\'assiduité des stagiaires est invisible.',
        'Manque de statistiques : pas de vision sur le remplissage des sessions ni les tendances.',
        'Objectif : une application web centralisée, fiable et conforme aux règles métier.',
    ], size=20)

    # Slide 3 — Objectifs
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Objectifs du projet', 'Centraliser • Gérer • Suivre')
    _add_bullets(s, [
        'Centraliser : une base unique pour formations, formateurs, participants, inscriptions et présences.',
        'Gérer : CRUD complet avec règles strictes (capacité, dates, unicité, statuts).',
        'Suivre : tableau de bord temps réel, taux de remplissage, taux de présence, statistiques.',
        'Inscrire rapidement : participant existant OU création à la volée en un seul formulaire.',
        'Interface bilingue FR/AR adaptée au contexte marocain.',
    ], size=20)

    # Slide 4 — Technologies
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Technologies utilisées', 'Stack full-stack moderne')
    _add_bullets(s, [
        'Backend : Python, Django 5, Django REST Framework, django-filter, django-cors-headers.',
        'Base de données : PostgreSQL (production) / SQLite (développement, repli automatique).',
        'Frontend : React 18, Vite, React Router, Axios, Bootstrap 5, Recharts.',
        'Qualité : API REST documentée, erreurs normalisées, code découpé en services.',
        'DevOps : script de lancement Windows one-click (demarrer.bat / demarrer.ps1).',
    ], size=20)

    # Slide 5 — Architecture
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Architecture', 'Client-Serveur découplé')
    _add_bullets(s, [
        'React SPA (port 5173) ──HTTP/JSON──▶ Django REST API (port 8000) ──▶ SGBD',
        'Le frontend ne contient aucune logique métier : tout est validé côté serveur.',
        'API REST versionnée : /api/formations, /api/formateurs, /api/participants,',
        '   /api/inscriptions (+ /annuler), /api/presences, /api/statistiques.',
        'Séparation claire : models.py → serializers.py → views.py → urls.py.',
        'CORS configuré pour le développement local multi-ports.',
    ], size=20)

    # Slide 6 — Modèle de données
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Modèle de données', '5 entités, relations strictes')
    _add_bullets(s, [
        'formations : titre, description, durée, dates, capacité, statut.',
        'formateurs ↔ formations : ManyToMany via affectations_formateurs.',
        'participants : nom, prénom, email (unique), téléphone, organisme.',
        'inscriptions : formation + participant + date + statut (unique_together).',
        'presences : inscription + date de séance + présent + observation (unique par séance).',
    ], size=20)

    # Slide 7 — Formations
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Gestion des Formations', 'CRUD complet + règles dédiées')
    _add_bullets(s, [
        'R2 : capacité strictement positive (validateur modèle + serializer).',
        'R3 : date_fin strictement supérieure à date_debut.',
        'R9 : suppression impossible si la formation a commencé ou a des inscrits actifs.',
        'Endpoints utiles : /formations/{id}/participants et /formations/{id}/places.',
        'Filtres : statut, plage de dates, recherche plein texte, tri, pagination.',
    ], size=20)

    # Slide 8 — Inscriptions
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Gestion des Inscriptions', 'Le cœur du projet')
    _add_bullets(s, [
        'R4 : double inscription impossible — une inscription annulée est réactivée.',
        'R5 : le nombre d\'inscriptions actives ne dépasse jamais la capacité.',
        'R6 : formations terminées ou annulées fermées aux nouvelles inscriptions.',
        'R7 : les places occupées ne comptent que les inscriptions actives.',
        'Bonus : POST /api/inscriptions/ accepte un objet "participant" → création',
        '   à la volée avec vérification d\'unicité de l\'email (R1).',
    ], size=20)

    # Slide 9 — Optimisations
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Optimisations techniques', 'Performance & intégrité')
    _add_bullets(s, [
        '@transaction.atomic + select_for_update : aucun participant orphelin,',
        '   même en cas d\'échec de validation (création différée).',
        'N+1 éliminé : taux de présence calculé par annotation Count() dans le queryset',
        '   PresenceViewSet — une seule requête pour tout l\'historique.',
        'Frontend : Promise.all pour l\'enregistrement parallèle des présences.',
        'Dashboard : filtrage serveur via statut__in (planifiee,en_cours).',
    ], size=20)

    # Slide 10 — Conclusion
    s = prs.slides.add_slide(blank)
    _slide_title(s, 'Conclusion & Perspectives', 'Bilan du projet')
    _add_bullets(s, [
        'Application complète et conforme : 9 interfaces, API REST complète, R1–R9 appliquées.',
        'Lanceur Windows one-click : démarrage fiable sans erreur réseau.',
        'Code propre : pas de dead code, imports maîtrisés, console propre.',
        'Perspectives : authentification multi-rôles, exports PDF/Excel,',
        '   notifications email, tableau de bord temps réel (WebSocket).',
        'Merci pour votre attention — Questions ?',
    ], size=22)

    prs.save(PPTX_PATH)
    print(f'PPTX généré : {PPTX_PATH}')


if __name__ == '__main__':
    build_pdf()
    build_pptx()
    print('Terminé.')
