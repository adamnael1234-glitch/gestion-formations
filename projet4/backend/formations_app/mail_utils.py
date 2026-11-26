"""Notifications email optionnelles — desactivees par defaut.

Configuration (.env) :
    EMAIL_ENABLED=True
    EMAIL_HOST=smtp.example.com
    EMAIL_PORT=587
    EMAIL_HOST_USER=...
    EMAIL_HOST_PASSWORD=...
    EMAIL_USE_TLS=True
    EMAIL_FROM=noreply@example.com

Jamais bloquant : toute erreur d'envoi est ignoree (loggee stderr).
"""
import os


def email_active():
    return os.environ.get('EMAIL_ENABLED', 'False').lower() == 'true'


def envoyer_email(destinataire, sujet, corps):
    """Envoie un email si EMAIL_ENABLED=True. Ne leve jamais d'exception."""
    if not email_active() or not destinataire:
        return False
    try:
        from django.core.mail import send_mail
        send_mail(
            subject=sujet,
            message=corps,
            from_email=os.environ.get('EMAIL_FROM', 'noreply@formations.local'),
            recipient_list=[destinataire],
            fail_silently=True,
        )
        return True
    except Exception:
        return False
