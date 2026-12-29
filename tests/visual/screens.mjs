// Capturas das telas autenticadas com o Supabase simulado no navegador (rede interceptada).
// Uso: node tests/visual/screens.mjs <fixtures.json> <saída>  (com `npm run preview` na porta 4173)
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'

const [fx, outDir = '/tmp/screens'] = process.argv.slice(2)
const d = JSON.parse(readFileSync(fx, 'utf8'))
const rp = JSON.parse(readFileSync(fx.replace('.json', '.replay.json'), 'utf8'))
mkdirSync(outDir, { recursive: true })

const TEACHER = '10e4e14a-f482-46e6-bad2-dcffc378ff6f', STUDENT = '03d2c07b-0b17-4954-b2cf-3eb7a31cac9d'
const klass = d.classes[0], sim = { ...d.simulations[0], current_month: 5 }
const evolutions = rp.out.map((r, i) => ({ ...r, id: `ev${i}`, simulation_id: sim.id, created_at: new Date(Date.now() - (5 - i) * 864e5).toISOString() }))
const plan2 = { ...d.meal_plan_versions[0], id: 'pv2', version: 2, month: 3, meals: rp.plan2, totals: { kcal: 944, protein_g: 120 }, justification: 'Plano anterior muito restritivo; aumentei energia para melhorar adesão.' }
const plans = [{ ...d.meal_plan_versions[0], totals: { kcal: 498, protein_g: 62 } }, plan2]
const consultations = [0, 1, 2, 3, 4].map((m) => ({ id: `c${m}`, simulation_id: sim.id, month: m, status: 'submitted', assessment: 'Paciente com DM2 e excesso de peso; adesão baixa ao plano.', problems: null, goals: null, strategies: m >= 3 ? ['budget', 'meal_routine', 'motivational'] : ['meal_routine'], referral: false, referral_to: null, incident_notes: null, justification: 'Ajustes conforme relato e barreiras observadas no mês.', plan_version_id: m >= 3 ? 'pv2' : plans[0].id, submitted_at: null }))
const T = {
  ...d,
  condition_catalog: JSON.parse(readFileSync('/home/claude/catalog.json', 'utf8')),
  simulations: [sim], monthly_evolutions: evolutions, meal_plan_versions: plans, consultations,
  class_members: [{ class_id: klass.id, user_id: TEACHER, role: 'teacher', classes: klass }, { class_id: klass.id, user_id: STUDENT, role: 'student', classes: klass }],
  institution_members: [{ institution_id: klass.institution_id, user_id: TEACHER, role: 'admin', institutions: d.institutions[0], profiles: { full_name: 'Prof E2E' } }],
  cases: d.cases.map((c) => ({ ...c, case_conditions: d.case_conditions, assignments: [{ status: 'active' }] })),
  assignments: d.assignments.map((a) => ({ ...a, simulations: { id: sim.id } })),
  comments: [{ id: 'cm1', simulation_id: sim.id, month: 3, author_id: TEACHER, body: 'Reveja a energia do plano: ainda está abaixo do gasto basal.', created_at: new Date().toISOString(), profiles: { full_name: 'Prof E2E' } }],
  eva_messages: [], evaluations: [], activity_log: [{ id: 1, action: 'assign', entity: 'assignment', created_at: new Date().toISOString(), details: {} }],
  notifications: [{ id: 'n1', title: 'Você recebeu um novo paciente!', body: 'Sua missão começa agora. Conheça sua história, entenda suas necessidades e conduza seu acompanhamento nutricional durante os próximos 12 meses.', link: '/app', read_at: null, created_at: new Date().toISOString() }],
}
const overview = [{ student_id: STUDENT, student_name: 'Aluno E2E', assignment_id: d.assignments[0].id, case_id: d.cases[0].id, case_name: d.cases[0].full_name, difficulty: 'intermediate', simulation_id: sim.id, current_month: 5, sim_status: 'active', last_adherence: 33, initial_weight: 86, last_weight: 79.5, alerts_last: 1, plan_versions: 2, grade: null, last_activity: new Date().toISOString(), joined_at: new Date().toISOString() }]

