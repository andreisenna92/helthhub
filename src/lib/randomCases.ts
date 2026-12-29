// Gerador de pacientes FICTÍCIOS para o professor. Combina condições do catálogo com regras de coerência
// (sexo, idade, exclusões, dependências) e produz dados iniciais plausíveis para revisão do professor.
// Os valores laboratoriais e antropométricos são simulados; não descrevem nenhuma pessoa real.
import type { ScriptEvent } from '../../supabase/functions/_shared/engine/types.ts'
import type { Anamnesis, Avatar, CaseCondition, CaseLab, CaseRow, CaseScript, CatalogCondition } from './types'
import { BG_COLORS, HAIR_COLORS, HAIR_STYLES, SKIN_TONES, TOP_COLORS } from '../ui/Avatar'

export type Rng = () => number
export const mulberry = (seed: number): Rng => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

type Sex = 'female' | 'male'
type Activity = CaseRow['activity_level']
type LabKey = 'glucose' | 'hba1c' | 'insulin' | 'tchol' | 'ldl' | 'hdl' | 'tg' | 'ast' | 'alt' | 'ggt' | 'hb' | 'ferritin' | 'urea' | 'creatinine' | 'potassium' | 'albumin' | 'crp' | 'tsh' | 'uric'
type Rule = {
  sex?: Sex; minAge?: number; maxAge?: number
  requires?: string[][]          // cada grupo: precisa de pelo menos um (o primeiro é adicionado se faltar)
  bmi?: [number, number]; wasting?: boolean
  activity?: Activity
  labs?: Partial<Record<LabKey, [number, number]>>
  goal?: string; complaint?: string; med?: string
}

/** Referências usuais para adultos (editáveis pelo professor depois). */
const LAB_DEF: Record<LabKey, { analyte: string; unit: string; low: number | null; high: number | null; normal: [number, number]; dec: number }> = {
  glucose: { analyte: 'Glicemia de jejum', unit: 'mg/dL', low: 70, high: 99, normal: [76, 96], dec: 0 },
  hba1c: { analyte: 'Hemoglobina glicada (HbA1c)', unit: '%', low: null, high: 5.6, normal: [4.8, 5.5], dec: 1 },
  insulin: { analyte: 'Insulina de jejum', unit: 'µUI/mL', low: 2.6, high: 24.9, normal: [4, 14], dec: 1 },
  tchol: { analyte: 'Colesterol total', unit: 'mg/dL', low: null, high: 190, normal: [150, 185], dec: 0 },
  ldl: { analyte: 'LDL', unit: 'mg/dL', low: null, high: 130, normal: [80, 125], dec: 0 },
  hdl: { analyte: 'HDL', unit: 'mg/dL', low: 40, high: null, normal: [42, 65], dec: 0 },
  tg: { analyte: 'Triglicerídeos', unit: 'mg/dL', low: null, high: 150, normal: [70, 140], dec: 0 },
  ast: { analyte: 'TGO (AST)', unit: 'U/L', low: null, high: 40, normal: [15, 35], dec: 0 },
  alt: { analyte: 'TGP (ALT)', unit: 'U/L', low: null, high: 41, normal: [12, 36], dec: 0 },
  ggt: { analyte: 'GGT', unit: 'U/L', low: null, high: 60, normal: [12, 45], dec: 0 },
  hb: { analyte: 'Hemoglobina', unit: 'g/dL', low: 12, high: 16, normal: [12.5, 15.5], dec: 1 },
  ferritin: { analyte: 'Ferritina', unit: 'ng/mL', low: 15, high: 150, normal: [30, 140], dec: 0 },
  urea: { analyte: 'Ureia', unit: 'mg/dL', low: 15, high: 40, normal: [18, 38], dec: 0 },
  creatinine: { analyte: 'Creatinina', unit: 'mg/dL', low: 0.6, high: 1.2, normal: [0.7, 1.1], dec: 2 },
  potassium: { analyte: 'Potássio', unit: 'mEq/L', low: 3.5, high: 5.1, normal: [3.8, 4.9], dec: 1 },
  albumin: { analyte: 'Albumina', unit: 'g/dL', low: 3.5, high: 5.2, normal: [3.8, 4.8], dec: 1 },
  crp: { analyte: 'Proteína C reativa (PCR)', unit: 'mg/L', low: null, high: 5, normal: [0.5, 4], dec: 1 },
  tsh: { analyte: 'TSH', unit: 'mUI/L', low: 0.4, high: 4.0, normal: [0.8, 3.5], dec: 2 },
  uric: { analyte: 'Ácido úrico', unit: 'mg/dL', low: 2.5, high: 7.0, normal: [3.2, 6.5], dec: 1 },
}

const OBESE: [number, number] = [27, 40]
const WASTE: [number, number] = [15.5, 19.5]
const HYPERGLY = { glucose: [130, 230] as [number, number], hba1c: [7.0, 10.5] as [number, number] }
const INFLAM = { albumin: [2.6, 3.4] as [number, number], crp: [12, 90] as [number, number], hb: [9.5, 11.8] as [number, number] }
const CANCER: Rule = { minAge: 30, wasting: true, labs: { ...INFLAM }, goal: 'Preservar peso e massa muscular durante o tratamento oncológico', complaint: 'Perdi peso e o apetite diminuiu desde o diagnóstico.', med: 'Tratamento oncológico conforme protocolo da equipe' }

