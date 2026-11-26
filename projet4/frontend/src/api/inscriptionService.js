import api from './axios'

export function listerInscriptions(params = {}) {
  return api.get('/inscriptions/', { params })
}
export function detailInscription(id) {
  return api.get(`/inscriptions/${id}/`)
}
export function creerInscription(data) {
  return api.post('/inscriptions/', data)
}
export function modifierInscription(id, data) {
  return api.patch(`/inscriptions/${id}/`, data)
}
export function annulerInscription(id) {
  return api.post(`/inscriptions/${id}/annuler/`)
}
export function reactiverInscription(id) {
  return api.post(`/inscriptions/${id}/reactiver/`)
}
export function supprimerInscription(id) {
  return api.delete(`/inscriptions/${id}/`)
}
