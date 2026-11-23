import api from './axios'

export function getStatistiques() {
  return api.get('/statistiques/')
}
