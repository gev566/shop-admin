import { createDemoCustomers } from '~/data/customers'
import { createDemoOrders } from '~/data/orders'
import { createDemoProducts } from '~/data/products'
import type { Customer, Order, OrderStatus, Product } from '~/types'
import { ORDER_STATUSES, canTransition, withStatus } from '~/utils/orders'
import { draftFromProduct, validateProduct } from '~/utils/validation'

// Учебный REST-сервер, который работает прямо в браузере.
// У проекта нет настоящего бэкенда (он лежит на GitHub Pages), поэтому сервер
// имитирует API: принимает метод, путь и JSON-тело, отвечает статусом и JSON.
// Клиент и хранилища общаются с ним только через HTTP-подобные запросы,
// так что для перехода на настоящий бэкенд достаточно заменить api/client.ts.

export interface Database {
  products: Product[]
  orders: Order[]
  customers: Customer[]
}

export interface ServerRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  body?: unknown
}

export interface ServerResponse {
  status: number
  body: unknown
}

// Где сервер хранит данные. В браузере — localStorage, в тестах — память.
export interface Storage {
  read(): Database | null
  write(db: Database): void
}

export function seedDatabase(today: Date): Database {
  const products = createDemoProducts()
  const customers = createDemoCustomers(today)
  return { products, customers, orders: createDemoOrders(products, customers, today) }
}

const json = (status: number, body: unknown): ServerResponse => ({ status, body })
const notFound = (what: string) => json(404, { message: `${what} не найден` })

function isProductInput(value: unknown): value is Omit<Product, 'id'> {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.name === 'string' &&
    typeof v.sku === 'string' &&
    typeof v.category === 'string' &&
    typeof v.price === 'number' &&
    typeof v.stock === 'number' &&
    (v.status === 'active' || v.status === 'draft' || v.status === 'archived')
  )
}

export function createServer(storage: Storage, now: () => Date = () => new Date()) {
  let db: Database = storage.read() ?? seedDatabase(now())

  const save = () => storage.write(db)

  // Сервер не доверяет клиенту: товар проверяется теми же правилами, что и форма
  function checkProduct(input: unknown, currentId?: number): ServerResponse | null {
    if (!isProductInput(input)) return json(400, { message: 'Неверный формат данных товара' })
    const errors = validateProduct(draftFromProduct({ ...input, id: currentId ?? 0 }), db.products, currentId)
    if (Object.keys(errors).length) return json(422, { message: 'Проверьте поля товара', errors })
    return null
  }

  function handle(request: ServerRequest): ServerResponse {
    const parts = request.path.replace(/^\/api\//, '').split('/').filter(Boolean)
    const [resource, rawId, action] = parts

    // ----- Сброс демо-данных -----
    if (resource === 'demo' && rawId === 'reset' && request.method === 'POST') {
      db = seedDatabase(now())
      save()
      return json(200, { ok: true })
    }

    const id = rawId === undefined ? undefined : Number(rawId)
    if (rawId !== undefined && !Number.isInteger(id)) return json(400, { message: 'Неверный id' })

    // ----- Товары -----
    if (resource === 'products') {
      if (id === undefined && request.method === 'GET') return json(200, db.products)

      if (id === undefined && request.method === 'POST') {
        const error = checkProduct(request.body)
        if (error) return error
        const input = request.body as Omit<Product, 'id'>
        const product: Product = { ...input, id: Math.max(0, ...db.products.map((p) => p.id)) + 1 }
        db.products = [...db.products, product]
        save()
        return json(201, product)
      }

      if (id !== undefined) {
        const index = db.products.findIndex((p) => p.id === id)
        if (index === -1) return notFound('Товар')
        if (request.method === 'GET') return json(200, db.products[index])
        if (request.method === 'PUT') {
          const error = checkProduct(request.body, id)
          if (error) return error
          const product: Product = { ...(request.body as Omit<Product, 'id'>), id }
          db.products = db.products.map((p) => (p.id === id ? product : p))
          save()
          return json(200, product)
        }
        if (request.method === 'DELETE') {
          db.products = db.products.filter((p) => p.id !== id)
          save()
          return json(204, null)
        }
      }
    }

    // ----- Заказы -----
    if (resource === 'orders') {
      if (id === undefined && request.method === 'GET') return json(200, db.orders)
      if (id !== undefined) {
        const order = db.orders.find((o) => o.id === id)
        if (!order) return notFound('Заказ')
        if (!action && request.method === 'GET') return json(200, order)
        if (action === 'status' && request.method === 'PATCH') {
          const status = (request.body as { status?: unknown } | undefined)?.status
          if (typeof status !== 'string' || !ORDER_STATUSES.includes(status as OrderStatus)) {
            return json(400, { message: 'Неизвестный статус' })
          }
          if (!canTransition(order.status, status as OrderStatus)) {
            return json(409, { message: 'Такой переход статуса запрещён' })
          }
          const updated = withStatus(order, status as OrderStatus, now())
          db.orders = db.orders.map((o) => (o.id === id ? updated : o))
          save()
          return json(200, updated)
        }
      }
    }

    // ----- Клиенты (только чтение) -----
    if (resource === 'customers' && request.method === 'GET') {
      if (id === undefined) return json(200, db.customers)
      const customer = db.customers.find((c) => c.id === id)
      return customer ? json(200, customer) : notFound('Клиент')
    }

    return json(404, { message: `Нет такого маршрута: ${request.method} ${request.path}` })
  }

  return { handle }
}

// Хранилище сервера в localStorage браузера
export const localStorageBackend: Storage = {
  read() {
    try {
      const raw = localStorage.getItem('shop-admin:db')
      const parsed = raw ? (JSON.parse(raw) as Partial<Database>) : null
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders) && Array.isArray(parsed.customers)) {
        return parsed as Database
      }
    } catch {
      // битый JSON или нет доступа — начнём с демо-данных
    }
    return null
  },
  write(db) {
    try {
      localStorage.setItem('shop-admin:db', JSON.stringify(db))
    } catch {
      // без localStorage просто не сохраняем
    }
  },
}
