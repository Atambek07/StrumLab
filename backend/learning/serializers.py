from rest_framework import serializers

from songs.models import Song
from songs.serializers import SongListSerializer

from .models import Progress, UserSong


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
        fields = ["road", "lessons", "best", "streak_days", "last_active", "settings", "updated_at"]
        read_only_fields = ["streak_days", "last_active", "updated_at"]

    def validate_road(self, v):
        if not isinstance(v, list) or not all(isinstance(x, str) and len(x) <= 40 for x in v) or len(v) > 200:
            raise serializers.ValidationError("Список идентификаторов пунктов")
        return v

    validate_lessons = validate_road

    def validate_best(self, v):
        if not isinstance(v, dict) or len(v) > 100 or not all(isinstance(n, int) and 0 <= n <= 500 for n in v.values()):
            raise serializers.ValidationError("Рекорды: пара аккордов → число смен")
        return v
