from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import PermissionDenied

from learning.models import UserChord, UserSong

from . import chordpro
from .models import Chord, ChordSubstitution, ShareLink, Song, StrumPattern, search_text
from .serializers import ChordSerializer, SongDetailSerializer, SongListSerializer, StrumSerializer, SubstitutionSerializer


class ChordViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Chord.objects.all()
    serializer_class = ChordSerializer
    pagination_class = None


class SubstitutionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ChordSubstitution.objects.all()
    serializer_class = SubstitutionSerializer
    pagination_class = None


class StrumViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = StrumPattern.objects.all()
    serializer_class = StrumSerializer
    lookup_field = "slug"
    pagination_class = None


class IsOwnerOrReadOnly(permissions.BasePermission):
    """Каталог (owner=None) только читать; свою песню — менять."""

    def has_object_permission(self, request, view, obj):
        return request.method in permissions.SAFE_METHODS or (obj.owner_id is not None and obj.owner_id == request.user.id)


class SongViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]

    def get_serializer_class(self):
        return SongListSerializer if self.action == "list" else SongDetailSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Song.objects.select_related("strum")
        qs = qs.filter(Q(owner__isnull=True) | Q(owner=user)) if user.is_authenticated else qs.filter(owner__isnull=True)
        p = self.request.query_params
        if q := p.get("q", "").strip():
            qs = qs.filter(search_index__contains=search_text(q))
        if lang := p.get("lang"):
            qs = qs.filter(language=lang)
        if level := p.get("level"):
            qs = qs.filter(level=level)
        if p.get("popular") == "1":
            qs = qs.filter(is_popular=True)
        if p.get("no_barre") == "1":
            qs = qs.filter(barre_free_with_subs=True)
        if p.get("own") == "1":
            qs = qs.filter(owner=user) if user.is_authenticated else qs.none()
        if p.get("my_chords") == "1" and user.is_authenticated:
            known = set(UserChord.objects.filter(user=user).values_list("chord__name", flat=True))
            ids = [i for i, chords in qs.values_list("id", "chords") if all(chordpro.substitute(c) in known for c in chords)]
            qs = qs.filter(id__in=ids)
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        user = self.request.user
        if user.is_authenticated:
            ctx["statuses"] = dict(UserSong.objects.filter(user=user).values_list("song_id", "status"))
        return ctx

    def perform_create(self, serializer):
        song = serializer.save(owner=self.request.user)
        # Свою песню сразу кладём в «Хочу выучить», чтобы она появилась в «Моих песнях».
        UserSong.objects.get_or_create(user=self.request.user, song=song)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def share(self, request, pk=None):
        link, _ = ShareLink.objects.get_or_create(song=self.get_object(), created_by=request.user)
        return Response({"token": link.token})

    def perform_destroy(self, instance):
        if instance.owner_id != self.request.user.id:
            raise PermissionDenied("Песню из каталога удалить нельзя")
        instance.delete()


def shared_payload(song):
    return {"title": song.title, "artist": song.artist, "key": song.key, "capo": song.capo, "bpm": song.bpm,
            "strum": song.strum.slug if song.strum else None, "chords": song.chords, "difficulty": song.difficulty,
            "language": song.language, "text": chordpro.strip_lyrics(song.text)}


class SharedSongView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        link = ShareLink.objects.select_related("song", "song__strum").filter(token=token).first()
        if not link:
            return Response({"detail": "Ссылка не найдена или песню удалили"}, status=status.HTTP_404_NOT_FOUND)
        return Response(shared_payload(link.song))


class CopySharedView(APIView):
    """«Добавить себе»: своя копия только с аккордами, сразу в «Хочу выучить»."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, token):
        from learning.models import UserSong

        link = ShareLink.objects.select_related("song", "song__strum").filter(token=token).first()
        if not link:
            return Response({"detail": "Ссылка не найдена или песню удалили"}, status=status.HTTP_404_NOT_FOUND)
        src = link.song
        song = Song.objects.filter(owner=request.user, title=src.title, artist=src.artist).first()
        created = song is None
        if created:
            song = Song.objects.create(owner=request.user, title=src.title, artist=src.artist, key=src.key, capo=src.capo, bpm=src.bpm,
                                       strum=src.strum, language=src.language, text=chordpro.strip_lyrics(src.text))
        UserSong.objects.get_or_create(user=request.user, song=song)
        return Response({"id": song.id}, status=201 if created else 200)
