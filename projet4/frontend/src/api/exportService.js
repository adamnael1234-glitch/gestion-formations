import api from './axios'

const NOMS = {
  formations: 'formations.xlsx',
  formateurs: 'formateurs.xlsx',
  inscriptions: 'inscriptions.xlsx',
  presences: 'presences.xlsx',
}

export function exporterEntite(entite) {
  return api.get(`/export/${entite}/`, { params: { export_format: 'xlsx' }, responseType: 'blob' }).then(r => {
    const url = URL.createObjectURL(r.data)
    const a = document.createElement('a')
    a.href = url
    a.download = NOMS[entite] || `${entite}.xlsx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
}
