<script setup>
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import SegControl from '../components/SegControl.vue'
import { toast } from '../lib/toast'
import { LOCAL } from '../lib/api'
import { saveBackup } from '../lib/backup'
import { ref } from 'vue'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

const router = useRouter(), p = useProgress(), auth = useAuth(), lib = useLibrary()
function setTheme(v) {
  const go = () => p.setSetting('theme', v)
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go); else go()
}
const saving = ref(false)
async function backup() {
  saving.value = true
  try { toast(`Сохранено: ${await saveBackup()}`) } catch (e) { toast('Не сохранилось: ' + e.message) } finally { saving.value = false }
}
async function logout() {
  try { await auth.logout(); lib.reset(); p.unsync(); toast('Вышел из аккаунта'); router.replace('/') } catch (e) { toast(e.message) }
}
</script>
<template>
  <section class="view">
    <div class="body scroll" style="gap:10px">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><h1 style="font-size:20px">Настройки</h1></div>
      <div class="group"><h6>Вид</h6>
        <div class="it"><span>Тема</span><SegControl :model-value="p.settings.theme" :options="[{ value: 'dark', label: 'Тёмная' }, { value: 'light', label: 'Светлая' }]" label="Тема" @update:model-value="setTheme" /></div>
        <div class="it"><div class="aa"><small>A</small><input type="range" class="range" min="14" max="24" :value="p.settings.font" aria-label="Размер текста песни" :style="{ '--p': ((p.settings.font - 14) / 10) * 100 + '%' }" @input="p.setSetting('font', +$event.target.value)" /><b>A</b></div><em style="width:32px;text-align:right">{{ p.settings.font }}</em></div>
        <div class="it"><span class="lyr" style="flex:1"><span class="w"><b>Am</b>Так</span> будет выглядеть текст</span></div>
      </div>
      <div class="group"><h6>Аккорды</h6>
        <div class="it"><span>Нота Си</span><SegControl :model-value="p.settings.h" :options="[{ value: true, label: 'H' }, { value: false, label: 'B' }]" label="Нотация" @update:model-value="p.setSetting('h', $event)" /></div>
        <div class="it"><span>Замены для баре<br /><em style="font-size:12px">F → Fmaj7, Bm → Bm7, B → B7</em></span><button class="switch tap" role="switch" :aria-checked="p.settings.subs" aria-label="Замены для баре" @click="p.setSetting('subs', !p.settings.subs)" /></div>
      </div>
      <div class="group"><h6>Песни</h6>
        <button v-if="auth.user" class="it tap" :disabled="saving" @click="backup"><span>Резервная копия всех песен</span><em>{{ saving ? '…' : '.json' }}</em></button>
        <router-link v-if="auth.user" to="/import" class="it tap"><span>Импорт и вставка пачкой</span><em>файл или ChordPro</em></router-link>
        <router-link v-else to="/login" class="it tap"><span>Войти, чтобы сохранять песни</span><em>›</em></router-link>
      </div>
      <p v-if="LOCAL" class="prose">Всё хранится на этом телефоне. Делай резервную копию время от времени: если удалить приложение, песни пропадут.</p>
      <div v-if="auth.user && !LOCAL" class="group"><h6>Аккаунт</h6>
        <button class="it tap" @click="logout"><span>{{ auth.user.username }}</span><em style="color:var(--warn)">Выйти</em></button>
      </div>
    </div>
  </section>
</template>
