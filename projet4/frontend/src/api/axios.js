import axios from 'axios'

function getCookie(nom) {
  const m = document.cookie.match(new RegExp('(?:^|; )' + nom + '=([^;]*)'))
  return m ? decodeURIComponent(m[1]) : null
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

// CSRF : ajoute le token du cookie sur les methodes non sures
api.interceptors.request.use(config => {
  const methode = (config.method || 'get').toLowerCase()
  if (!['get', 'head', 'options', 'trace'].includes(methode)) {
    const token = getCookie('csrftoken')
    if (token) config.headers['X-CSRFToken'] = token
  }
  return config
})

// Session expiree / non authentifie -> retour a la page de login
api.interceptors.response.use(
  res => res,
  error => {
    const detail = error.response?.data?.detail || ''
    const nonAuth = error.response?.status === 401 ||
      (error.response?.status === 403 && /authentification|credentials/i.test(detail))
    if (nonAuth) {
      const url = error.config?.url || ''
      const publicUrls = ['/auth/login', '/auth/setup', '/auth/me', '/auth/csrf']
      if (!publicUrls.some(u => url.includes(u)) && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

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
