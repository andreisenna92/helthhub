/** Formata centavos já convertidos em reais no padrão brasileiro. */
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Número no padrão brasileiro (vírgula decimal), arredondado a `d` casas. */
export const dec = (v: number | null | undefined, d = 1) =>
  v == null || Number.isNaN(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d })
