from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    FormateurViewSet, FormationViewSet, ParticipantViewSet,
    InscriptionViewSet, PresenceViewSet, StatistiquesView,
    ExportCSVView, ImportParticipantsView,
)
from .auth_views import CSRFCVue, LoginView, LogoutView, MeView, SetupView

router = DefaultRouter()
router.register(r'formations', FormationViewSet, basename='formation')
router.register(r'formateurs', FormateurViewSet, basename='formateur')
router.register(r'participants', ParticipantViewSet, basename='participant')
router.register(r'inscriptions', InscriptionViewSet, basename='inscription')
router.register(r'presences', PresenceViewSet, basename='presence')

urlpatterns = [
    path('auth/csrf/', CSRFCVue.as_view(), name='auth-csrf'),
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/logout/', LogoutView.as_view(), name='auth-logout'),
    path('auth/me/', MeView.as_view(), name='auth-me'),
    path('auth/setup/', SetupView.as_view(), name='auth-setup'),
    path('export/<str:entite>/', ExportCSVView.as_view(), name='export-csv'),
    path('import/participants/', ImportParticipantsView.as_view(), name='import-participants'),
    path('statistiques/', StatistiquesView.as_view(), name='statistiques'),
    path('', include(router.urls)),
]