export const RULES: Record<string, Rule> = {
  hypothyroidism: { labs: { tsh: [6, 15] }, goal: 'Controle de peso e da fadiga', complaint: 'Sinto muito cansaço e tenho ganhado peso.', med: 'Reposição hormonal tireoidiana' },
  hyperthyroidism: { wasting: true, labs: { tsh: [0.01, 0.2] }, goal: 'Recuperar peso e adequar a ingestão energética', complaint: 'Perdi peso mesmo comendo bastante.' },
  diabetes_1: { maxAge: 60, labs: HYPERGLY, goal: 'Melhorar o controle glicêmico e a contagem de carboidratos', complaint: 'Minhas glicemias oscilam muito.', med: 'Insulina (esquema definido pela equipe médica)' },
  diabetes_2: { minAge: 30, bmi: OBESE, labs: { ...HYPERGLY, tg: [160, 320] }, goal: 'Reduzir peso e melhorar o controle glicêmico', complaint: 'Recebi o diagnóstico de diabetes e não sei o que posso comer.', med: 'Hipoglicemiante oral (informado pelo paciente)' },
  insulin_resistance: { bmi: OBESE, labs: { glucose: [100, 125], insulin: [22, 40], hba1c: [5.7, 6.4] }, goal: 'Reduzir resistência à insulina e peso corporal', complaint: 'Disseram que estou com pré-diabetes.' },
  dyslipidemia: { minAge: 25, labs: { tchol: [215, 290], ldl: [145, 210], tg: [160, 380], hdl: [28, 39] }, goal: 'Melhorar o perfil lipídico', complaint: 'Meu colesterol deu alto no exame de rotina.', med: 'Hipolipemiante (informado pelo paciente)' },
  metabolic_syndrome: { minAge: 30, bmi: OBESE, labs: { glucose: [100, 125], tg: [170, 330], hdl: [28, 39] }, goal: 'Reduzir circunferência da cintura e fatores de risco', complaint: 'O médico falou em síndrome metabólica.' },
  pcos: { sex: 'female', maxAge: 42, bmi: [24, 36], labs: { insulin: [20, 35] }, goal: 'Melhorar a sensibilidade à insulina e a regularidade menstrual', complaint: 'Tenho ciclos irregulares e dificuldade para perder peso.' },
  hypertension: { minAge: 30, goal: 'Controle da pressão arterial', complaint: 'Minha pressão está alta.', med: 'Anti-hipertensivo (informado pelo paciente)' },
  cardiovascular_event_history: { minAge: 45, labs: { ldl: [120, 180] }, goal: 'Prevenção secundária cardiovascular', complaint: 'Tive um infarto e quero me cuidar.' },
  lactose_intolerance: { complaint: 'Sinto estufamento quando tomo leite.' },
  celiac: { complaint: 'Tenho doença celíaca e não sei montar refeições sem glúten.', labs: { ferritin: [6, 14] } },
  reflux: { complaint: 'Sinto queimação depois das refeições.' },
  gastritis: { complaint: 'Tenho dor no estômago quando fico muito tempo sem comer.' },
  ibs: { complaint: 'Meu intestino alterna entre preso e solto.' },
  ibd: { wasting: true, labs: { ...INFLAM }, goal: 'Recuperar o estado nutricional e reduzir sintomas', complaint: 'Tenho crises com diarreia e perda de peso.' },
  depression: { complaint: 'Ando sem vontade de cozinhar e como em horários irregulares.' },
  anxiety: { complaint: 'Quando fico ansioso, como sem perceber.' },
  eating_disorder: { goal: 'Reorganizar a relação com a comida, com acompanhamento multiprofissional', complaint: 'Tenho uma relação difícil com a comida.' },
  kidney_disease: { minAge: 35, labs: { urea: [60, 130], creatinine: [1.8, 4.5], potassium: [5.0, 5.8] }, goal: 'Retardar a progressão da doença renal', complaint: 'O médico disse que meus rins estão funcionando menos.' },
  liver_changes: { labs: { ast: [48, 110], alt: [55, 140], ggt: [70, 180] }, goal: 'Melhorar marcadores hepáticos', complaint: 'Minhas enzimas do fígado estão alteradas.' },
  anemia: { labs: { hb: [8.8, 11.5], ferritin: [4, 13] }, goal: 'Corrigir a anemia por meio da alimentação', complaint: 'Sinto fraqueza e falta de ar ao subir escadas.' },
  food_allergy: { complaint: 'Tenho alergia alimentar e medo de reação.' },
  bedridden: { minAge: 40, activity: 'sedentary', wasting: true, labs: { albumin: [2.8, 3.4] }, goal: 'Prevenir perda de massa muscular e lesões por pressão', complaint: 'Familiar relata que o paciente come pouco desde que ficou acamado.' },
  wheelchair: { activity: 'sedentary', goal: 'Adequar a energia à baixa mobilidade', complaint: 'Uso cadeira de rodas e ganhei peso.' },
  pressure_injury: { requires: [['bedridden', 'wheelchair']], labs: { albumin: [2.6, 3.3], crp: [10, 60] }, goal: 'Favorecer a cicatrização da lesão por pressão', complaint: 'Apareceu uma ferida que não cicatriza.' },
  sarcopenia: { minAge: 60, goal: 'Recuperar força e massa muscular', complaint: 'Sinto as pernas fracas e tenho medo de cair.' },
  frailty: { minAge: 65, wasting: true, goal: 'Melhorar ingestão proteica e funcionalidade', complaint: 'Perdi peso sem querer e me canso fácil.' },
  dysphagia: { goal: 'Adequar a consistência da dieta com segurança', complaint: 'Engasgo ao engolir líquidos.' },
  amputation: { activity: 'sedentary', goal: 'Ajustar o peso à nova condição física', complaint: 'Depois da amputação, minha rotina mudou muito.' },
  enteral_tube: { wasting: true, goal: 'Garantir a oferta nutricional por via enteral', complaint: 'Equipe relata necessidade de alimentação por sonda.', med: 'Dieta enteral (formulação definida pela equipe)' },
  gastrostomy: { wasting: true, goal: 'Manter o estado nutricional com alimentação por gastrostomia', complaint: 'Família tem dúvidas sobre a alimentação pela gastrostomia.' },
  parenteral: { wasting: true, labs: { albumin: [2.5, 3.2] }, goal: 'Transição gradual para via oral ou enteral', complaint: 'Paciente em nutrição parenteral.' },
  ostomy: { goal: 'Reduzir desconforto e ajustar a consistência das fezes', complaint: 'Tenho dúvidas sobre o que comer com a bolsa de ostomia.' },
  tracheostomy: { wasting: true, goal: 'Garantir oferta adequada com segurança na deglutição', complaint: 'Paciente traqueostomizado em reabilitação.' },
  insulin_pump: { requires: [['diabetes_1']], maxAge: 60, labs: { glucose: [110, 190], hba1c: [6.8, 8.8] }, goal: 'Aprimorar a contagem de carboidratos com a bomba de insulina', complaint: 'Uso bomba de insulina, mas ainda tenho dificuldade com a contagem de carboidratos.', med: 'Insulina por sistema de infusão contínua (bomba), com ajustes feitos pela equipe médica' },
  cgm: { requires: [['diabetes_1', 'diabetes_2']], goal: 'Usar os dados do sensor para ajustar refeições', complaint: 'O sensor mostra picos depois do almoço.' },
  insulin_pens: { requires: [['diabetes_1', 'diabetes_2']], med: 'Insulina por canetas (esquema definido pela equipe médica)' },
  gestational_diabetes: { sex: 'female', minAge: 20, maxAge: 42, requires: [['pregnancy']], labs: { glucose: [95, 125], hba1c: [5.5, 6.3] }, goal: 'Controle glicêmico na gestação', complaint: 'Descobri diabetes gestacional no pré-natal.' },
  recurrent_hypoglycemia: { requires: [['diabetes_1', 'diabetes_2']], labs: { hba1c: [6.0, 7.2] }, goal: 'Reduzir episódios de hipoglicemia', complaint: 'Tenho tido hipoglicemias à noite.' },
  cancer_breast: { ...CANCER, sex: 'female', wasting: false },
  cancer_prostate: { ...CANCER, sex: 'male', minAge: 50, wasting: false },
  cancer_colorectal: { ...CANCER, minAge: 40 },
  cancer_lung: { ...CANCER, minAge: 40 },
  cancer_stomach: { ...CANCER, minAge: 40 },
  cancer_esophagus: { ...CANCER, minAge: 40, complaint: 'Tenho dificuldade para engolir alimentos sólidos.' },
  cancer_pancreas: { ...CANCER, minAge: 45 },
  cancer_head_neck: { ...CANCER, minAge: 40, complaint: 'Sinto dor ao mastigar e engolir.' },
  cancer_liver: { ...CANCER, minAge: 45, labs: { ...INFLAM, ast: [55, 140], alt: [50, 120] } },
  leukemia: { ...CANCER, minAge: 18 },
  lymphoma: { ...CANCER, minAge: 18 },
  myeloma: { ...CANCER, minAge: 50, labs: { ...INFLAM, creatinine: [1.4, 2.6] } },
  chemotherapy: { requires: [['cancer_breast', 'cancer_colorectal', 'cancer_lung', 'lymphoma', 'leukemia', 'cancer_stomach']], complaint: 'Sinto náuseas e enjoo nos dias de quimioterapia.' },
  radiotherapy: { requires: [['cancer_head_neck', 'cancer_prostate', 'cancer_breast', 'cancer_lung']], complaint: 'A radioterapia deixou minha boca seca e sensível.' },
  cancer_cachexia: { requires: [['cancer_pancreas', 'cancer_lung', 'cancer_stomach', 'cancer_esophagus']], wasting: true, bmi: [15, 18.5], goal: 'Minimizar a perda de peso e de massa muscular', complaint: 'Estou perdendo peso rapidamente.' },
  mucositis: { requires: [['chemotherapy', 'radiotherapy']], complaint: 'Tenho feridas na boca e dói para comer.' },
  palliative_care: { requires: [['cancer_pancreas', 'cancer_lung', 'cancer_liver', 'cancer_stomach']], wasting: true, activity: 'sedentary', goal: 'Conforto e prazer alimentar, respeitando a vontade do paciente', complaint: 'Família deseja que o paciente coma o que lhe der prazer.' },
  hemodialysis: { minAge: 30, labs: { urea: [90, 170], creatinine: [5, 10], potassium: [5.0, 6.0] }, goal: 'Controlar potássio, fósforo, sódio e líquidos entre as sessões', complaint: 'Faço hemodiálise três vezes por semana e sinto muita sede.', med: 'Hemodiálise conforme prescrição da equipe de nefrologia' },
  peritoneal_dialysis: { minAge: 30, labs: { urea: [70, 140], creatinine: [4, 9], albumin: [3.0, 3.5] }, goal: 'Ajustar a ingestão proteica e energética na diálise peritoneal', complaint: 'Faço diálise em casa à noite.' },
  kidney_transplant: { minAge: 25, labs: { creatinine: [1.1, 1.6] }, goal: 'Controle de peso e glicemia após o transplante', complaint: 'Fiz transplante de rim e engordei depois.', med: 'Imunossupressores conforme prescrição médica' },
  kidney_stones: { goal: 'Prevenir novos cálculos renais', complaint: 'Já tive três crises de cálculo renal.' },
  steatotic_liver: { bmi: OBESE, labs: { alt: [45, 95], ggt: [60, 140], tg: [160, 300] }, goal: 'Reduzir gordura hepática com perda de peso gradual', complaint: 'O ultrassom mostrou gordura no fígado.' },
  cirrhosis: { minAge: 35, wasting: true, labs: { albumin: [2.4, 3.2], ast: [60, 150], alt: [40, 90] }, goal: 'Prevenir desnutrição e controlar sódio', complaint: 'Minha barriga incha e sinto fraqueza.' },
  acute_pancreatitis: { labs: { crp: [40, 150] }, goal: 'Reintrodução alimentar progressiva após a crise', complaint: 'Tive uma crise forte de dor abdominal.' },
  chronic_pancreatitis: { wasting: true, goal: 'Melhorar a absorção e evitar perda de peso', complaint: 'Tenho fezes gordurosas e perco peso.' },
  heart_failure: { minAge: 45, goal: 'Controlar sódio e líquidos e preservar massa muscular', complaint: 'Fico sem fôlego e com as pernas inchadas.' },
  copd: { minAge: 45, wasting: true, goal: 'Evitar perda de peso e melhorar a tolerância às refeições', complaint: 'Canso só de comer.' },
  asthma: { complaint: 'Tenho crises de asma quando fico gripado.' },
  stroke_sequelae: { minAge: 45, activity: 'sedentary', goal: 'Adequar a dieta às sequelas e prevenir novo AVC', complaint: 'Depois do AVC, tenho dificuldade para comer sozinho.' },
  dementia: { minAge: 65, wasting: true, goal: 'Garantir ingestão adequada com apoio do cuidador', complaint: 'Cuidadora relata que o paciente esquece de comer.' },
  parkinson: { minAge: 55, goal: 'Ajustar horários de proteína e prevenir constipação', complaint: 'Os tremores dificultam usar os talheres.' },
  epilepsy: { goal: 'Alimentação regular e segura', complaint: 'Tenho crises quando fico muito tempo sem comer.' },
  cerebral_palsy: { activity: 'sedentary', goal: 'Adequar consistência e oferta energética', complaint: 'Cuidador tem dúvidas sobre a alimentação.' },
  crohn: { wasting: true, labs: { ...INFLAM, ferritin: [5, 14] }, goal: 'Recuperar o estado nutricional e reduzir crises', complaint: 'Tenho diarreia e dor abdominal nas crises.' },
  ulcerative_colitis: { labs: { hb: [9.5, 11.5], crp: [10, 50] }, goal: 'Controlar sintomas e repor nutrientes', complaint: 'Tenho sangramento e diarreia nas crises.' },
  short_bowel: { wasting: true, goal: 'Melhorar a absorção e a hidratação', complaint: 'Depois da cirurgia, tenho diarreia frequente.' },
  chronic_constipation: { goal: 'Regularizar o intestino', complaint: 'Fico até cinco dias sem evacuar.' },
  diverticular: { minAge: 45, goal: 'Aumentar fibras de forma gradual', complaint: 'Tive diverticulite no ano passado.' },
  pregnancy: { sex: 'female', minAge: 18, maxAge: 42, bmi: [20, 32], labs: { hb: [10.5, 12.5] }, goal: 'Ganho de peso adequado na gestação', complaint: 'Estou grávida e quero me alimentar bem.' },
  lactation: { sex: 'female', minAge: 18, maxAge: 42, goal: 'Atender às necessidades da lactação e recuperar o peso', complaint: 'Estou amamentando e sinto muita fome.' },
  menopause: { sex: 'female', minAge: 45, maxAge: 60, goal: 'Prevenir ganho de peso e proteger ossos', complaint: 'Desde a menopausa engordei e sinto calores.' },
  athlete: { minAge: 18, maxAge: 40, bmi: [21, 26], activity: 'very_active', goal: 'Otimizar desempenho e recuperação', complaint: 'Treino todos os dias e quero melhorar meu rendimento.' },
  shift_worker: { maxAge: 60, goal: 'Organizar refeições no trabalho noturno', complaint: 'Trabalho de madrugada e como em horários trocados.' },
  bariatric: { minAge: 25, bmi: [26, 36], labs: { ferritin: [8, 25], hb: [10.5, 12.5] }, goal: 'Evitar deficiências nutricionais e reganho de peso', complaint: 'Fiz bariátrica e tenho medo de engordar de novo.' },
  post_op: { labs: { albumin: [3.0, 3.6], crp: [15, 70] }, goal: 'Favorecer a recuperação cirúrgica', complaint: 'Estou me recuperando de uma cirurgia abdominal.' },
  critical_care: { activity: 'sedentary', wasting: true, labs: { ...INFLAM, glucose: [140, 210] }, goal: 'Terapia nutricional precoce e controle glicêmico', complaint: 'Paciente internado em UTI.' },
  burns: { activity: 'sedentary', labs: { ...INFLAM }, goal: 'Atender ao hipermetabolismo e favorecer cicatrização', complaint: 'Paciente com queimaduras extensas.' },
  polytrauma: { activity: 'sedentary', labs: { ...INFLAM }, goal: 'Suporte nutricional na recuperação do trauma', complaint: 'Paciente após acidente com múltiplas fraturas.' },
  hiv: { labs: { tg: [170, 320] }, goal: 'Manter peso saudável e controlar lipídios', complaint: 'Faço tratamento para HIV e meus triglicerídeos subiram.', med: 'Terapia antirretroviral conforme prescrição médica' },
  tuberculosis: { wasting: true, labs: { ...INFLAM }, goal: 'Recuperar peso durante o tratamento', complaint: 'Perdi peso e tenho tosse há semanas.' },
  lupus: { sex: 'female', maxAge: 55, labs: { crp: [8, 40], hb: [10, 12] }, goal: 'Alimentação anti-inflamatória e controle de peso', complaint: 'Tenho dores nas articulações e cansaço.' },
  rheumatoid_arthritis: { minAge: 30, labs: { crp: [10, 45] }, goal: 'Controle de inflamação e preservação muscular', complaint: 'Minhas mãos doem e incham pela manhã.' },
  cystic_fibrosis: { maxAge: 35, wasting: true, goal: 'Dieta hipercalórica e reposição de enzimas conforme equipe', complaint: 'Tenho dificuldade para ganhar peso.' },
  gout: { sex: 'male', minAge: 30, bmi: [26, 35], labs: { uric: [7.6, 10.5] }, goal: 'Reduzir crises de gota', complaint: 'Tive crises de dor no dedão do pé.' },
  osteoporosis: { minAge: 50, goal: 'Adequar cálcio, vitamina D e proteína', complaint: 'O exame mostrou perda de massa óssea.' },
  phenylketonuria: { maxAge: 40, goal: 'Manter a restrição de fenilalanina com variedade', complaint: 'Tenho fenilcetonúria e acho a dieta monótona.' },
  anorexia: { maxAge: 35, wasting: true, bmi: [14.5, 17.5], goal: 'Recuperação nutricional gradual com equipe multiprofissional', complaint: 'Família está preocupada com a perda de peso.' },
  bulimia: { maxAge: 40, bmi: [19, 25], labs: { potassium: [3.0, 3.4] }, goal: 'Estabilizar o padrão alimentar com acompanhamento psicológico', complaint: 'Tenho episódios de comer muito e depois me sinto culpada(o).' },
  binge_eating: { bmi: OBESE, goal: 'Reduzir episódios de compulsão', complaint: 'Como grandes quantidades à noite, quase sem perceber.' },
  alcohol_use: { minAge: 25, labs: { ggt: [90, 250], ast: [45, 100] }, goal: 'Recuperar o estado nutricional e apoiar a redução do álcool', complaint: 'Bebo quase todos os dias e como pouco.' },
  bipolar: { goal: 'Organizar a rotina alimentar e controlar o peso', complaint: 'Meu apetite muda muito conforme as fases.' },
}

