from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import TemplateView
from rest_framework.routers import DefaultRouter

from learning import views as lv
from songs import views as sv

router = DefaultRouter()
router.register("songs", sv.SongViewSet, basename="song")
router.register("chords", sv.ChordViewSet)
router.register("substitutions", sv.SubstitutionViewSet)
router.register("strums", sv.StrumViewSet)
router.register("my/songs", lv.UserSongViewSet, basename="usersong")
router.register("my/setlists", lv.SetlistViewSet, basename="setlist")

api = [
    path("", include(router.urls)),
    path("auth/me/", lv.MeView.as_view()),
    path("share/<str:token>/", sv.SharedSongView.as_view()),
    path("share/<str:token>/copy/", sv.CopySharedView.as_view()),
    path("auth/login/", lv.LoginView.as_view()),
    path("auth/register/", lv.RegisterView.as_view()),
    path("auth/logout/", lv.LogoutView.as_view()),
    path("my/chords/", lv.KnownChordsView.as_view()),
    path("my/progress/", lv.ProgressView.as_view()),
    path("my/export/", lv.ExportView.as_view()),
    path("my/import/", lv.ImportView.as_view()),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api)),
    # Всё остальное — одностраничное приложение Vue (index.html из frontend/dist).
    re_path(r"^(?!api/|admin/|static/).*$", TemplateView.as_view(template_name="index.html")),
]
