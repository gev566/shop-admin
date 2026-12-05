import { api, errorMessage } from '~/api/client'

// Загрузка данных при открытии приложения: товары, заказы и клиенты одним заходом.
// Состояние общее (useState), поэтому макет и страницы видят одно и то же.
export function useAppData() {
  const status = useState<'idle' | 'loading' | 'ready' | 'error'>('app-data-status', () => 'idle')
  const error = useState('app-data-error', () => '')
  const products = useProductsStore()
  const orders = useOrdersStore()

  async function load() {
    status.value = 'loading'
    error.value = ''
    try {
      await Promise.all([products.fetchAll(), orders.fetchAll()])
      status.value = 'ready'
    } catch (e) {
      error.value = errorMessage(e)
      status.value = 'error'
    }
  }

  // Загрузить, если ещё не загружали (повторные вызовы ничего не делают)
  function ensureLoaded() {
    if (status.value === 'idle') return load()
  }

  // Вернуть исходные демо-данные на «сервере» и перечитать их
  async function resetDemo() {
    await api.post('/api/demo/reset')
    await load()
  }

  return { status, error, load, ensureLoaded, resetDemo }
}
