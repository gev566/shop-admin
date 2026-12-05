import { beforeEach, describe, expect, it } from 'vitest'
import { createServer, type Database, type Storage } from '../app/api/server'
import type { Order, Product } from '../app/types'

const today = new Date(2026, 10, 23, 12, 0)

// Хранилище в памяти вместо localStorage
function memoryStorage(): Storage & { saved: Database | null } {
  return {
    saved: null,
    read() {
      return this.saved
    },
    write(db) {
      this.saved = structuredClone(db)
    },
  }
}

const newProduct = (over: Partial<Omit<Product, 'id'>> = {}): Omit<Product, 'id'> => ({
  name: 'Тестовый товар',
  sku: 'TS-1001',
  category: 'Электроника',
  price: 15000,
  stock: 5,
  status: 'active',
  ...over,
})

describe('REST API учебного сервера', () => {
  let storage: ReturnType<typeof memoryStorage>
  let server: ReturnType<typeof createServer>

  beforeEach(() => {
    storage = memoryStorage()
    server = createServer(storage, () => today)
  })

  it('отдаёт демо-каталог, заказы и клиентов', () => {
    const products = server.handle({ method: 'GET', path: '/api/products' })
    const orders = server.handle({ method: 'GET', path: '/api/orders' })
    const customers = server.handle({ method: 'GET', path: '/api/customers' })
    expect(products.status).toBe(200)
    expect((products.body as Product[]).length).toBeGreaterThan(30)
    expect((orders.body as Order[]).length).toBe(90)
    expect(customers.status).toBe(200)
  })

  it('создаёт товар с новым id и отвечает 201', () => {
    const response = server.handle({ method: 'POST', path: '/api/products', body: newProduct() })
    expect(response.status).toBe(201)
    const created = response.body as Product
    const all = server.handle({ method: 'GET', path: '/api/products' }).body as Product[]
    expect(created.id).toBe(Math.max(...all.map((p) => p.id)))
    expect(storage.saved?.products.some((p) => p.sku === 'TS-1001')).toBe(true)
  })

  it('не принимает неверные данные: 400 на формат, 422 на правила', () => {
    expect(server.handle({ method: 'POST', path: '/api/products', body: { name: 'x' } }).status).toBe(400)
    const invalid = server.handle({ method: 'POST', path: '/api/products', body: newProduct({ sku: 'bad', price: 0 }) })
    expect(invalid.status).toBe(422)
    expect((invalid.body as { errors: Record<string, string> }).errors).toHaveProperty('sku')
    expect((invalid.body as { errors: Record<string, string> }).errors).toHaveProperty('price')
  })

  it('не даёт создать два товара с одним артикулом', () => {
    server.handle({ method: 'POST', path: '/api/products', body: newProduct() })
    const duplicate = server.handle({ method: 'POST', path: '/api/products', body: newProduct({ name: 'Другой товар' }) })
    expect(duplicate.status).toBe(422)
  })

  it('обновляет и удаляет товар, на чужой id отвечает 404', () => {
    const created = server.handle({ method: 'POST', path: '/api/products', body: newProduct() }).body as Product
    const updated = server.handle({ method: 'PUT', path: `/api/products/${created.id}`, body: newProduct({ price: 20000 }) })
    expect(updated.status).toBe(200)
    expect((updated.body as Product).price).toBe(20000)

    expect(server.handle({ method: 'DELETE', path: `/api/products/${created.id}` }).status).toBe(204)
    expect(server.handle({ method: 'GET', path: `/api/products/${created.id}` }).status).toBe(404)
    expect(server.handle({ method: 'PUT', path: '/api/products/99999', body: newProduct() }).status).toBe(404)
  })

  it('меняет статус заказа только по разрешённым шагам', () => {
    const orders = server.handle({ method: 'GET', path: '/api/orders' }).body as Order[]
    const fresh = orders.find((o) => o.status === 'new')!
    const paid = server.handle({ method: 'PATCH', path: `/api/orders/${fresh.id}/status`, body: { status: 'paid' } })
    expect(paid.status).toBe(200)
    expect((paid.body as Order).history.at(-1)).toEqual({ status: 'paid', at: today.toISOString() })

    // из «Оплачен» сразу в «Доставлен» нельзя
    const skip = server.handle({ method: 'PATCH', path: `/api/orders/${fresh.id}/status`, body: { status: 'delivered' } })
    expect(skip.status).toBe(409)
    expect(server.handle({ method: 'PATCH', path: `/api/orders/${fresh.id}/status`, body: { status: 'lost' } }).status).toBe(400)
  })

  it('сбрасывает демо-данные и знает только свои маршруты', () => {
    server.handle({ method: 'POST', path: '/api/products', body: newProduct() })
    server.handle({ method: 'POST', path: '/api/demo/reset' })
    const products = server.handle({ method: 'GET', path: '/api/products' }).body as Product[]
    expect(products.some((p) => p.sku === 'TS-1001')).toBe(false)
    expect(server.handle({ method: 'GET', path: '/api/unknown' }).status).toBe(404)
    expect(server.handle({ method: 'GET', path: '/api/products/abc' }).status).toBe(400)
  })

  it('продолжает с сохранёнными данными после перезапуска', () => {
    server.handle({ method: 'POST', path: '/api/products', body: newProduct() })
    const restarted = createServer(storage, () => today)
    const products = restarted.handle({ method: 'GET', path: '/api/products' }).body as Product[]
    expect(products.some((p) => p.sku === 'TS-1001')).toBe(true)
  })
})
