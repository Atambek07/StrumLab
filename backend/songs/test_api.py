import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from songs.models import Song

pytestmark = pytest.mark.django_db


@pytest.fixture
def seeded():
    call_command("seed", verbosity=0)


@pytest.fixture
def user():
    return get_user_model().objects.create_user("atambek", password="Strong-pass-123")


@pytest.fixture
def client(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


def titles(resp):
    return {s["title"] for s in resp.data["results"]}


def test_catalog_is_public_and_filters(seeded):
    c = APIClient()
    from songs.models import Song

    assert c.get("/api/songs/?popular=1&limit=500").data["count"] == Song.objects.filter(owner=None).count() >= 120
    no_barre = titles(c.get("/api/songs/?no_barre=1&limit=500"))
    assert "Hallelujah" in no_barre  # F заменяется на Fmaj7
    assert "What's Up" in no_barre


def test_search_ignores_kyrgyz_letters(client):
    client.post("/api/songs/", {"title": "Көк асман", "artist": "Айбек", "raw": "Am  Dm\nВечер"}, format="json")
    assert titles(client.get("/api/songs/?q=кок")) == {"Көк асман"}
    assert titles(client.get("/api/songs/?q=КӨК")) == {"Көк асман"}


def test_create_parses_paste_and_adds_to_my_songs(client):
    r = client.post("/api/songs/", {"title": "Тоолор", "raw": "Припев:\nAm    F\nВечер над горой"}, format="json")
    assert r.status_code == 201, r.data
    assert r.data["text"] == "# Припев\n[Am]Вечер [F]над горой"
    assert r.data["chords"] == ["Am", "F"] and r.data["has_barre"] and r.data["barre_free_with_subs"]
    assert r.data["key"] == "Am"
    mine = client.get("/api/my/songs/").data
    assert [m["song"]["title"] for m in mine] == ["Тоолор"] and mine[0]["status"] == "want"


def test_create_without_chords_is_rejected(client):
    r = client.post("/api/songs/", {"title": "Пусто", "raw": "просто текст"}, format="json")
    assert r.status_code == 400 and "raw" in r.data


def test_owner_isolation(client, seeded):
    other = get_user_model().objects.create_user("other", password="Strong-pass-123")
    secret = Song.objects.create(title="Чужая", text="[Am]x", owner=other)
    assert client.get(f"/api/songs/{secret.id}/").status_code == 404
    assert client.patch(f"/api/songs/{secret.id}/", {"title": "x"}, format="json").status_code == 404
    assert client.post("/api/my/songs/", {"song_id": secret.id}, format="json").status_code == 400
    catalog = Song.objects.filter(owner=None).first()
    assert client.delete(f"/api/songs/{catalog.id}/").status_code == 403
    assert APIClient().post("/api/songs/", {"title": "x", "raw": "Am"}, format="json").status_code == 403


def test_status_upsert_and_list_status(client, seeded):
    song = Song.objects.get(title="Мотылёк")
    assert client.post("/api/my/songs/", {"song_id": song.id, "status": "learn"}, format="json").status_code == 201
    assert client.post("/api/my/songs/", {"song_id": song.id, "status": "know"}, format="json").status_code == 200
    r = client.get("/api/songs/?q=мотылек")  # без «ё»
    assert r.data["results"][0]["my_status"] == "know"


def test_my_chords_filter(client, seeded):
    client.put("/api/my/chords/", {"chords": ["Am", "C", "Dm", "G"]}, format="json")
    assert "What's Up" in titles(client.get("/api/songs/?my_chords=1"))
    assert "Алматы түні" not in titles(client.get("/api/songs/?my_chords=1"))  # нужен F


def test_progress_streak_and_validation(client):
    r = client.get("/api/my/progress/")
    assert r.data["streak_days"] == 1
    assert client.patch("/api/my/progress/", {"road": ["tune", "ch5"], "best": {"Am-Em": 31}}, format="json").status_code == 200
    assert client.patch("/api/my/progress/", {"best": {"Am-Em": "много"}}, format="json").status_code == 400
    assert client.get("/api/my/progress/").data["road"] == ["tune", "ch5"]


def test_register_login_logout():
    c = APIClient(enforce_csrf_checks=False)
    assert c.post("/api/auth/register/", {"username": "new", "password": "123"}, format="json").status_code == 400
    assert c.post("/api/auth/register/", {"username": "new", "password": "Gitara-2026!"}, format="json").status_code == 201
    assert c.get("/api/auth/me/").data["user"]["username"] == "new"
    c.post("/api/auth/logout/")
    assert c.get("/api/auth/me/").data["user"] is None
    assert c.post("/api/auth/login/", {"username": "new", "password": "wrong"}, format="json").status_code == 400


def test_export(client):
    client.post("/api/songs/", {"title": "Своя", "raw": "[Am]ля"}, format="json")
    r = client.get("/api/my/export/")
    assert r.status_code == 200 and r.data["own_songs"][0]["title"] == "Своя"
    assert "attachment" in r["Content-Disposition"]


def test_export_catalog(seeded, tmp_path):
    import json

    from django.core.management import call_command

    out = tmp_path / "catalog.json"
    call_command("export_catalog", out=str(out), verbosity=0)
    data = json.loads(out.read_text(encoding="utf-8"))
    assert len(data["strums"]) == 11 and len(data["songs"]) >= 120
    assert {"title", "text", "strum", "is_popular"} <= set(data["songs"][0])


def test_kyrgyz_catalog(seeded):
    from songs.models import Song

    ky = Song.objects.filter(language="ky", owner=None)
    assert ky.count() == 269
    assert ky.filter(artist="Эрлан Андашев").count() == 7 and ky.filter(artist="Мирбек Атабеков").count() == 23
    # только аккорды и подписи частей, без слов песни
    assert all(line.startswith("#") or not line.replace("[", " ").replace("]", " ").split() or all(t[:1] in "ABCDEFGH" for t in line.replace("[", " ").replace("]", " ").split())
               for s in ky for line in s.text.splitlines())
    assert all(s.source_url.startswith("https://") and s.chords for s in ky)
    assert titles(APIClient().get("/api/songs/?lang=ky&q=колдун")) == {"Көлдүн үстү"}  # без кыргызской раскладки


def test_hits_catalog_by_language(seeded):
    from songs.models import Song

    counts = {lang: Song.objects.filter(language=lang, owner=None).count() for lang in ("kk", "ru", "en")}
    assert counts["kk"] == 65 and counts["ru"] == 76 and counts["en"] == 46
    assert Song.objects.filter(owner=None, language="other").count() == 16  # Bella Ciao, Bésame mucho, Alors on danse…
    assert not Song.objects.filter(owner=None, strum=None).exists()
    assert all(s.source_url.startswith("https://") for s in Song.objects.filter(owner=None, language__in=["kk", "en"]))
    assert titles(APIClient().get("/api/songs/?lang=kk&q=козимнин")) == {"Көзімнің қарасы"}  # без казахской раскладки
    assert "Wonderwall" in titles(APIClient().get("/api/songs/?lang=en&q=wonder"))


def test_strum_from_source_pages(seeded):
    from songs.models import Song

    got = {s.title: (s.strum.slug, s.strum_source) for s in Song.objects.filter(owner=None, strum_source="source").select_related("strum")}
    assert got["Белгісіз жан"] == ("pick-8", "source") and got["Imagine"] == ("eight", "source") and len(got) == 48
    assert got["Прятки"] == ("eight", "source")  # «Рекомендуемый бой» со страницы mychords
    # остальные бои — предложение по ритму песни, а не «шестёрка» всем подряд
    sug = {s.title: s.strum.slug for s in Song.objects.filter(owner=None, strum_source="suggested").exclude(strum__slug="six").select_related("strum")}
    assert sug["Bamboleo"] == "six-mute" and sug["House of the Rising Sun"] == "pick-6" and len(sug) >= 45
    assert not Song.objects.filter(owner=None, title="Kosandra", strum__slug="waltz").exists()  # ложный вальс убран


def test_catalog_ids_are_stable_and_unique(seeded, tmp_path, monkeypatch):
    # Номер песни в офлайн-каталоге берётся из data/, а не из базы: на него ссылаются «Мои» на телефоне.
    import json
    from songs.management.commands import seed
    out = tmp_path / "c.json"
    call_command("export_catalog", out=str(out), verbosity=0)
    want = {(s["title"], s["artist"]): s["id"] for _, s in seed.catalog()}
    got = {(s["title"], s["artist"]): s["id"] for s in json.loads(out.read_text())["songs"]}
    assert got == want
    dup = tmp_path / "dup.json"
    dup.write_text('[{"id":1,"title":"A"},{"id":1,"title":"B"}]')
    monkeypatch.setattr(seed, "CATALOG", {"dup.json": Song.Lang.RU})
    monkeypatch.setattr(seed, "DATA", tmp_path)
    with pytest.raises(seed.CommandError):
        seed.catalog()


def test_export_has_original_check(seeded, tmp_path):
    import json
    out = tmp_path / "c.json"
    call_command("export_catalog", out=str(out), verbosity=0)
    songs = json.loads(out.read_text())["songs"]
    assert all("orig_shift" in s and isinstance(s["chords_doubt"], bool) for s in songs)
    assert any(s["orig_shift"] for s in songs) and any(s["chords_doubt"] for s in songs)
