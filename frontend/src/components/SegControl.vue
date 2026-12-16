<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'

const props = defineProps({ options: { type: Array, required: true }, modelValue: [String, Boolean, Number], label: String })
const emit = defineEmits(['update:modelValue'])
const root = ref(null)
const ind = ref({ width: '0px', transform: 'translateX(0)', opacity: 0 })

function place() {
  const el = root.value?.querySelector('.on')
  ind.value = el ? { width: el.offsetWidth + 'px', transform: `translateX(${el.offsetLeft}px)`, opacity: 1 } : { ...ind.value, opacity: 0 }
}
onMounted(() => nextTick(place))
watch(() => [props.modelValue, props.options], () => nextTick(place), { deep: true })
</script>
<template>
  <div ref="root" class="seg js" role="radiogroup" :aria-label="label">
    <i class="ind" :style="ind" />
    <button v-for="o in options" :key="String(o.value)" type="button" role="radio" :aria-checked="o.value === modelValue"
      :class="{ on: o.value === modelValue }" @click="emit('update:modelValue', o.value)">
      {{ o.label }}<small v-if="o.count != null">{{ o.count }}</small>
    </button>
  </div>
</template>
