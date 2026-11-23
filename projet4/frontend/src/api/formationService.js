import api from './axios'

export function listerFormations(params = {}) {
  return api.get('/formations/', { params })
}
export function detailFormation(id) {
  return api.get(`/formations/${id}/`)
}
export function creerFormation(data) {
  return api.post('/formations/', data)
}
export function modifierFormation(id, data) {
  return api.put(`/formations/${id}/`, data)
}
export function supprimerFormation(id) {
  return api.delete(`/formations/${id}/`)
}
export function participantsFormation(id) {
  return api.get(`/formations/${id}/participants/`)
}
export function placesFormation(id) {
  return api.get(`/formations/${id}/places/`)
}
