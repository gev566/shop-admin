import { createServer, localStorageBackend, type ServerRequest } from './server'

// HTTP-клиент приложения. Хранилища вызывают только его: api.get('/api/products') и т. д.
// Сейчас запросы уходят в учебный сервер в браузере (с задержкой, как у настоящей сети).
// Чтобы подключить настоящий бэкенд, достаточно заменить send() на fetch().

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

let server: ReturnType<typeof createServer> | null = null
const getServer = () => (server ??= createServer(localStorageBackend))

// Задержка сети. Можно отключить (например, в тестах) через setLatency(0).
let latency: [number, number] = [150, 400]
export function setLatency(min: number, max = min) {
  latency = [min, max]
}
const wait = () => {
  const [min, max] = latency
  const ms = min + Math.random() * (max - min)
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve()
}

async function send<T>(method: ServerRequest['method'], path: string, body?: unknown): Promise<T> {
  await wait()
  // Тело гоняется через JSON туда и обратно — как при настоящем запросе.
  // Так хранилище не получит ссылку на объект сервера и не изменит его в обход API.
  const response = getServer().handle({ method, path, body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)) })
  const data = response.body === null ? null : JSON.parse(JSON.stringify(response.body))
  if (response.status >= 400) {
    const { message, errors } = (data ?? {}) as { message?: string; errors?: Record<string, string> }
    throw new ApiError(response.status, message ?? `Ошибка ${response.status}`, errors)
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => send<T>('GET', path),
  post: <T>(path: string, body?: unknown) => send<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => send<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => send<T>('PATCH', path, body),
  delete: (path: string) => send<null>('DELETE', path),
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Что-то пошло не так'
}
