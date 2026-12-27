import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useNavigate } from 'react-router-dom'
import { sb } from './supabase'
import type { InstitutionMembership, Membership, Profile, Role } from './types'

type AuthState = {
  loading: boolean
  session: Session | null
  profile: Profile | null
  classes: Membership[]
  institutions: InstitutionMembership[]
  role: Role | null
  isAdmin: boolean
  pendingError: string | null
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

/**
 * Intenção guardada no cadastro (user_metadata). É aplicada no primeiro acesso com sessão,
 * o que funciona com ou sem confirmação de e-mail ativada no Supabase.
 */
async function applyPendingIntent(session: Session, hasMemberships: boolean): Promise<string | null> {
  const meta = session.user.user_metadata as Record<string, string | undefined>
  if (hasMemberships || !meta.signup_role || meta.intent_applied) return null
  try {
    if (meta.signup_role === 'teacher' && meta.institution_name && meta.class_name) {
      const { error } = await sb().rpc('create_institution', { p_name: meta.institution_name, p_class_name: meta.class_name, p_term: meta.class_term ?? null })
      if (error) throw error
    } else if (meta.signup_role === 'student' && meta.join_code) {
      const { error } = await sb().rpc('join_class', { p_code: meta.join_code })
      if (error) throw error
    } else return null
    await sb().auth.updateUser({ data: { intent_applied: true } })
    return null
  } catch (e) {
    await sb().auth.updateUser({ data: { intent_applied: true } })
    return e instanceof Error ? e.message : 'Não foi possível concluir o cadastro na turma.'
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [classes, setClasses] = useState<Membership[]>([])
  const [institutions, setInstitutions] = useState<InstitutionMembership[]>([])
  const [pendingError, setPendingError] = useState<string | null>(null)
  const navigate = useNavigate()

  const load = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setClasses([]); setInstitutions([]); setLoading(false); return }
    const uid = s.user.id
    const fetchAll = () => Promise.all([
      sb().from('profiles').select('id,full_name,is_platform_admin').eq('id', uid).maybeSingle(),
      sb().from('class_members').select('class_id,role,classes(*)').eq('user_id', uid),
      sb().from('institution_members').select('institution_id,role,institutions(id,name)').eq('user_id', uid),
    ])
    let [p, c, i] = await fetchAll()
    const err = await applyPendingIntent(s, (c.data?.length ?? 0) + (i.data?.length ?? 0) > 0)
    if (err) setPendingError(err)
    else if (!(c.data?.length || i.data?.length) && (s.user.user_metadata as Record<string, unknown>).signup_role) [p, c, i] = await fetchAll()
    setProfile((p.data as Profile) ?? null)
    setClasses((c.data as unknown as Membership[]) ?? [])
    setInstitutions((i.data as unknown as InstitutionMembership[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    sb().auth.getSession().then(({ data }) => { setSession(data.session); load(data.session) })
    const { data: sub } = sb().auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') navigate('/redefinir-senha')
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') { setLoading(true); load(s) }
    })
    return () => sub.subscription.unsubscribe()
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const isTeacher = institutions.length > 0 || classes.some((c) => c.role === 'teacher')
  const role: Role | null = !session ? null : isTeacher ? 'teacher' : 'student'
  const meta = (session?.user.user_metadata ?? {}) as Record<string, string>
  const effectiveRole: Role | null = role === 'student' && !classes.length && meta.signup_role === 'teacher' ? 'teacher' : role

  const value: AuthState = {
    loading, session, profile, classes, institutions,
    role: effectiveRole,
    isAdmin: institutions.some((i) => i.role === 'admin') || !!profile?.is_platform_admin,
    pendingError,
    refresh: () => load(session),
    signOut: async () => { await sb().auth.signOut() },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth fora do AuthProvider')
  return v
}
