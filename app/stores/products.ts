import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '~/api/client'
import type { Product } from '~/types'
import { LOW_STOCK } from '~/utils/table'

// Хранилище товаров (Pinia, setup-синтаксис). Данные приходят из REST API:
// GET /api/products, POST /api/products, PUT и DELETE /api/products/:id.
// Хранилище обновляется только после успешного ответа сервера.
export const useProductsStore = defineStore('products', () => {
  const items = ref<Product[]>([])

  const categories = computed(() => [...new Set(items.value.map((product) => product.category))].sort())
  const lowStockCount = computed(() => items.value.filter((product) => product.status === 'active' && product.stock < LOW_STOCK).length)

  async function fetchAll(): Promise<void> {
    items.value = await api.get<Product[]>('/api/products')
  }

  function byId(id: number): Product | undefined {
    return items.value.find((product) => product.id === id)
  }

  async function add(data: Omit<Product, 'id'>): Promise<Product> {
    const product = await api.post<Product>('/api/products', data)
    items.value = [...items.value, product]
    return product
  }

  async function update(id: number, data: Omit<Product, 'id'>): Promise<Product> {
    const product = await api.put<Product>(`/api/products/${id}`, data)
    items.value = items.value.map((item) => (item.id === id ? product : item))
    return product
  }

  async function remove(id: number): Promise<void> {
    await api.delete(`/api/products/${id}`)
    items.value = items.value.filter((product) => product.id !== id)
  }

  return { items, categories, lowStockCount, fetchAll, byId, add, update, remove }
})
