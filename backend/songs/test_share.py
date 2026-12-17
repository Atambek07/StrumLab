import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from learning.models import UserSong
from songs.models import Song

pytestmark = pytest.mark.django_db


def make_client(name):
    c = APIClient()
    c.force_authenticate(get_user_model().objects.create_user(name, password="Strong-pass-123"))
    return c


def test_share_hides_lyrics_and_copy_works():
    owner = make_client("owner")
    sid = owner.post("/api/songs/", {"title": "Апам", "raw": "Припев:\nAm    Dm\nАпа жан жаным"}, format="json").data["id"]
    token = owner.post(f"/api/songs/{sid}/share/").data["token"]
    assert owner.post(f"/api/songs/{sid}/share/").data["token"] == token  # одна ссылка на песню

    public = APIClient().get(f"/api/share/{token}/")
    assert public.status_code == 200 and public.data["text"] == "# Припев\n[Am] [Dm]"
    assert "жаным" not in str(public.data) and "owner" not in str(public.data)

    friend = make_client("friend")
    r = friend.post(f"/api/share/{token}/copy/")
    assert r.status_code == 201
    copy = Song.objects.get(id=r.data["id"])
    assert copy.owner.username == "friend" and "жаным" not in copy.text
    assert UserSong.objects.filter(user__username="friend", song=copy, status="want").exists()
    assert friend.post(f"/api/share/{token}/copy/").status_code == 200  # без дублей


def test_share_errors():
    assert APIClient().get("/api/share/nope/").status_code == 404
    owner = make_client("owner")
    other = make_client("other")
    sid = owner.post("/api/songs/", {"title": "Своя", "raw": "[Am]x"}, format="json").data["id"]
    assert other.post(f"/api/songs/{sid}/share/").status_code == 404  # чужой песней не поделиться
    assert APIClient().post(f"/api/songs/{sid}/share/").status_code == 403
