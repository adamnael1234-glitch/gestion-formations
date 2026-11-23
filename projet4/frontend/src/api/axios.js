import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: { 'Content-Type': 'application/json' },
})

// Normalise les erreurs DRF en objet { champ: [messages] } ou { detail: "..." }
export function extraireErreurs(error) {
  if (!error.response) {
    return { detail: "Erreur réseau : impossible de contacter le serveur." }
  }
  const data = error.response.data
  if (data && typeof data === 'object') {
    // DRF renvoie parfois { non_field_errors: [...] }
    return data
  }
  return { detail: `Erreur ${error.response.status}` }
}

export function messageErreur(error) {
  const errs = extraireErreurs(error)
  if (errs.detail) return errs.detail
  return Object.entries(errs)
    .map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(', ') : v}`)
    .join(' | ')
}

export default api
