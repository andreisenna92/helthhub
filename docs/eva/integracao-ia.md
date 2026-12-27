# Eva · integração com inteligência artificial

A Eva já funciona sem IA: os **atalhos** respondem por regras, usando apenas os dados registrados, e dizem isso na resposta. A **conversa livre** só usa IA quando um provedor está configurado; sem ele, a Eva avisa que a função não está ativada e não inventa respostas.

## Como ativar
Nos segredos das Edge Functions do Supabase (Project Settings → Edge Functions → Secrets), crie:

| Segredo | Valor |
|---|---|
| `EVA_AI_PROVIDER` | `anthropic` |
| `EVA_AI_API_KEY` | chave da API do provedor (nunca no frontend) |
| `EVA_AI_MODEL` | opcional; padrão `claude-sonnet-5-5` |

Não é preciso publicar de novo: a função `eva-chat` lê os segredos a cada chamada. O cabeçalho da conversa passa a mostrar "Online".

## Segurança
- O contexto é montado no servidor com o token do próprio usuário: o RLS decide o que a Eva vê (o estudante nunca recebe o roteiro oculto do caso).
- O histórico (`eva_messages`) só é gravado pela função; cada pessoa lê e apaga apenas o próprio.
- Limite de 40 mensagens por pessoa por hora.
- As instruções fixas (supabase/functions/_shared/eva/prompt.ts) proíbem inventar dados, diagnosticar, prescrever e informar dosagens, e pedem que a resposta separe registrado, hipóteses e sugestões educacionais.

## Outros provedores
Implemente um novo `AiProvider` em `supabase/functions/_shared/eva/provider.ts` (função `complete(system, turns)`) e selecione-o por `EVA_AI_PROVIDER`.

## Perfil "paciente"
As instruções para o perfil paciente já existem, mas o Clinova ainda não tem esse tipo de conta; hoje os perfis são professor (e administrador da instituição) e estudante.
