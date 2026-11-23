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
