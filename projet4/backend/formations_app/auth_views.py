"""Endpoints d'authentification par session (compatible SPA meme origine)."""
from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError


def _user_data(user):
    return {
        'id': user.id,
        'username': user.username,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
    }


@method_decorator(ensure_csrf_cookie, name='dispatch')
class CSRFCVue(APIView):
    """GET /api/auth/csrf/ -> pose le cookie csrftoken pour les POST suivants."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({'detail': 'csrf cookie set'})


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''
        if not username or not password:
            return Response(
                {'detail': 'Nom d\'utilisateur et mot de passe requis.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response(
                {'detail': 'Identifiants invalides.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        login(request, user)
        return Response({'user': _user_data(user)})


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response({'detail': 'Deconnecte.'})


class MeView(APIView):
    def get(self, request):
        if request.user.is_authenticated:
            return Response({'user': _user_data(request.user)})
        return Response({'detail': 'Non authentifie.'}, status=status.HTTP_401_UNAUTHORIZED)


class SetupView(APIView):
    """POST /api/auth/setup/ : cree le PREMIER superutilisateur.
    Refuse des qu'un compte existe deja."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({'needs_setup': User.objects.count() == 0})

    def post(self, request):
        if User.objects.count() > 0:
            return Response(
                {'detail': 'La configuration initiale est deja terminee.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''
        email = (request.data.get('email') or '').strip()
        if not username or len(password) < 8:
            return Response(
                {'detail': 'Nom d\'utilisateur requis et mot de passe de 8 caracteres minimum.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(password)
        except DjangoValidationError as e:
            return Response({'detail': ' ; '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(username__iexact=username).exists():
            return Response({'detail': 'Ce nom d\'utilisateur est deja pris.'}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.create_superuser(username=username, email=email, password=password)
        login(request, user)
        return Response({'user': _user_data(user)}, status=status.HTTP_201_CREATED)
