const STATUS_PRIORITY = {
  empty: 0,
  low: 1,
  ok: 2,
  full: 3,
  overbooked: 4,
}

export const BALANCE_COLORS = {
  empty: '#A81E27',
  low: '#E67E22',
  ok: '#1B7A43',
  full: '#D4AF37',
  overbooked: '#7E131B',
}

export function getFormationStats(formations = []) {
  if (!Array.isArray(formations)) return []

  return formations.map(formation => {
    const inscrits = Number(
      formation.nb_inscrits_actifs ?? formation.nb_participants ?? formation.inscrits ?? 0
    ) || 0
    const capacite = Number(formation.capacite ?? 0) || 0
    const taux = capacite > 0 ? Number(((inscrits / capacite) * 100).toFixed(2)) : 0
    let status = 'ok'

    if (capacite === 0 && inscrits > 0) status = 'overbooked'
    else if (inscrits === 0) status = 'empty'
    else if (taux > 100) status = 'overbooked'
    else if (taux < 40) status = 'low'
    else if (taux >= 90) status = 'full'

    return {
      id: formation.id,
      titre: formation.titre || '',
      titreAr: formation.titreAr || formation.titre_ar || '',
      inscrits,
      capacite,
      taux,
      status,
      formationStatus: formation.statut || '',
    }
  }).sort((a, b) =>
    STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
    || a.taux - b.taux
    || a.titre.localeCompare(b.titre)
  )
}

export function getGlobalFillRate(formationStats = []) {
  const capaciteTotale = formationStats.reduce((total, formation) => total + formation.capacite, 0)
  const inscritsTotal = formationStats.reduce((total, formation) => total + formation.inscrits, 0)
  return capaciteTotale > 0 ? Number(((inscritsTotal / capaciteTotale) * 100).toFixed(2)) : 0
}
