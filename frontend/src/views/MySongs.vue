<script>
import { ref as keepRef } from 'vue'
// «Могу сыграть» и прокрутка списка не сбрасываются, когда вернулся из песни.
const kept = { canPlayOnly: keepRef(false), top: 0 }
</script>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Icon from '../components/Icon.vue'
import SegControl from '../components/SegControl.vue'
import SongCard from '../components/SongCard.vue'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'
import { showName, substitute, transpose } from '../lib/chords'
import { backupAge, needsBackup, saveBackup } from '../lib/backup'
import { LOCAL } from '../lib/api'
import { toast } from '../lib/toast'

const auth = useAuth(), lib = useLibrary(), p = useProgress()
const status = ref(sessionStorage.getItem('st') || 'learn')
const opts = computed(() => [['learn', 'Учу'], ['know', 'Умею'], ['want', 'Хочу']].map(([value, label]) => ({ value, label, count: lib.counts[value] })))
const sort = computed(() => p.settings.sort || 'recent')
const canPlayOnly = kept.canPlayOnly, listEl = ref(null)
onMounted(() => nextTick(() => { if (listEl.value) listEl.value.scrollTop = kept.top }))
onBeforeUnmount(() => { kept.top = listEl.value?.scrollTop || 0 })
const canPlay = (m) => m.song.chords.every((c) => p.known.includes(p.settings.subs ? substitute(c) : c))
const SORTS = { recent: (a, b) => (b.last_opened || b.updated_at).localeCompare(a.last_opened || a.updated_at), title: (a, b) => a.song.title.localeCompare(b.song.title, 'ru'),
  difficulty: (a, b) => (a.difficulty || a.song.difficulty) - (b.difficulty || b.song.difficulty) }
const list = computed(() => lib.byStatus(status.value).filter((m) => !canPlayOnly.value || canPlay(m)).sort(SORTS[sort.value]))
function pick(v) { status.value = v; sessionStorage.setItem('st', v) }
// Песни хранятся только на телефоне: без копии удаление приложения стирает всё.
const remind = ref(LOCAL && needsBackup(lib.my.length > 0)), saving = ref(false)
async function backupNow() {
  saving.value = true
  try { toast(`Копия сохранена: ${await saveBackup()}`); remind.value = false } catch (e) { toast('Не сохранилось: ' + e.message) } finally { saving.value = false }
}
// «Мой репертуар»: песни, которые играешь наизусть (уровень 4–5). Цель растёт: 5 → 10 → 20 → 40.
const repertoire = computed(() => lib.my.filter((m) => (p.settings.memo?.[m.song.id] || 1) >= 4))
const goal = computed(() => [5, 10, 20, 40].find((g) => g > repertoire.value.length) || repertoire.value.length)
const EMPTY = { learn: 'Ничего не учишь. Отметь песню «Учу» на её странице.', know: 'Здесь будут песни, которые играешь уверенно.', want: 'Найди песню в поиске или нажми «+».' }
</script>

<template>
  <section class="view tabbed">
    <div class="body">
      <div class="appbar"><h1>Мои песни</h1><router-link v-if="auth.user" to="/sets" class="ib fill tap" aria-label="Сет-листы"><Icon name="list" /></router-link><router-link to="/settings" class="ib fill tap" aria-label="Настройки"><svg><use href="#i-gear" /></svg></router-link></div>
      <router-link to="/search" class="search tap"><Icon name="search" />Название, исполнитель или строчка</router-link>
      <template v-if="auth.user">
        <SegControl :options="opts" :model-value="status" label="Статус" @update:model-value="pick" />
        <div class="chips" aria-label="Сортировка и фильтр">
          <button v-for="[k, t] in [['recent', 'Недавние'], ['title', 'А–Я'], ['difficulty', 'Сложность']]" :key="k" class="chip tap" :class="{ on: sort === k }" :aria-pressed="sort === k" @click="p.setSetting('sort', k)">{{ t }}</button>
          <button class="chip ok tap" :class="{ on: canPlayOnly }" :aria-pressed="canPlayOnly" @click="canPlayOnly = !canPlayOnly">Могу сыграть</button>
        </div>
        <div v-if="lib.error" class="err-box">{{ lib.error }} <button class="txt-btn" @click="lib.load()">Повторить</button></div>
        <div v-if="remind && lib.my.length" class="backup-note" role="status">
          <span>{{ backupAge() == null ? 'Резервной копии ещё нет.' : `Копии ${backupAge()} дн.` }} Если удалить приложение, песни пропадут.</span>
          <button class="ghost-btn tap" :disabled="saving" @click="backupNow">{{ saving ? '…' : 'Сохранить' }}</button>
        </div>
        <router-link v-if="lib.loaded && lib.my.length" to="/cheat" class="rep tap" :aria-label="`Мой репертуар наизусть: ${repertoire.length} из ${goal}. Открыть шпаргалку`">
          <div><b>Наизусть: {{ repertoire.length }} из {{ goal }}</b><small>{{ repertoire.length ? 'Шпаргалка для гостей — схемы твоих песен' : 'Сыграй песню без подсказок в режиме игры — уровень растёт' }}</small></div>
          <span class="rep-bar" aria-hidden="true"><i :style="{ width: Math.min(100, (repertoire.length / goal) * 100) + '%' }" /></span>
        </router-link>
        <div ref="listEl" class="list">
          <router-link v-for="(m, i) in list" :key="m.id" :to="`/song/${m.song.id}`" class="card tap" :style="{ animationDelay: i * 35 + 'ms' }">
            <SongCard :song="m.song" :rating="m.difficulty" />
            <div class="key">{{ showName(transpose(m.song.key || '?', m.transpose), p.settings.h) }}</div>
          </router-link>
          <div v-if="lib.loaded && !list.length" class="empty"><b>Пока пусто</b>{{ canPlayOnly ? 'Нет песен только из аккордов, которые ты умеешь. Отметь аккорды в «Учёба → Аккорды».' : EMPTY[status] }}
            <router-link v-if="LOCAL && !lib.my.length" to="/import" class="chk-link tap" style="margin-top:10px">Переустановил приложение? Восстанови копию</router-link></div>
          <div v-if="lib.loading && !lib.loaded" class="empty">Загружаю песни…</div>
        </div>
      </template>
      <div v-else-if="auth.ready" class="empty">
        <b>Войди, чтобы собрать свой песенник</b>Песни, статусы и прогресс будут видны с любого устройства. Каталог, бои и уроки работают и без входа.
        <router-link to="/login" class="cta tap">Войти или создать аккаунт</router-link>
      </div>
    </div>
    <router-link :to="auth.user ? '/add' : '/login'" class="fab tap" aria-label="Добавить песню"><Icon name="plus" /></router-link>
  </section>
</template>
