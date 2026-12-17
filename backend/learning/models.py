from django.conf import settings
from django.db import models

from songs.models import Chord, Song


class UserSong(models.Model):
    class Status(models.TextChoices):
        WANT = "want", "Хочу выучить"
        LEARN = "learn", "Учу"
        KNOW = "know", "Умею"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="songs")
    song = models.ForeignKey(Song, on_delete=models.CASCADE, related_name="user_songs")
    status = models.CharField(max_length=5, choices=Status.choices, default=Status.WANT)
    transpose = models.SmallIntegerField(default=0)
    capo = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Пусто — как в песне")
    notes = models.TextField(blank=True)
    difficulty = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Своя оценка 1–5")
    chords_verified = models.BooleanField(default=False)
    strum_verified = models.BooleanField(default=False)
    last_opened = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "song"], name="unique_user_song")]
        ordering = ["-updated_at"]


class UserChord(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="known_chords")
    chord = models.ForeignKey(Chord, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "chord"], name="unique_user_chord")]


class Progress(models.Model):
    """Путь ученика: пройденные пункты дороги и уроки, рекорды тренажёра, серия дней."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="progress")
    road = models.JSONField(default=list, blank=True)
    lessons = models.JSONField(default=list, blank=True)
    best = models.JSONField(default=dict, blank=True)
    streak_days = models.PositiveIntegerField(default=0)
    practice = models.JSONField(default=dict, blank=True, help_text="Секунды занятий по дням: {\"2026-12-17\": 900}")
    trainer_log = models.JSONField(default=list, blank=True, help_text="Результаты тренажёра: [[дата, пара, смен]]")
    last_active = models.DateField(null=True, blank=True)
    settings = models.JSONField(default=dict, blank=True, help_text="Тема, размер шрифта, нотация H/B, замены")
    updated_at = models.DateTimeField(auto_now=True)


class Setlist(models.Model):
    """Песни подряд для посиделок: порядок — список id в song_ids."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="setlists")
    name = models.CharField(max_length=100)
    song_ids = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.name
