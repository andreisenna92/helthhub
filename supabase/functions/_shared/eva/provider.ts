// Camada de provedor de IA. Sem chave configurada, a Eva NÃO finge ter IA: informa que a conversa livre está desativada.
// Segredos (somente no servidor): EVA_AI_PROVIDER=anthropic, EVA_AI_API_KEY, EVA_AI_MODEL (opcional).

export type ChatTurn = { role: 'user' | 'assistant'; content: string }
export type AiProvider = { name: string; model: string; complete: (system: string, turns: ChatTurn[]) => Promise<string> }

export function getProvider(env: (k: string) => string | undefined): AiProvider | null {
  const name = (env('EVA_AI_PROVIDER') ?? 'anthropic').toLowerCase()
  const key = env('EVA_AI_API_KEY')
  if (!key) return null
  if (name === 'anthropic') {
    const model = env('EVA_AI_MODEL') || 'claude-sonnet-5-5'
    return {
      name, model,
      async complete(system, turns) {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, max_tokens: 1200, system, messages: turns }),
        })
        if (!res.ok) throw new Error(`Provedor de IA respondeu ${res.status}`)
        const data = await res.json()
        return (data.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim()
      },
    }
  }
  return null
}
