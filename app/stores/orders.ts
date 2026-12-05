import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '~/api/client'
import type { Customer, Order, OrderStatus } from '~/types'

// Заказы и клиенты из REST API: GET /api/orders, GET /api/customers,
// PATCH /api/orders/:id/status — смена статуса (сервер проверяет, разрешён ли переход).
export const useOrdersStore = defineStore('orders', () => {
  const items = ref<Order[]>([])
  const customers = ref<Customer[]>([])

  // Map по id — чтобы быстро находить клиента для каждой строки таблицы
  const customersById = computed(() => new Map(customers.value.map((customer) => [customer.id, customer])))

  // Новые заказы сверху
  const sorted = computed(() => [...items.value].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))

  async function fetchAll(): Promise<void> {
    const [orders, list] = await Promise.all([api.get<Order[]>('/api/orders'), api.get<Customer[]>('/api/customers')])
    items.value = orders
    customers.value = list
  }

  function byId(id: number): Order | undefined {
    return items.value.find((order) => order.id === id)
  }

  async function changeStatus(id: number, status: OrderStatus): Promise<Order> {
    const order = await api.patch<Order>(`/api/orders/${id}/status`, { status })
    items.value = items.value.map((item) => (item.id === id ? order : item))
    return order
  }

  return { items, customers, customersById, sorted, fetchAll, byId, changeStatus }
})
