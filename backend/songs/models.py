from django.conf import settings
from django.db import models

from . import chordpro


class Chord(models.Model):
    name = models.CharField(max_length=16, unique=True)
    shape = models.CharField(max_length=6, help_text="Лады по струнам от 6-й к 1-й, x — не играть: x02210")
    is_barre = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]

    def __str__(self):
        return self.name


class ChordSubstitution(models.Model):
    """Чем заменить аккорд с баре: F → Fmaj7."""
    chord = models.CharField(max_length=16, unique=True)
    replacement = models.CharField(max_length=16)
    note = models.CharField(max_length=200, blank=True)

    def __str__(self):
        return f"{self.chord} → {self.replacement}"


class StrumPattern(models.Model):
    class Kind(models.TextChoices):
        STRUM = "strum", "Бой"
        PICK = "pick", "Перебор"

    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=60)
    kind = models.CharField(max_length=5, choices=Kind.choices, default=Kind.STRUM)
    meter = models.CharField(max_length=5, default="4/4")
    steps = models.CharField(max_length=16, help_text="По восьмым: D вниз, U вверх, X глушение, B бас, - пауза, 1-3 струны")
    default_bpm = models.PositiveSmallIntegerField(default=70)
    level = models.CharField(max_length=60, blank=True)
    how = models.TextField(blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]

    def __str__(self):
        return self.name


class Song(models.Model):
    class Lang(models.TextChoices):
        KY = "ky", "Кыргызча"
        KK = "kk", "Қазақша"
        RU = "ru", "Русский"
        EN = "en", "Английский"
        OTHER = "other", "Другой"

    class Level(models.TextChoices):
        EASY = "easy", "легко"
        MEDIUM = "medium", "средне"
        HARD = "hard", "сложно"

    class StrumSource(models.TextChoices):
        SOURCE = "source", "из источника"
        SUGGESTED = "suggested", "предложен"
        VERIFIED = "verified", "проверено мной"

    title = models.CharField(max_length=200)
    artist = models.CharField(max_length=200, blank=True)
    language = models.CharField(max_length=5, choices=Lang.choices, default=Lang.RU)
    key = models.CharField(max_length=8, blank=True)
    capo = models.PositiveSmallIntegerField(default=0)
    bpm = models.PositiveSmallIntegerField(null=True, blank=True)
    strum = models.ForeignKey(StrumPattern, null=True, blank=True, on_delete=models.SET_NULL)
    strum_source = models.CharField(max_length=10, choices=StrumSource.choices, default=StrumSource.SUGGESTED)
    # В общем каталоге текста нет (авторские права): только аккорды по частям. Полный текст — в личных песнях.
    text = models.TextField(blank=True, help_text="ChordPro: [Am]слово, строка «# Припев» — подпись части")
    chords = models.JSONField(default=list, blank=True, editable=False)
    has_barre = models.BooleanField(default=False, editable=False)
    barre_free_with_subs = models.BooleanField(default=True, editable=False)
    level = models.CharField(max_length=6, choices=Level.choices, default=Level.EASY)
    is_popular = models.BooleanField(default=False)
    difficulty = models.PositiveSmallIntegerField(default=1, editable=False, help_text="1–5, считается по аккордам")
    source_url = models.URLField(blank=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="own_songs",
                              help_text="Пусто — общий каталог")
    search_index = models.CharField(max_length=420, blank=True, editable=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return f"{self.title} — {self.artist}" if self.artist else self.title

    def save(self, *args, **kwargs):
        self.chords = chordpro.chords_in(self.text)
        if not self.key and self.chords:
            self.key = self.chords[0]
        self.has_barre = chordpro.needs_barre(self.chords)
        self.barre_free_with_subs = not chordpro.needs_barre(self.chords, with_subs=True)
        self.search_index = search_text(f"{self.title} {self.artist}")
        self.difficulty = chordpro.difficulty(self.text)
        super().save(*args, **kwargs)


FOLD = str.maketrans({"ң": "н", "ө": "о", "ү": "у", "ё": "е", "ә": "а", "ғ": "г", "қ": "к", "ұ": "у", "һ": "х", "і": "и"})


def search_text(s: str) -> str:
    """Поиск без кыргызской и казахской раскладки: «кок» находит «Көк», «козим» находит «Көзім»."""
    return (s or "").lower().translate(FOLD)


def new_token() -> str:
    import secrets
    return secrets.token_urlsafe(9)


class ShareLink(models.Model):
    """Ссылка «поделиться»: открывает песню без входа, но только аккорды и бой — без текста."""
    token = models.CharField(max_length=16, unique=True, default=new_token)
    song = models.ForeignKey(Song, on_delete=models.CASCADE, related_name="share_links")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["song", "created_by"], name="one_link_per_song_and_user")]
