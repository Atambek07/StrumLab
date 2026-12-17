import re

from django.db.models import Q
from rest_framework import serializers

from songs.models import Song
from songs.serializers import SongListSerializer

from .models import Progress, Setlist, UserSong


DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class UserSongSerializer(serializers.ModelSerializer):
    song = SongListSerializer(read_only=True)
    song_id = serializers.PrimaryKeyRelatedField(source="song", queryset=Song.objects.all(), write_only=True)

    class Meta:
        model = UserSong
        fields = ["id", "song", "song_id", "status", "transpose", "capo", "notes", "difficulty", "chords_verified",
                  "strum_verified", "last_opened", "updated_at"]

    def validate_song_id(self, song):
        user = self.context["request"].user
        if song.owner_id not in (None, user.id):
            raise serializers.ValidationError("Нет такой песни")
        return song

    def validate_difficulty(self, v):
        if v is not None and not 1 <= v <= 5:
            raise serializers.ValidationError("Оценка от 1 до 5")
        return v

    def validate_transpose(self, v):
        if not -11 <= v <= 11:
            raise serializers.ValidationError("От −11 до 11 полутонов")
        return v


class ProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Progress
        fields = ["road", "lessons", "best", "practice", "trainer_log", "streak_days", "last_active", "settings", "updated_at"]
        read_only_fields = ["streak_days", "last_active", "updated_at"]

    def validate_road(self, v):
        if not isinstance(v, list) or not all(isinstance(x, str) and len(x) <= 40 for x in v) or len(v) > 200:
            raise serializers.ValidationError("Список идентификаторов пунктов")
        return v

    validate_lessons = validate_road

    def validate_practice(self, v):
        if not isinstance(v, dict) or len(v) > 800 or not all(
                isinstance(d, str) and DATE.match(d) and isinstance(s, int) and 0 <= s <= 86400 for d, s in v.items()):
            raise serializers.ValidationError("Занятия: дата ГГГГ-ММ-ДД → секунды за день")
        return v

    def validate_trainer_log(self, v):
        if not isinstance(v, list) or len(v) > 2000 or not all(
                isinstance(r, list) and len(r) == 3 and isinstance(r[0], str) and DATE.match(r[0]) and isinstance(r[1], str)
                and len(r[1]) <= 20 and isinstance(r[2], int) and 0 <= r[2] <= 500 for r in v):
            raise serializers.ValidationError("Журнал: [дата, пара, смен]")
        return v

    def validate_best(self, v):
        if not isinstance(v, dict) or len(v) > 100 or not all(isinstance(n, int) and 0 <= n <= 500 for n in v.values()):
            raise serializers.ValidationError("Рекорды: пара аккордов → число смен")
        return v


class SetlistSerializer(serializers.ModelSerializer):
    songs = serializers.SerializerMethodField()

    class Meta:
        model = Setlist
        fields = ["id", "name", "song_ids", "songs", "updated_at"]

    def validate_name(self, v):
        if not v.strip():
            raise serializers.ValidationError("Назови сет-лист")
        return v.strip()

    def validate_song_ids(self, v):
        if not isinstance(v, list) or len(v) > 100 or not all(isinstance(i, int) for i in v):
            raise serializers.ValidationError("Список id песен, не больше 100")
        user = self.context["request"].user
        allowed = set(Song.objects.filter(Q(owner__isnull=True) | Q(owner=user), id__in=v).values_list("id", flat=True))
        if set(v) - allowed:
            raise serializers.ValidationError("В сете есть недоступные песни")
        return v

    def get_songs(self, obj):
        # Песню могли удалить — из сета она просто пропадает.
        by_id = {s.id: s for s in Song.objects.filter(id__in=obj.song_ids)}
        return [{"id": i, "title": by_id[i].title, "artist": by_id[i].artist, "key": by_id[i].key} for i in obj.song_ids if i in by_id]
