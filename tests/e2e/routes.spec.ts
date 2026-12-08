import { expect, test } from '@playwright/test'

test('a página inicial é o site real, sem dados de demonstração', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('alimentação saudável')
  await expect(page.getByText(/^Protótipo visual: todas/)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('fora do protótipo, todo botão ou link leva a algum lugar', async ({ page }) => {
  for (const path of ['/', '/endereco-que-nao-existe']) {
    await page.goto(path)
    await expect(page.locator('main button')).toHaveCount(0)
    const hrefs = await page.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    for (const h of hrefs) expect(h, `link sem destino em ${path}`).toBeTruthy()
  }
})

test('o protótipo fica em /prototipo, com o aviso de demonstração', async ({ page }) => {
  await page.goto('/prototipo')
  await expect(page.getByText(/^Protótipo visual: todas/)).toBeVisible()
  await page.getByRole('link', { name: 'Profissional', exact: true }).click()
  await expect(page).toHaveURL(/\/prototipo\/pro$/)
})

test('links diretos para telas internas do protótipo funcionam ao recarregar', async ({ page }) => {
  await page.goto('/prototipo/pro/planos')
  await expect(page.getByRole('heading', { name: /Plano alimentar/ })).toBeVisible()
})

test('endereço desconhecido mostra página não encontrada', async ({ page }) => {
  await page.goto('/endereco-que-nao-existe')
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
})

test('nada ultrapassa a largura da tela', async ({ page }) => {
  for (const path of ['/', '/prototipo', '/prototipo/app']) {
    await page.goto(path)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `rolagem horizontal em ${path}`).toBeLessThanOrEqual(1)
  }
})
