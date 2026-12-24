// frontend/src/lib/claude.ts
//
// Accès de Claude à Omni Eye. Supabase tient le serveur OAuth ; Omni Eye n'a
// que la page de consentement (ConsentPage) et la liste des accès accordés.
import { supabase } from './supabase'

export const CONNECTOR_URL = `${window.location.origin}/api/mcp`

// N'importe qui peut enregistrer une application auprès du serveur OAuth, sous
// le nom de son choix : seule l'adresse de retour prouve que c'est Claude.
const CLAUDE_ORIGINS = ['https://claude.ai', 'https://claude.com']

export function isClaudeUrl(url: string): boolean {
  return URL.canParse(url) && CLAUDE_ORIGINS.includes(new URL(url).origin)
}

export type AccessRequest = { status: 'pending'; account: string } | { status: 'granted'; redirectUrl: string }

function redirectTo(url: string): string {
  if (!isClaudeUrl(url)) throw new Error("Cette demande ne vient pas de Claude. Rien n'a été partagé.")
  return url
}

export async function accessRequest(authorizationId: string): Promise<AccessRequest> {
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId)
  if (error) throw error
  if ('redirect_url' in data) return { status: 'granted', redirectUrl: redirectTo(data.redirect_url) }
  redirectTo(data.redirect_uri)
  return { status: 'pending', account: data.user.email }
}

export async function answerAccessRequest(authorizationId: string, approved: boolean): Promise<string> {
  const answer = approved ? 'approveAuthorization' : 'denyAuthorization'
  const { data, error } = await supabase.auth.oauth[answer](authorizationId, { skipBrowserRedirect: true })
  if (error) throw error
  return redirectTo(data.redirect_url)
}

export async function claudeAccesses() {
  const { data, error } = await supabase.auth.oauth.listGrants()
  if (error) throw error
  return data
}

export async function revokeClaudeAccesses(): Promise<void> {
  for (const { client } of await claudeAccesses()) {
    const { error } = await supabase.auth.oauth.revokeGrant({ clientId: client.id })
    if (error) throw error
  }
}
