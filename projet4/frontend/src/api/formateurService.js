import api from './axios'

export function listerFormateurs(params = {}) {
  return api.get('/formateurs/', { params })
}
export function detailFormateur(id) {
  return api.get(`/formateurs/${id}/`)
}
export function creerFormateur(data) {
  return api.post('/formateurs/', data)
}
export function modifierFormateur(id, data) {
  return api.patch(`/formateurs/${id}/`, data)
}
export function supprimerFormateur(id) {
  return api.delete(`/formateurs/${id}/`)
}
export function formationsFormateur(id) {
  return api.get(`/formateurs/${id}/formations/`)
}
