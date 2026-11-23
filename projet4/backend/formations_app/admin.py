from django.contrib import admin

from .models import Formateur, Formation, Participant, Inscription, Presence


@admin.register(Formateur)
class FormateurAdmin(admin.ModelAdmin):
    list_display = ['nom', 'prenom', 'email', 'telephone', 'specialite']
    search_fields = ['nom', 'prenom', 'email', 'specialite']
    list_filter = ['specialite']


@admin.register(Formation)
class FormationAdmin(admin.ModelAdmin):
    list_display = ['titre', 'date_debut', 'date_fin', 'duree', 'capacite', 'statut', 'nb_inscrits_actifs']
    search_fields = ['titre', 'description']
    list_filter = ['statut', 'date_debut']
    readonly_fields = ['nb_inscrits_actifs', 'places_disponibles']


@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    list_display = ['nom', 'prenom', 'email', 'telephone', 'organisme']
    search_fields = ['nom', 'prenom', 'email', 'organisme']
    list_filter = ['organisme']


@admin.register(Inscription)
class InscriptionAdmin(admin.ModelAdmin):
    list_display = ['participant', 'formation', 'date_inscription', 'statut']
    search_fields = ['participant__nom', 'participant__prenom', 'participant__email', 'formation__titre']
    list_filter = ['statut', 'date_inscription']
    autocomplete_fields = ['participant', 'formation']


@admin.register(Presence)
class PresenceAdmin(admin.ModelAdmin):
    list_display = ['inscription', 'date_seance', 'present', 'observation']
    search_fields = ['inscription__participant__nom', 'inscription__participant__prenom']
    list_filter = ['present', 'date_seance']
    autocomplete_fields = ['inscription']
