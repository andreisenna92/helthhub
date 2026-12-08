/** Formata centavos já convertidos em reais no padrão brasileiro. */
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
