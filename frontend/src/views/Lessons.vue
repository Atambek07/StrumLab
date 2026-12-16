<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import SegControl from '../components/SegControl.vue'
import { LESSONS } from '../content/learning'
import { useProgress } from '../stores/progress'

const route = useRoute(), router = useRouter(), p = useProgress()
const kind = computed({ get: () => route.params.kind, set: (v) => router.replace(`/lessons/${v}`) })
const list = computed(() => Object.entries(LESSONS).filter(([, l]) => l.kind === kind.value))
</script>
<template>
  <section class="view">
    <div class="body">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><h1>{{ kind === 'theory' ? 'Теория' : 'Техника' }}</h1></div>
      <SegControl v-model="kind" :options="[{ value: 'tech', label: 'Техника' }, { value: 'theory', label: 'Теория' }]" label="Раздел" />
      <div class="list">
        <router-link v-for="([id, l], i) in list" :key="id" :to="`/lesson/${id}`" class="lrow tap" :class="{ done: p.lessons.includes(id) }" :style="{ animationDelay: i * 35 + 'ms' }">
          <span class="ico"><Icon :name="p.lessons.includes(id) ? 'check' : l.kind === 'tech' ? 'hand' : 'theory'" /></span>
          <span class="m"><b>{{ l.t }}</b><small>{{ l.sub }} · {{ l.min }} мин · {{ l.lvl }}</small></span><Icon name="chev" class="chev" />
        </router-link>
      </div>
    </div>
  </section>
</template>
