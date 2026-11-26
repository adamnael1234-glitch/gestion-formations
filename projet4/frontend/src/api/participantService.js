import api from './axios'

export function listerParticipants(params = {}) {
  return api.get('/participants/', { params })
}
export function detailParticipant(id) {
  return api.get(`/participants/${id}/`)
}
export function creerParticipant(data) {
  return api.post('/participants/', data)
}
export function modifierParticipant(id, data) {
  return api.patch(`/participants/${id}/`, data)
}
export function supprimerParticipant(id) {
  return api.delete(`/participants/${id}/`)
}
export function tauxPresenceParticipant(id) {
  return api.get(`/participants/${id}/taux-presence/`)
}
export function importerParticipants(fichier) {
  const form = new FormData()
  form.append('fichier', fichier)
  return api.post('/participants/importer-csv/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}
export function exporterParticipants() {
  return api.get('/export/participants/', { params: { export_format: 'xlsx' }, responseType: 'blob' })
}
