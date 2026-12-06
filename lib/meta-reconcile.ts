import { fetchHistoricalLeads, fetchFormQuestions } from '@/lib/meta'
import { ingestMetaLead } from '@/lib/meta-ingest'

/**
 * Pulls recent leads from every connected Meta form and saves the ones that are missing (duplicates are ignored).
 * Used by the daily job (last 3 days) and after the CRM Kill Switch is switched on again (back to when it was switched off).
 * Server only. The caller decides whether the CRM switch allows it: ingestMetaLead also refuses while the switch is off.
 */
export async function runLeadReconcile(db: any, daysBack: number): Promise<{
  projectsReconciled: number; totalLeadsChecked: number; newLeadsRecovered: number
  details: { project: string; checked: number; recovered: number }[]
}> {
  const { data: integrations, error } = await db
    .from('project_integrations')
    .select('project_id, page_name, access_token, projects(name)')
    .eq('is_connected', true)
  if (error || !integrations || integrations.length === 0) return { projectsReconciled: 0, totalLeadsChecked: 0, newLeadsRecovered: 0, details: [] }

  let totalChecked = 0
  let totalRecovered = 0
  const details: { project: string; checked: number; recovered: number }[] = []

  for (const integration of integrations) {
    if (!integration.access_token) continue
    const projectId = integration.project_id
    const projectName = (integration.projects as any)?.name || integration.page_name || 'Project'
    const { data: forms } = await db.from('meta_forms').select('form_id').eq('project_id', projectId)
    const formIds = (forms || []).map((f: any) => f.form_id)
    if (formIds.length === 0) continue

    let checked = 0
    let recovered = 0
    for (const fid of formIds) {
      const questions = await fetchFormQuestions(fid, integration.access_token)
      const pull = await fetchHistoricalLeads(fid, integration.access_token, 100, daysBack, questions)
      if (!pull.success || !pull.leads) continue
      checked += pull.leads.length
      for (const lead of pull.leads) {
        const result = await ingestMetaLead(db, {
          lead, formId: fid, projectId, projectName, origin: 'reconciled', questions,
          note: 'recovered by reconciliation',
        })
        if (result.outcome === 'inserted' || result.outcome === 'appended') recovered += 1
      }
    }
    totalChecked += checked
    totalRecovered += recovered
    details.push({ project: projectName, checked, recovered })
  }
  return { projectsReconciled: integrations.length, totalLeadsChecked: totalChecked, newLeadsRecovered: totalRecovered, details }
}

/** How many days back to look after the CRM switch was off since `offSince` (ISO). At least 3 (the daily window), at most 30. */
export function catchUpDays(offSince: string | null, now = Date.now()): number {
  const t = offSince ? new Date(offSince).getTime() : NaN
  if (!Number.isFinite(t) || t > now) return 3
  return Math.min(30, Math.max(3, Math.ceil((now - t) / 86400000) + 1))
}
