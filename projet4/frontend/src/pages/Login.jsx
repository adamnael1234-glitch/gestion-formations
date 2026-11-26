import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { messageErreur } from '../api/axios'
import { useAuth } from '../auth/AuthContext'
import Logo from '../components/Logo'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { PageDecoration } from '../components/Motifs'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login') // 'login' | 'setup'
  const [needsSetup, setNeedsSetup] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [erreur, setErreur] = useState('')
  const [chargement, setChargement] = useState(false)

  useEffect(() => {
    if (user) { navigate('/', { replace: true }); return }
    api.get('/auth/setup/')
      .then(r => { if (r.data.needs_setup) setNeedsSetup(true) })
      .catch(() => {})
  }, [user, navigate])

  useEffect(() => { if (needsSetup) setMode('setup') }, [needsSetup])

  const soumettre = async e => {
    e.preventDefault()
    setErreur('')
    setChargement(true)
    try {
      if (mode === 'setup') {
        await api.post('/auth/setup/', { username, password, email })
      } else {
        await login(username, password)
      }
      navigate('/', { replace: true })
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setChargement(false)
    }
  }

  return (
    <div className="login-page">
      <PageDecoration />
      <div className="login-card">
        <div className="text-center mb-4">
          <Logo height={72} />
          <h4 className="mt-3 mb-0"><Bilingue cle="app.titre" className="bilingue-inline" /></h4>
          <small className="text-muted">
            <Bilingue cle={mode === 'setup' ? 'auth.setupTitre' : 'auth.loginTitre'} inline />
          </small>
        </div>

        {erreur && <div className="alert alert-danger py-2">{erreur}</div>}

        <form onSubmit={soumettre}>
          <div className="mb-3">
            <label className="form-label"><Bilingue cle="auth.username" inline /></label>
            <input
              className="form-control" value={username} onChange={e => setUsername(e.target.value)}
              autoComplete="username" required autoFocus
            />
          </div>
          {mode === 'setup' && (
            <div className="mb-3">
              <label className="form-label"><Bilingue cle="auth.email" inline /></label>
              <input
                className="form-control" type="email" value={email}
                onChange={e => setEmail(e.target.value)} autoComplete="email"
              />
            </div>
          )}
          <div className="mb-4">
            <label className="form-label"><Bilingue cle="auth.password" inline /></label>
            <input
              className="form-control" type="password" value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={mode === 'setup' ? 'new-password' : 'current-password'} required
            />
          </div>
          <button className="btn btn-primary w-100 btn-zellige" disabled={chargement}>
            {chargement ? texte('common.chargement') : texte(mode === 'setup' ? 'auth.creerCompte' : 'auth.demarrer')}
          </button>
        </form>

        {!needsSetup && mode === 'login' && (
          <div className="text-center mt-3">
            <button type="button" className="btn btn-link btn-sm p-0" onClick={() => { setMode('login'); setErreur('') }}>
              <Bilingue cle="auth.oublie" inline />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
