import { expect, test } from '@playwright/test'

// Rotas públicas (não dependem do banco). As telas autenticadas são verificadas contra o Supabase real.

test('página inicial do Clinova carrega sem erros e deixa claro que os pacientes são fictícios', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('pacientes que não existem')
  await expect(page.getByText(/Todos os pacientes são fictícios/).first()).toBeVisible()
  await expect(page).toHaveTitle(/Clinova/)
  expect(errors).toEqual([])
})

test('nenhum link público fica sem destino', async ({ page }) => {
  for (const path of ['/', '/entrar', '/cadastro', '/design', '/endereco-que-nao-existe']) {
    await page.goto(path)
    const hrefs = await page.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    for (const h of hrefs) expect(h, `link sem destino em ${path}`).toBeTruthy()
  }
})

test('cadastro alterna entre professor e estudante com os campos certos', async ({ page }) => {
  await page.goto('/cadastro?perfil=professor')
  await expect(page.getByLabel('Instituição')).toBeVisible()
  await expect(page.getByLabel('Código da turma')).toHaveCount(0)
  await page.getByText('Estudante', { exact: true }).click()
  await expect(page.getByLabel('Código da turma')).toBeVisible()
  await expect(page.getByLabel('Instituição')).toHaveCount(0)
})

test('código de turma inválido é recusado antes de chamar o servidor', async ({ page }) => {
  await page.goto('/cadastro?perfil=estudante')
  await page.getByLabel('Nome completo').fill('Teste')
  await page.getByLabel('E-mail').fill('teste@example.com')
  await page.getByLabel('Senha').fill('senha-segura-1')
  await page.getByLabel('Código da turma').fill('AB')
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('O código da turma tem 6 letras ou números.')).toBeVisible()
})

test('área do app exige login e volta para a rota pedida', async ({ page }) => {
  await page.goto('/app/dieta')
  await expect(page).toHaveURL(/\/entrar\?voltar=%2Fapp%2Fdieta/)
  await expect(page.getByRole('heading', { name: 'Entrar no Clinova' })).toBeVisible()
})

test('design system mostra tokens e o trilho dos meses responde', async ({ page }) => {
  await page.goto('/design')
  await expect(page.getByRole('heading', { name: 'Design system Clinova' })).toBeVisible()
  await expect(page.getByLabel('Mês 4 de 12')).toBeVisible()
  await page.getByRole('button', { name: 'Avançar mês' }).click()
  await expect(page.getByLabel('Mês 5 de 12')).toBeVisible()
})

test('PWA: manifesto e ícones publicados', async ({ request }) => {
  const m = await request.get('/manifest.webmanifest')
  expect(m.ok()).toBeTruthy()
  expect((await m.json()).short_name).toBe('Clinova')
  expect((await request.get('/icon-512.png')).ok()).toBeTruthy()
})

test('guia da Eva mostra os 10 estados e a biblioteca oficial carrega', async ({ page }) => {
  await page.goto('/design/eva')
  await expect(page.getByRole('heading', { name: 'Eva · guia de identidade' })).toBeVisible()
  for (const s of ['idle', 'greeting', 'thinking', 'explaining', 'happy', 'celebrating', 'warning', 'curious', 'sad', 'success']) {
    await expect(page.getByRole('button', { name: new RegExp(`\\b${s}\\b`) })).toBeVisible()
  }
  await page.getByRole('button', { name: /\bwarning\b/ }).click()
  await expect(page.locator('[data-eva-state="warning"]').first()).toBeVisible()
  const broken = await page.locator('img[src^="/eva/"]').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).naturalWidth).length)
  expect(broken).toBe(0)
})

test('link de e-mail já usado leva ao login com explicação e opção de nova senha', async ({ page }) => {
  await page.goto('/app#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
  await expect(page).toHaveURL(/\/entrar/)
  await expect(page.getByText('Este link de e-mail já foi usado ou expirou')).toBeVisible()
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click()
  await expect(page.getByRole('button', { name: 'Enviar link de nova senha' })).toBeVisible()
  await expect(page.getByLabel('Senha')).toHaveCount(0)
})
