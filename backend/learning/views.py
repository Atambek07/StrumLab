from datetime import timedelta

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from songs.models import Chord, Song
from songs.serializers import SongDetailSerializer

from .models import Progress, UserChord, UserSong
from .serializers import ProgressSerializer, UserSongSerializer


def user_payload(user):
    return {"id": user.id, "username": user.username} if user.is_authenticated else None


@method_decorator(ensure_csrf_cookie, name="get")
class MeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"user": user_payload(request.user)})


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user = authenticate(request, username=request.data.get("username", ""), password=request.data.get("password", ""))
        if not user:
            return Response({"detail": "Неверный логин или пароль"}, status=status.HTTP_400_BAD_REQUEST)
        login(request, user)
        return Response({"user": user_payload(user)})


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = (request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        User = get_user_model()
        if not username or len(username) > 150:
            return Response({"username": ["Придумай логин"]}, status=400)
        if User.objects.filter(username__iexact=username).exists():
            return Response({"username": ["Такой логин уже есть"]}, status=400)
        try:
            validate_password(password, User(username=username))
        except ValidationError as e:
            return Response({"password": e.messages}, status=400)
        user = User.objects.create_user(username=username, password=password)
        login(request, user)
        return Response({"user": user_payload(user)}, status=201)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response({"user": None})


class UserSongViewSet(viewsets.ModelViewSet):
    serializer_class = UserSongSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = UserSong.objects.filter(user=self.request.user).select_related("song", "song__strum")
        if st := self.request.query_params.get("status"):
            qs = qs.filter(status=st)
        return qs

    def create(self, request, *args, **kwargs):
        # Повторное добавление той же песни меняет статус, а не падает на уникальности.
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        song = ser.validated_data.pop("song")
        obj, created = UserSong.objects.update_or_create(user=request.user, song=song, defaults=ser.validated_data)
        return Response(self.get_serializer(obj).data, status=201 if created else 200)


class KnownChordsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({"chords": list(UserChord.objects.filter(user=request.user).values_list("chord__name", flat=True))})

    @transaction.atomic
    def put(self, request):
        names = request.data.get("chords")
        if not isinstance(names, list):
            return Response({"chords": ["Нужен список названий"]}, status=400)
        chords = list(Chord.objects.filter(name__in=names))
        UserChord.objects.filter(user=request.user).exclude(chord__in=chords).delete()
        for c in chords:
            UserChord.objects.get_or_create(user=request.user, chord=c)
        return Response({"chords": [c.name for c in chords]})


class ProgressView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _touch(self, user):
        p, _ = Progress.objects.get_or_create(user=user)
        today = timezone.localdate()
        if p.last_active != today:
            p.streak_days = p.streak_days + 1 if p.last_active == today - timedelta(days=1) else 1
            p.last_active = today
            p.save(update_fields=["streak_days", "last_active", "updated_at"])
        return p

    def get(self, request):
        return Response(ProgressSerializer(self._touch(request.user)).data)

    def patch(self, request):
        ser = ProgressSerializer(self._touch(request.user), data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class ExportView(APIView):
    """Все свои песни, статусы и прогресс одним файлом — резервная копия."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        own = Song.objects.filter(owner=user)
        data = {
            "format": "strumlab/1",
            "exported_at": timezone.now().isoformat(),
            "own_songs": SongDetailSerializer(own, many=True, context={"request": request}).data,
            "statuses": list(UserSong.objects.filter(user=user).values("song__title", "song__artist", "status", "transpose", "capo", "notes")),
            "known_chords": list(UserChord.objects.filter(user=user).values_list("chord__name", flat=True)),
            "progress": ProgressSerializer(Progress.objects.get_or_create(user=user)[0]).data,
        }
        resp = Response(data)
        resp["Content-Disposition"] = 'attachment; filename="strumlab-songs.json"'
        return resp
