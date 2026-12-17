<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import SegControl from '../components/SegControl.vue'
import StrumRow from '../components/StrumRow.vue'
import { getStrums } from '../lib/cache'

const router = useRouter()
const all = ref([]), kind = ref('strum'), error = ref('')
const loading = ref(true)
const load = () => { error.value = ''; loading.value = true; getStrums().then((s) => (all.value = s)).catch((e) => (error.value = e.message)).finally(() => (loading.value = false)) }
load()
const opts = computed(() => [['strum', 'Бои'], ['pick', 'Переборы']].map(([value, label]) => ({ value, label, count: all.value.filter((s) => s.kind === value).length })))
</script>
<template>
  <section class="view">
    <div class="body">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><h1>Бои и переборы</h1></div>
      <SegControl v-model="kind" :options="opts" label="Вид" />
      <StateBox :loading="loading" :error="error" :retry="load" />
      <div class="list">
        <router-link v-for="(s, i) in all.filter((x) => x.kind === kind)" :key="s.slug" :to="`/strum/${s.slug}`" class="pc tap" :style="{ animationDelay: i * 35 + 'ms' }">
          <div class="h"><h4>{{ s.name }}</h4><small>{{ s.meter }} · {{ s.level }}</small></div><StrumRow :pattern="s.steps" compact />
        </router-link>
      </div>
    </div>
  </section>
</template>
