import api from './axios'

export function listerPresences(params = {}) {
  return api.get('/presences/', { params })
}
export function creerPresence(data) {
  return api.post('/presences/', data)
}
export function modifierPresence(id, data) {
  return api.patch(`/presences/${id}/`, data)
}
export function supprimerPresence(id) {
  return api.delete(`/presences/${id}/`)
}
