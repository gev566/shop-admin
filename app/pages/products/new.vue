<script setup lang="ts">
import { errorMessage } from '~/api/client'
import { draftToProduct, type ProductDraft } from '~/utils/validation'

useHead({ title: 'Новый товар — Shop Admin' })

const store = useProductsStore()
const { show } = useToast()

const saving = ref(false)

async function save(draft: ProductDraft) {
  saving.value = true
  try {
    const product = await store.add(draftToProduct(draft))
    show(`Товар «${product.name}» добавлен`)
    await navigateTo('/products')
  } catch (error) {
    show(errorMessage(error))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="Новый товар" subtitle="Заполните поля — ошибки подсветятся сразу" />
    <ProductForm :existing="store.items" :categories="store.categories" :busy="saving" @submit="save" />
  </div>
</template>
