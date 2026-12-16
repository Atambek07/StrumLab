<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import SegControl from '../components/SegControl.vue'
import { toast } from '../lib/toast'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

const router = useRouter(), auth = useAuth()
const mode = ref('login'), username = ref(''), password = ref(''), error = ref(''), busy = ref(false)
async function submit() {
  error.value = ''; busy.value = true
  try {
    await (mode.value === 'login' ? auth.login(username.value.trim(), password.value) : auth.register(username.value.trim(), password.value))
    await Promise.all([useLibrary().load(), useProgress().syncFromServer()])
    toast(mode.value === 'login' ? 'С возвращением!' : 'Аккаунт создан')
    router.back()
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <section class="view sheet">
    <div class="panel">
      <div class="grab" />
      <form class="body" @submit.prevent="submit">
        <div class="appbar"><button type="button" class="txt-btn tap" style="color:var(--mute)" @click="router.back()">Отмена</button><div class="t" style="text-align:center"><h1 style="font-size:16px">StrumLab</h1></div><span style="width:60px" /></div>
        <SegControl v-model="mode" :options="[{ value: 'login', label: 'Вход' }, { value: 'register', label: 'Новый аккаунт' }]" label="Вход или регистрация" />
        <div v-if="error" class="err-box">{{ error }}</div>
        <div class="fld"><label for="u">Логин</label><input id="u" v-model="username" class="inp" autocomplete="username" autocapitalize="none" required /></div>
        <div class="fld"><label for="p">Пароль</label><input id="p" v-model="password" class="inp" type="password" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" required /></div>
        <p class="prose">{{ mode === 'register' ? 'Минимум 8 символов, не только цифры. Свои тексты песен видишь только ты.' : 'Песни и прогресс синхронизируются между устройствами.' }}</p>
        <button class="cta tap" type="submit" :disabled="busy" style="margin:4px 0 0">{{ busy ? '…' : mode === 'login' ? 'Войти' : 'Создать аккаунт' }}</button>
      </form>
    </div>
  </section>
</template>
