from django.contrib import admin

from .models import Chord, ChordSubstitution, Song, StrumPattern


@admin.register(Chord)
class ChordAdmin(admin.ModelAdmin):
    list_display = ("name", "shape", "is_barre", "order")
    list_editable = ("order",)
    list_filter = ("is_barre",)


@admin.register(ChordSubstitution)
class ChordSubstitutionAdmin(admin.ModelAdmin):
    list_display = ("chord", "replacement", "note")


@admin.register(StrumPattern)
class StrumPatternAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "meter", "steps", "default_bpm", "order")
    list_editable = ("order",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Song)
class SongAdmin(admin.ModelAdmin):
    list_display = ("title", "artist", "language", "key", "has_barre", "is_popular", "owner")
    list_filter = ("language", "has_barre", "is_popular", "level")
    search_fields = ("title", "artist")
    readonly_fields = ("chords", "has_barre", "barre_free_with_subs")
