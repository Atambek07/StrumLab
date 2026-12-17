from django.contrib import admin

from .models import Progress, Setlist, UserChord, UserSong


@admin.register(UserSong)
class UserSongAdmin(admin.ModelAdmin):
    list_display = ("user", "song", "status", "updated_at")
    list_filter = ("status",)


admin.site.register(UserChord)
admin.site.register(Progress)
admin.site.register(Setlist)