/** Grupos que não podem coexistir num mesmo paciente. */
export const EXCLUSIVE: string[][] = [
  ['diabetes_1', 'diabetes_2', 'gestational_diabetes'], ['hypothyroidism', 'hyperthyroidism'], ['pregnancy', 'lactation', 'menopause'],
  ['hemodialysis', 'peritoneal_dialysis', 'kidney_transplant', 'kidney_disease'], ['enteral_tube', 'parenteral'],
  ['anorexia', 'bulimia', 'binge_eating', 'eating_disorder'], ['acute_pancreatitis', 'chronic_pancreatitis'], ['crohn', 'ulcerative_colitis', 'ibd'],
  ['athlete', 'bedridden', 'wheelchair', 'critical_care', 'palliative_care', 'frailty'], ['bedridden', 'athlete', 'shift_worker'],
  ['cancer_breast', 'cancer_prostate', 'cancer_colorectal', 'cancer_lung', 'cancer_stomach', 'cancer_esophagus', 'cancer_pancreas', 'cancer_head_neck', 'cancer_liver', 'leukemia', 'lymphoma', 'myeloma'],
  ['anorexia', 'binge_eating', 'metabolic_syndrome', 'steatotic_liver', 'insulin_resistance'],
  ['cancer_cachexia', 'binge_eating', 'metabolic_syndrome'],
]
/** Condições derivadas dos dados (não sorteadas): faixa de IMC e idade. */
const ACUTE = new Set(['chemotherapy', 'radiotherapy', 'mucositis', 'post_op', 'critical_care', 'burns', 'polytrauma', 'acute_pancreatitis', 'pregnancy', 'lactation', 'gestational_diabetes', 'parenteral', 'enteral_tube', 'tracheostomy', 'cancer_cachexia', 'palliative_care', 'pressure_injury'])
const CONGENITAL = new Set(['asd', 'adhd', 'cerebral_palsy', 'cystic_fibrosis', 'phenylketonuria'])
const DERIVED = new Set(['thinness', 'underweight', 'malnutrition', 'overweight', 'obesity_1', 'obesity_2', 'obesity_3', 'elderly', 'other'])

