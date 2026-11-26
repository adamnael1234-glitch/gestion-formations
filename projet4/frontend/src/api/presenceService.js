import api from './axios'

export function listerPresences(params = {}) {
  return api.get('/presences/', { params })
}
export function creerPresence(data) {
  return api.post('/presences/', data)
}
export function initialiserPresences(data, config = {}) {
  return api.post('/presences/initialiser/', data, config)
}
export function modifierPresence(id, data, config = {}) {
  return api.patch(`/presences/${id}/`, data, config)
}
export function exporterRapportPresences(params) {
  return api.get('/presences/rapport-excel/', { params, responseType: 'blob' })
}
export function supprimerPresence(id) {
  return api.delete(`/presences/${id}/`)
}
