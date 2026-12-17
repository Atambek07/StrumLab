from datetime import timedelta

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from songs import chordpro
from songs.models import Chord, Song
from songs.serializers import SongDetailSerializer

from .models import Progress, Setlist, UserChord, UserSong
from .serializers import DATE, ProgressSerializer, SetlistSerializer, UserSongSerializer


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


class SetlistViewSet(viewsets.ModelViewSet):
    serializer_class = SetlistSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Setlist.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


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


MAX_IMPORT_SONGS = 200
MAX_IMPORT_CHARS = 500_000


class ImportView(APIView):
    """Вставка пачкой и восстановление из файла.

    {"chordpro": "...", "dry_run": true, "language": "ky", "status": "want"} — песни ChordPro ({title: …} разделяет песни);
    {"export": {...}} — файл из /api/my/export/. Песни с тем же названием и исполнителем не дублируются.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if "export" in request.data:
            return self._restore(request, request.data["export"])
        raw = request.data.get("chordpro")
        if not isinstance(raw, str) or not raw.strip():
            return Response({"chordpro": ["Вставь текст песен"]}, status=400)
        if len(raw) > MAX_IMPORT_CHARS:
            return Response({"chordpro": ["Слишком большой текст, раздели на части"]}, status=400)
        parsed = chordpro.split_songs(raw)[:MAX_IMPORT_SONGS]
        language = request.data.get("language") if request.data.get("language") in Song.Lang.values else Song.Lang.KY
        status_ = request.data.get("status") if request.data.get("status") in UserSong.Status.values else UserSong.Status.WANT
        existing = set(Song.objects.filter(owner=request.user).values_list("title", "artist"))
        preview = []
        for s in parsed:
            error = "" if s["title"] else "Нет названия: добавь строку {title: …}"
            error = error or ("" if s["chords"] else "Не нашёл аккордов")
            error = error or ("Уже есть в твоих песнях" if (s["title"], s["artist"]) in existing else "")
            preview.append({"title": s["title"], "artist": s["artist"], "chords": s["chords"], "capo": s.get("capo"), "bpm": s.get("bpm"), "error": error})
        if request.data.get("dry_run"):
            return Response({"songs": preview})
        created = 0
        with transaction.atomic():
            for s, p in zip(parsed, preview):
                if p["error"]:
                    continue
                song = Song.objects.create(owner=request.user, title=s["title"], artist=s["artist"][:200], text=s["text"], language=language,
                                           capo=s.get("capo") or 0, bpm=s.get("bpm"), key=s.get("key", "")[:8])
                UserSong.objects.create(user=request.user, song=song, status=status_)
                created += 1
        return Response({"created": created, "skipped": len(parsed) - created, "songs": preview}, status=201 if created else 200)

    @transaction.atomic
    def _restore(self, request, data):
        if not isinstance(data, dict) or data.get("format") != "strumlab/1":
            return Response({"export": ["Это не файл экспорта StrumLab"]}, status=400)
        user = request.user
        own = data.get("own_songs") or []
        if not isinstance(own, list) or len(own) > MAX_IMPORT_SONGS * 5:
            return Response({"export": ["Слишком много песен в файле"]}, status=400)
        existing = set(Song.objects.filter(owner=user).values_list("title", "artist"))
        created = 0
        for s in own:
            if not isinstance(s, dict):
                continue
            ser = SongDetailSerializer(data={k: s.get(k) for k in ("title", "artist", "language", "capo", "bpm", "text", "source_url", "strum_source", "strum") if s.get(k) is not None},
                                       context={"request": request})
            if (s.get("title"), s.get("artist", "")) in existing or not ser.is_valid():
                continue
            song = ser.save(owner=user)
            existing.add((song.title, song.artist))
            created += 1
        statuses = 0
        allowed = {"status", "transpose", "capo", "notes", "difficulty", "chords_verified", "strum_verified"}
        for st in data.get("statuses") or []:
            if not isinstance(st, dict) or st.get("status") not in UserSong.Status.values:
                continue
            song = Song.objects.filter(Q(owner__isnull=True) | Q(owner=user), title=st.get("song__title"), artist=st.get("song__artist") or "").first()
            if song:
                UserSong.objects.update_or_create(user=user, song=song, defaults={k: v for k, v in st.items() if k in allowed and v is not None})
                statuses += 1
        names = [n for n in data.get("known_chords") or [] if isinstance(n, str)]
        for c in Chord.objects.filter(name__in=names):
            UserChord.objects.get_or_create(user=user, chord=c)
        prog = data.get("progress") or {}
        p, _ = Progress.objects.get_or_create(user=user)
        p.road = sorted(set(p.road) | {x for x in prog.get("road") or [] if isinstance(x, str)})
        p.lessons = sorted(set(p.lessons) | {x for x in prog.get("lessons") or [] if isinstance(x, str)})
        for k, v in (prog.get("best") or {}).items():
            if isinstance(v, int):
                p.best[k] = max(v, p.best.get(k, 0))
        for d, sec in (prog.get("practice") or {}).items():
            if isinstance(sec, int) and DATE.match(str(d)):
                p.practice[d] = max(sec, p.practice.get(d, 0))
        log = {tuple(r) for r in p.trainer_log}
        log |= {tuple(r) for r in prog.get("trainer_log") or [] if isinstance(r, list) and len(r) == 3}
        p.trainer_log = sorted(list(r) for r in log)[-2000:]
        p.save()
        return Response({"created": created, "statuses": statuses, "known_chords": len(names)}, status=201 if created else 200)
