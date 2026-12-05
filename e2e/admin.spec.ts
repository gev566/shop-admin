import { expect, test, type Page } from '@playwright/test'

// Каждый тест начинает с чистого браузера: демо-данные, роль администратора
async function open(page: Page, path = '/') {
  await page.goto(path)
  await expect(page.getByText('Загружаем данные…')).toBeHidden()
}

test('обзор показывает показатели и последние заказы', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Выручка').first()).toBeVisible()
  await expect(page.getByText(/A-\d+/).first()).toBeVisible()
})

test('новый товар: ошибки в форме, потом успешное сохранение', async ({ page }) => {
  await open(page, '/products/new')
  await page.getByRole('button', { name: 'Добавить товар' }).click()
  await expect(page.getByText('Введите название')).toBeVisible()

  await page.getByLabel('Название').fill('Тестовая лампа')
  await page.getByLabel('Артикул').fill('HM-9999')
  await page.getByLabel('Категория').fill('Дом')
  await page.getByLabel('Цена').fill('12000')
  await page.getByLabel('Остаток').fill('4')
  await page.getByRole('button', { name: 'Добавить товар' }).click()

  await expect(page).toHaveURL(/\/products$/)
  await expect(page.getByText('Товар «Тестовая лампа» добавлен')).toBeVisible()

  // После перезагрузки товар на месте — его сохранил «сервер»
  await page.reload()
  await expect(page.getByText('Загружаем данные…')).toBeHidden()
  await page.getByPlaceholder(/Поиск/).fill('HM-9999')
  await expect(page.getByText('Тестовая лампа')).toBeVisible()
})

test('заказ: смена статуса записывается в историю', async ({ page }) => {
  await open(page, '/orders?status=new')
  await page.getByRole('link', { name: /A-\d+/ }).first().click()
  await page.getByRole('button', { name: 'Отметить оплаченным' }).click()
  await expect(page.getByText('Статус: оплачен')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Отправить' })).toBeVisible()
})

test('менеджер не попадает в настройки и не может удалять товары', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('shop-admin:session', JSON.stringify({ role: 'manager', storeName: 'Shop Admin' }))
  })
  await open(page, '/settings')
  await expect(page.getByText('Этот раздел доступен только администратору')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  await open(page, '/products/1')
  await expect(page.getByRole('button', { name: 'Сохранить' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Удалить товар' })).toHaveCount(0)
})
