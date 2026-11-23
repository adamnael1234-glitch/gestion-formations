from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    FormateurViewSet, FormationViewSet, ParticipantViewSet,
    InscriptionViewSet, PresenceViewSet, StatistiquesView,
)

router = DefaultRouter()
router.register(r'formations', FormationViewSet, basename='formation')
router.register(r'formateurs', FormateurViewSet, basename='formateur')
router.register(r'participants', ParticipantViewSet, basename='participant')
router.register(r'inscriptions', InscriptionViewSet, basename='inscription')
router.register(r'presences', PresenceViewSet, basename='presence')

urlpatterns = [
    path('statistiques/', StatistiquesView.as_view(), name='statistiques'),
    path('', include(router.urls)),
]