const F_NAMES = ['Ana', 'Beatriz', 'Camila', 'Daniela', 'Elaine', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Larissa', 'Mariana', 'Natália', 'Patrícia', 'Renata', 'Sabrina', 'Tatiane', 'Vanessa', 'Yasmin', 'Rosa', 'Lúcia', 'Marta', 'Cecília', 'Joana', 'Aparecida', 'Kátia', 'Luana', 'Priscila', 'Sônia', 'Raquel']
const M_NAMES = ['André', 'Bruno', 'Carlos', 'Diego', 'Eduardo', 'Felipe', 'Gustavo', 'Henrique', 'Igor', 'João', 'Leonardo', 'Marcelo', 'Nelson', 'Otávio', 'Paulo', 'Rafael', 'Sérgio', 'Thiago', 'Vinícius', 'Wagner', 'Antônio', 'José', 'Francisco', 'Luiz', 'Roberto', 'Caio', 'Mateus', 'Renan', 'Ivan', 'Jorge']
const SURNAMES = ['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Freitas', 'Gomes', 'Herrera', 'Lacerda', 'Machado', 'Nogueira', 'Oliveira', 'Pereira', 'Queiroz', 'Ramos', 'Siqueira', 'Teixeira', 'Valente', 'Xavier', 'Moreira', 'Campos', 'Rezende', 'Pinheiro', 'Fonseca', 'Assis', 'Bastos', 'Correia', 'Dantas', 'Leal', 'Monteiro']
const JOBS = ['Professora(o)', 'Motorista de aplicativo', 'Auxiliar administrativo', 'Enfermeira(o)', 'Vendedor(a)', 'Analista de sistemas', 'Cozinheira(o)', 'Pedreiro', 'Diarista', 'Estudante universitário', 'Contador(a)', 'Operador(a) de caixa', 'Agricultor(a)', 'Advogada(o)', 'Recepcionista', 'Vigilante', 'Costureira(o)', 'Microempreendedor(a)', 'Técnico(a) de enfermagem', 'Atendente de telemarketing']
const CITIES = ['Recife (PE)', 'Belo Horizonte (MG)', 'Curitiba (PR)', 'Salvador (BA)', 'Fortaleza (CE)', 'Goiânia (GO)', 'Porto Alegre (RS)', 'Belém (PA)', 'Campinas (SP)', 'Manaus (AM)', 'Florianópolis (SC)', 'Natal (RN)', 'São Luís (MA)', 'Cuiabá (MT)', 'Vitória (ES)']
const MARITAL = ['Solteira(o)', 'Casada(o)', 'União estável', 'Divorciada(o)', 'Viúva(o)']
const SOCIO = ['Renda familiar de até 2 salários mínimos', 'Renda familiar de 2 a 4 salários mínimos', 'Renda familiar de 4 a 10 salários mínimos', 'Renda familiar acima de 10 salários mínimos', 'Beneficiário(a) de programa social']
const RECALLS = [
  '07:00 — café com açúcar e pão francês com margarina\n12:30 — arroz, feijão, carne frita e refrigerante\n16:00 — biscoito recheado\n20:30 — lanche (pão, presunto e queijo) e suco de caixinha',
  '08:00 — café preto sem açúcar\n13:00 — prato feito: arroz, feijão, frango grelhado e salada\n19:30 — sopa de legumes com pão\n22:00 — fruta',
  '10:00 — primeira refeição: tapioca com queijo e café\n15:00 — marmita com arroz, macarrão e carne moída\n23:00 — salgadinho e refrigerante',
  '06:30 — leite com achocolatado\n09:30 — banana\n12:00 — arroz, feijão, ovo e farofa\n18:00 — cuscuz com ovo e café com leite',
]
const PREFS = ['Gosta de frutas e de comida caseira', 'Prefere doces e massas', 'Gosta de feijão e de carne vermelha', 'Prefere lanches rápidos', 'Gosta de peixe e de legumes cozidos']
const AVERS = ['Não gosta de fígado', 'Não gosta de legumes cozidos', 'Não come peixe', 'Não gosta de leite puro', 'Sem aversões relatadas']
const ALLERGENS = ['Camarão e frutos do mar', 'Amendoim', 'Ovo', 'Proteína do leite']
const EVENT_TEMPLATES: Omit<ScriptEvent, 'month'>[] = [
  { type: 'financial', title: 'Perdeu parte da renda familiar', report: 'Ficou difícil comprar tudo o que estava no plano.' },
  { type: 'holiday', title: 'Festas de fim de ano', report: 'Tive várias confraternizações e saí da rotina.' },
  { type: 'motivation_drop', title: 'Desânimo com os resultados', report: 'Achei que ia ver resultado mais rápido e desanimei.' },
  { type: 'illness', title: 'Gripe forte', report: 'Fiquei uma semana doente, comendo pouco.' },
  { type: 'substance', title: 'Começou a usar um "chá emagrecedor" sem orientação', report: 'Uma amiga me indicou um chá que promete emagrecer rápido.' },
  { type: 'custom', title: 'Mudança de horário no trabalho', report: 'Mudei de turno e meus horários de refeição bagunçaram.' },
]
const BARRIER_KEYS = ['financial', 'emotional_eating', 'no_time', 'resistance', 'exercise_difficulty', 'skips_meals', 'ultraprocessed', 'unguided_supplements']

export type GenOptions = {
  count: number
  categories: string[] | null       // null = todas
  complexity: 'simple' | 'moderate' | 'complex'
  seed?: number
}

export type GeneratedCase = {
  case: Omit<CaseRow, 'created_by' | 'institution_id' | 'created_at' | 'updated_at' | 'class_id' | 'status'>
  conditions: Omit<CaseCondition, 'id' | 'case_id'>[]
  labs: Omit<CaseLab, 'id' | 'case_id'>[]
  script: CaseScript
}

export function generateCases(catalog: (CatalogCondition & { detail_options?: string[] | null })[], o: GenOptions): GeneratedCase[] {
  const r = mulberry(o.seed ?? Math.floor(Math.random() * 2 ** 31))
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const between = (a: number, b: number) => a + r() * (b - a)
  const int = (a: number, b: number) => Math.floor(between(a, b + 1))
  const byCode = new Map(catalog.map((c) => [c.code, c]))
  const pool = catalog.filter((c) => !DERIVED.has(c.code) && (!o.categories || o.categories.includes(c.category))).map((c) => c.code)
  if (!pool.length) return []
  const queue: string[] = []
  const refill = () => { const s = [...pool]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]] } queue.push(...s) }
  const [minC, maxC] = o.complexity === 'simple' ? [1, 2] : o.complexity === 'moderate' ? [2, 3] : [3, 5]
  const out: GeneratedCase[] = []

  for (let n = 0; n < o.count; n++) {
    if (!queue.length) refill()
    const primary = queue.shift()!
    const pr = RULES[primary] ?? {}
    const sex: Sex = pr.sex ?? (r() < 0.55 ? 'female' : 'male')
    const lo = Math.max(18, pr.minAge ?? 18), hi = Math.min(85, pr.maxAge ?? 80)
    const age = int(lo, Math.max(lo, hi))
    const codes: string[] = []
    const fits = (c: string) => {
      const ru = RULES[c] ?? {}
      if (codes.includes(c) || !byCode.has(c)) return false
      if (ru.sex && ru.sex !== sex) return false
      if ((ru.minAge ?? 0) > age || (ru.maxAge ?? 200) < age) return false
      return !EXCLUSIVE.some((g) => g.includes(c) && codes.some((x) => x !== c && g.includes(x)))
    }
    const add = (c: string, depth = 0): boolean => {
      if (codes.includes(c)) return true
      if (!fits(c) || depth > 3) return false
      codes.push(c)
      for (const group of RULES[c]?.requires ?? []) {
        if (group.some((g) => codes.includes(g))) continue
        const options = group.filter(fits)
        if (!options.length || !add(pick(options), depth + 1)) { codes.splice(codes.indexOf(c)); return false }
      }
      return true
    }
    if (!add(primary)) { add(pick(pool.filter(fits)) ?? 'hypertension') }
    const target = int(minC, maxC)
    for (let tries = 0; codes.length < target && tries < 40; tries++) add(pick(pool))

    // antropometria coerente com as condições
    const rules = codes.map((c) => RULES[c] ?? {})
    const wasting = rules.some((x) => x.wasting)
    const explicit = rules.map((x) => x.bmi).filter(Boolean) as [number, number][]
    let range: [number, number] = explicit.length ? explicit.reduce((a, b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])]) : wasting ? WASTE : [19.5, 33]
    if (range[0] > range[1]) range = explicit.sort((a, b) => a[0] - b[0])[0]
    if (wasting) range = explicit.length ? [Math.min(range[0], 17), Math.min(range[1], 23)] : WASTE  // condição consumptiva limita o IMC
    const bmi = between(range[0], range[1])
    const height = Math.round(sex === 'female' ? between(150, 174) : between(162, 189))
    const weight = Math.round(bmi * (height / 100) ** 2 * 10) / 10
    const finalBmi = weight / (height / 100) ** 2
    const derived = finalBmi < 16 ? 'malnutrition' : finalBmi < 18.5 ? 'underweight' : finalBmi >= 40 ? 'obesity_3' : finalBmi >= 35 ? 'obesity_2' : finalBmi >= 30 ? 'obesity_1' : finalBmi >= 25 ? 'overweight' : null
    if (derived && byCode.has(derived)) codes.push(derived)
    if (age >= 60 && byCode.has('elderly')) codes.push('elderly')
    const waist = Math.round((sex === 'female' ? 62 : 70) + (finalBmi - 20) * 2.4 + between(-3, 3))
    const activity: Activity = rules.find((x) => x.activity)?.activity ?? pick(['sedentary', 'sedentary', 'light', 'light', 'moderate', 'active'] as const)

    // exames: base normal + alterações das condições
    const labVals = new Map<LabKey, number>()
    for (const k of ['glucose', 'hba1c', 'tchol', 'ldl', 'hdl', 'tg', 'hb'] as LabKey[]) labVals.set(k, between(...LAB_DEF[k].normal))
    for (const ru of rules) for (const [k, [a, b]] of Object.entries(ru.labs ?? {}) as [LabKey, [number, number]][]) labVals.set(k, between(a, b))
    if (labVals.has('ldl') && labVals.has('hdl') && labVals.has('tg')) labVals.set('tchol', Math.max(labVals.get('tchol')!, labVals.get('ldl')! + labVals.get('hdl')! + labVals.get('tg')! / 5))
    const labs = [...labVals].map(([k, v]) => {
      const d = LAB_DEF[k]
      return { analyte: d.analyte, value: Math.round(v * 10 ** d.dec) / 10 ** d.dec, unit: d.unit, ref_low: d.low, ref_high: d.high, ref_text: null, collected_label: 'Avaliação inicial' }
    })

    const plural = (n: number, one: string, many: string) => `Há ${n} ${n === 1 ? one : many}`
    const sinceFor = (c: string): string | null => {
      if (DERIVED.has(c)) return null
      if (CONGENITAL.has(c)) return 'Desde a infância'
      if (c === 'diabetes_1') return `Desde os ${int(5, Math.min(25, age - 1))} anos`
      if (ACUTE.has(c)) return plural(int(1, 8), 'semana', 'semanas')
      if (c.startsWith('cancer_') || ['leukemia', 'lymphoma', 'myeloma'].includes(c)) return plural(int(2, 18), 'mês', 'meses')
      return r() < 0.3 ? plural(int(2, 11), 'mês', 'meses') : plural(int(1, Math.max(1, Math.min(15, age - 18))), 'ano', 'anos')
    }
    const sev = (): CaseCondition['severity'] => { const x = r(); return x < 0.35 ? 'mild' : x < 0.8 ? 'moderate' : 'severe' }
    const conditions = codes.map((c) => {
      const cat = byCode.get(c)!
      const detail = cat.detail_options?.length ? pick(cat.detail_options) : null
      return { condition_code: c, custom_name: null, severity: DERIVED.has(c) ? 'moderate' as const : sev(), since: sinceFor(c), symptoms: null, notes: null, detail }
    })

    const restrictions = [codes.includes('celiac') && 'Sem glúten', codes.includes('lactose_intolerance') && 'Sem lactose', codes.includes('phenylketonuria') && 'Restrição de fenilalanina', r() < 0.08 && 'Vegetariana(o)'].filter(Boolean).join('; ')
    const tubeFed = codes.some((c) => ['enteral_tube', 'gastrostomy', 'parenteral'].includes(c))
    const names = codes.map((c) => byCode.get(c)!.name)
    const anam: Anamnesis = {
      chief_complaint: pr.complaint ?? `Procura orientação nutricional por ${byCode.get(primary)!.name.toLowerCase()}.`,
      history: `Paciente fictício com ${names.filter((_, i) => !DERIVED.has(codes[i])).join(', ').toLowerCase()}. Acompanhamento médico regular.`,
      family_history: pick(['Mãe com hipertensão', 'Pai com diabetes tipo 2', 'Avó com câncer de intestino', 'Sem histórico relevante', 'Irmão com obesidade']),
      medications: [...new Set(rules.map((x) => x.med).filter(Boolean))].join('; ') || 'Não usa medicamentos de uso contínuo',
      supplements: r() < 0.2 ? 'Usa suplemento por conta própria (não sabe informar a composição)' : 'Não usa',
      allergies: codes.includes('food_allergy') ? pick(ALLERGENS) : 'Nega alergias alimentares',
      restrictions: restrictions || 'Sem restrições',
      preferences: pick(PREFS), aversions: pick(AVERS),
      intestinal: codes.includes('chronic_constipation') ? 'Evacua a cada 4–5 dias' : pick(['Regular, diário', 'Irregular', 'Tende à constipação', 'Fezes amolecidas com frequência']),
      sleep: pick(['Dorme cerca de 7 horas', 'Dorme mal, acorda várias vezes', 'Dorme 5 horas por noite', 'Sono regular']),
      water: pick(['Cerca de 1 litro por dia', 'Cerca de 2 litros por dia', 'Bebe pouca água', 'Prefere sucos e refrigerantes']),
      alcohol: codes.includes('alcohol_use') ? 'Consumo diário de bebida alcoólica' : pick(['Não consome', 'Socialmente aos fins de semana', 'Raramente']),
      smoking: pick(['Nunca fumou', 'Ex-tabagista', 'Fumante', 'Nunca fumou']),
      physical_activity: activity === 'sedentary' ? 'Não pratica atividade física' : activity === 'very_active' ? 'Treina diariamente' : pick(['Caminhada 2 vezes por semana', 'Musculação 3 vezes por semana', 'Anda de bicicleta para o trabalho']),
      food_recall: tubeFed ? 'Alimentação por via enteral/parenteral definida pela equipe; avaliar volume, tolerância e possibilidade de via oral.' : pick(RECALLS),
      systolic_bp: String(codes.includes('hypertension') ? int(140, 165) : int(108, 132)),
      diastolic_bp: String(codes.includes('hypertension') ? int(90, 102) : int(68, 84)),
    }

    const nonDerived = conditions.filter((c) => !DERIVED.has(c.condition_code))
    const severe = nonDerived.filter((c) => c.severity === 'severe').length
    const difficulty: CaseRow['difficulty'] = nonDerived.length >= 4 || severe >= 2 ? 'advanced' : nonDerived.length >= 2 || severe ? 'intermediate' : 'basic'
    const barriers = [...new Set([...(codes.some((c) => ['binge_eating', 'depression', 'anxiety', 'bulimia'].includes(c)) ? ['emotional_eating'] : []), ...Array.from({ length: int(0, 2) }, () => pick(BARRIER_KEYS))])]
    const usedMonths = new Set<number>()
    const events: ScriptEvent[] = Array.from({ length: int(0, 2) }, () => {
      let m = int(2, 11); while (usedMonths.has(m)) m = int(2, 11)
      usedMonths.add(m)
      const t = pick(EVENT_TEMPLATES)
      return { month: m, ...t }
    }).sort((a, b) => a.month - b.month)
    if (events.some((e) => e.type === 'substance')) barriers.push('unguided_supplements')

    // objetivo principal: condições consumptivas/críticas têm prioridade sobre as demais
    const goal = rules.find((x) => x.wasting && x.goal)?.goal ?? pr.goal ?? rules.find((x) => x.goal)?.goal ?? `Acompanhamento nutricional de ${byCode.get(primary)!.name.toLowerCase()}`
    const first = sex === 'female' ? pick(F_NAMES) : pick(M_NAMES)
    const avatar: Avatar = { skin: pick(SKIN_TONES), hair: pick(HAIR_STYLES).id, hairColor: age >= 62 && r() < 0.6 ? HAIR_COLORS[4] : pick(HAIR_COLORS.slice(0, 4)), top: pick(TOP_COLORS), bg: pick(BG_COLORS), glasses: r() < (age > 45 ? 0.55 : 0.25) }

    out.push({
      case: {
        id: crypto.randomUUID(), difficulty, full_name: `${first} ${pick(SURNAMES)} ${pick(SURNAMES)}`, age, sex, gender_note: null,
        occupation: age >= 65 ? 'Aposentada(o)' : codes.includes('athlete') ? 'Atleta amador(a)' : pick(JOBS), city: pick(CITIES), marital_status: pick(MARITAL),
        work_routine: codes.includes('shift_worker') ? 'Trabalha das 22h às 6h, seis noites por semana' : age >= 65 ? 'Rotina em casa, com apoio da família' : pick(['Trabalha das 8h às 18h, almoça fora', 'Trabalha em casa, horários flexíveis', 'Rotina corrida, faz refeições rápidas', 'Estuda à noite e trabalha de dia']),
        socioeconomic: pick(SOCIO), activity_level: activity, eating_habits: pick(['Pula o café da manhã com frequência', 'Come assistindo TV', 'Faz as refeições em casa com a família', 'Belisca ao longo do dia', 'Consome muitos alimentos ultraprocessados']),
        avatar, height_cm: height, weight_kg: weight, waist_cm: waist, hip_cm: Math.round(waist + between(8, 18)), arm_cm: Math.round(between(23, 36)), abdominal_cm: Math.round(waist + between(2, 6)),
        body_fat_pct: null, muscle_mass_kg: null, weight_history: [{ label: 'Há 1 ano', weight_kg: Math.round((weight + between(-6, 6)) * 10) / 10 }],
        anamnesis: anam, primary_goal: goal,
        secondary_goals: rules.map((x) => x.goal).filter((g, i, a) => g && g !== goal && a.indexOf(g) === i).slice(0, 2) as string[], indicators: labs.filter((l) => l.ref_high != null && l.value > l.ref_high || l.ref_low != null && l.value < l.ref_low).map((l) => l.analyte).slice(0, 4),
      },
      conditions,
      labs,
      script: {
        adherence_profile: pick(['high', 'moderate', 'moderate', 'low'] as const), barriers,
        habitual_intake_factor: Math.round((finalBmi >= 27 ? between(1.12, 1.35) : wasting ? between(0.7, 0.9) : between(0.95, 1.15)) * 100) / 100,
        response_factor: Math.round(between(0.8, 1.2) * 100) / 100, variability: Math.round(between(0.05, 0.15) * 100) / 100, events,
        success_criteria: null, intervention_criteria: codes.some((c) => RULES[c]?.wasting) ? 'Perda de peso adicional > 5% ou piora do apetite: discutir encaminhamento e revisão da terapia nutricional.' : null,
        attention_points: null, teacher_notes: 'Paciente gerado automaticamente. Dados e exames são fictícios: revise antes de liberar para a turma.',
      },
    })
  }
  return out
}