function filter(rows, params) {
  let out = rows ?? []
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue
    if (v.startsWith('eq.')) out = out.filter((r) => String(r[k]) === v.slice(3))
    else if (v === 'is.null') out = out.filter((r) => r[k] == null)
    else if (v.startsWith('in.(')) { const set = v.slice(4, -1).split(',').map((s) => s.replace(/"/g, '')); out = out.filter((r) => set.includes(String(r[k]))) }
  }
  return out
}

async function session(page, uid, email) {
  const exp = Math.floor(Date.now() / 1000) + 86400
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, exp, role: 'authenticated', email })}.x`
  const user = { id: uid, email, aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: uid === TEACHER ? 'Prof E2E' : 'Aluno E2E' }, app_metadata: {} }
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), ['sb-ohxediphcdjhfrvslbhs-auth-token', JSON.stringify({ access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user })])
  await page.route('https://ohxediphcdjhfrvslbhs.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname
    const json = (body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', ...headers }, body: JSON.stringify(body) })
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
    if (path.startsWith('/auth/v1/user')) return json(user)
    if (path === '/rest/v1/rpc/class_overview') return json(overview)
    if (path === '/functions/v1/eva-chat') {
      const b = JSON.parse(req.postData() || '{}')
      if (b.action === 'status') return json({ role: uid === TEACHER ? 'teacher' : 'student', ai: { configured: false }, quick: uid === TEACHER ? [{ id: 'atencao', label: 'Quem precisa de atenção?' }, { id: 'turma', label: 'Resumo das turmas' }] : [{ id: 'pendencias', label: 'O que falta neste mês?' }, { id: 'resumo_paciente', label: 'Resumo do paciente' }, { id: 'exames', label: 'Exames fora da referência' }] })
      const now = new Date().toISOString()
      return json({ messages: [{ id: 'q' + Date.now(), role: 'user', content: 'Exames fora da referência', mode: 'guide', route: '/app', created_at: now }, { id: 'a' + Date.now(), role: 'assistant', content: '### Exames mais recentes\n**Registrado**\n- Glicemia de jejum: 141 mg/dL (acima da referência)\n- HbA1c: 7,5 % (acima da referência)\n\n**Para refletir**\n- Relacione cada resultado às condições e ao objetivo do paciente.\n- A interpretação é educacional; o diagnóstico é sempre médico.\n\n_Resumo automático dos dados registrados, feito por regras — não é uma resposta de IA._', mode: 'guide', route: '/app', created_at: now }] })
    }
    if (path.startsWith('/functions/v1/')) return json({ month: 6, adherence_pct: 58, weight_kg: 78.9, alerts: [] })
    if (path.startsWith('/rest/v1/')) {
      const table = path.split('/')[3]
      let rows = T[table] ?? []
      if (table === 'case_scripts' && uid === STUDENT) rows = []
      if (table === 'class_members' || table === 'institution_members') rows = rows.filter((r) => [...url.searchParams].some(([k, v]) => k === 'user_id' ? v === `eq.${uid}` : false) ? r.user_id === uid : true)
      if (req.method() !== 'GET' && req.method() !== 'HEAD') return json(req.method() === 'POST' ? [{ id: 'new' }] : [], 201)
      const out = filter(rows, url.searchParams)
      const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      return json(single ? out[0] ?? null : out, 200, { 'content-range': `0-${out.length}/${out.length}` })
    }
    return route.fulfill({ status: 404, body: '' })
  })
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const shots = [
  ['student', STUDENT, [['estudante-inicio', '/app'], ['estudante-dieta', '/app/dieta'], ['estudante-consulta', '/app/consulta'], ['estudante-evolucao', '/app/evolucao'], ['estudante-paciente', '/app/paciente'], ['estudante-relatorio', '/app/relatorio'], ['estudante-desempenho', '/app/desempenho']]],
  ['teacher', TEACHER, [['professor-inicio', '/app'], ['professor-turma', `/app/turmas/${klass.id}`], ['professor-pacientes', '/app/pacientes'], ['professor-construtor', '/app/pacientes/novo'], ['professor-acompanhamento', `/app/acompanhamento/${sim.id}`]]],
]
const errors = []
for (const [, uid, pages] of shots) {
  for (const [vp, opts] of [['desk', { viewport: { width: 1360, height: 900 } }], ['mob', devices['Pixel 7']]]) {
    const ctx = await browser.newContext(opts)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(`${vp} ${e.message}`))
    await session(page, uid, uid === TEACHER ? 'e2e.prof@example.com' : 'e2e.aluno@example.com')
    for (const [name, path] of pages) {
      await page.goto(`http://localhost:4173${path}`)
      await page.waitForTimeout(1300)
      await page.screenshot({ path: `${outDir}/${name}-${vp}.png`, fullPage: vp === 'desk' })
    }
    await ctx.close()
  }
}
// Eva: conversa aberta com um atalho respondido
for (const [vp, opts] of [['desk', { viewport: { width: 1360, height: 900 } }], ['mob', devices['Pixel 7']]]) {
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`eva ${vp} ${e.message}`))
  await session(page, STUDENT, 'e2e.aluno@example.com')
  await page.goto('http://localhost:4173/app/evolucao'); await page.waitForTimeout(2500)
  await page.screenshot({ path: `${outDir}/eva-dica-${vp}.png` })
  await page.getByRole('button', { name: /Abrir conversa com a Eva/ }).click()
  await page.getByRole('button', { name: 'Exames fora da referência' }).click()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${outDir}/eva-conversa-${vp}.png` })
  await ctx.close()
}
{
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } })
  const page = await ctx.newPage()
  await session(page, TEACHER, 'e2e.prof@example.com')
  await page.goto('http://localhost:4173/app/pacientes'); await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Gerar aleatórios' }).first().click(); await page.waitForTimeout(600)
  await page.screenshot({ path: `${outDir}/professor-gerar-aleatorios.png` })
  await page.goto('http://localhost:4173/app/pacientes/novo'); await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /Condições/ }).click(); await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Sistema de infusão contínua de insulina (bomba)' }).click(); await page.waitForTimeout(300)
  await page.screenshot({ path: `${outDir}/professor-condicoes.png`, fullPage: true })
  await ctx.close()
}
{
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  await page.goto('http://localhost:4173/design/eva'); await page.waitForTimeout(1200)
  await page.screenshot({ path: `${outDir}/eva-guia.png`, fullPage: true })
}
await browser.close()
console.log(errors.length ? errors.join('\n') : 'sem erros de página')
