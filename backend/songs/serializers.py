from rest_framework import serializers

from . import chordpro
from .models import Chord, ChordSubstitution, Song, StrumPattern


class ChordSerializer(serializers.ModelSerializer):
    class Meta:
        model = Chord
        fields = ["id", "name", "shape", "is_barre"]


class SubstitutionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChordSubstitution
        fields = ["chord", "replacement", "note"]


class StrumSerializer(serializers.ModelSerializer):
    class Meta:
        model = StrumPattern
        fields = ["slug", "name", "kind", "meter", "steps", "default_bpm", "level", "how"]


class SongListSerializer(serializers.ModelSerializer):
    strum = serializers.SlugRelatedField(slug_field="slug", queryset=StrumPattern.objects.all(), allow_null=True, required=False)
    is_own = serializers.SerializerMethodField()
    my_status = serializers.SerializerMethodField()

    class Meta:
        model = Song
        fields = ["id", "title", "artist", "language", "key", "capo", "bpm", "strum", "chords", "has_barre",
                  "barre_free_with_subs", "level", "difficulty", "is_popular", "is_own", "my_status", "updated_at"]
        read_only_fields = ["chords", "has_barre", "barre_free_with_subs", "difficulty", "is_popular", "updated_at"]

    def _user(self):
        req = self.context.get("request")
        return req.user if req and req.user.is_authenticated else None

    def get_is_own(self, obj):
        user = self._user()
        return bool(user and obj.owner_id == user.id)

    def get_my_status(self, obj):
        return self.context.get("statuses", {}).get(obj.id)


class SongDetailSerializer(SongListSerializer):
    raw = serializers.CharField(write_only=True, required=False, allow_blank=True,
                                help_text="Текст как скопирован с сайта: аккорды над словами разберутся сами")

    class Meta(SongListSerializer.Meta):
        fields = SongListSerializer.Meta.fields + ["text", "raw", "source_url", "strum_source"]

    def validate(self, attrs):
        raw = attrs.pop("raw", None)
        if raw is not None and raw.strip():
            attrs["text"] = chordpro.to_chordpro(raw)
        if self.instance is None and not chordpro.chords_in(attrs.get("text", "")):
            raise serializers.ValidationError({"raw": "Не нашёл ни одного аккорда. Вставь текст с аккордами над словами или [Am] в строке."})
        return attrs
