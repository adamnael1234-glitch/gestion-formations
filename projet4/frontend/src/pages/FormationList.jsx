import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { listerFormations, supprimerFormation } from '../api/formationService'
import { useDebounce } from '../hooks/useDebounce'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import ConfirmModal from '../components/ConfirmModal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { messageErreur } from '../api/axios'

export default function FormationList() {
  const [data, setData] = useState({ results: [], count: 0 })
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [search, setSearch] = useState('')
  const [statut, setStatut] = useState('')
  const [page, setPage] = useState(1)
  const [aSupprimer, setASupprimer] = useState(null)
  const navigate = useNavigate()
  const debouncedSearch = useDebounce(search)

  const charger = useCallback(() => {
    setLoading(true)
    const params = { page, ordering: '-date_debut' }
    if (debouncedSearch) params.search = debouncedSearch
    if (statut) params.statut = statut
    listerFormations(params)
      .then(res => setData(res.data))
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [page, debouncedSearch, statut])

  useEffect(() => { charger() }, [charger])
  useEffect(() => { setPage(1) }, [debouncedSearch, statut])

  const totalPages = Math.ceil((data.count || 0) / 10)

  const confirmerSuppression = async () => {
    try {
      await supprimerFormation(aSupprimer.id)
      setSucces(texte('message.formationSupprimee'))
      setASupprimer(null)
      charger()
    } catch (e) {
      setErreur(messageErreur(e))
      setASupprimer(null)
    }
  }

  return (
    <div>
      <PageHeader
        titleKey="page.formations.titre"
        subtitleKey="page.formations.sousTitre"
        actions={<Link to="/formations/nouvelle" className="btn btn-primary">+ {texte('nav.nouvelleFormation')}</Link>}
      />

      {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}
      {succes && <Alert type="success" message={succes} onClose={() => setSucces('')} />}

      <div className="row g-2 mb-3">
        <div className="col-md-6">
          <SearchBar value={search} onChange={setSearch} placeholder={`${texte('common.rechercher')} — ${texte('champ.titre')}…`} />
        </div>
        <div className="col-md-3">
          <select className="form-select" value={statut} onChange={e => setStatut(e.target.value)} aria-label={texte('champ.statut')}>
            <option value="">{texte('common.tousStatuts')}</option>
            {['planifiee', 'en_cours', 'terminee', 'annulee'].map(s => (
              <option key={s} value={s}>{texte(`statut.${s}`)}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? <Loader /> : (
        <>
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>{texte('champ.titre')}</th><th>{texte('champ.dateDebut')}</th><th>{texte('champ.dateFin')}</th><th>{texte('champ.dureeHeures')}</th>
                  <th>{texte('champ.capacite')}</th><th>{texte('champ.places')}</th><th>{texte('champ.statut')}</th><th>{texte('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {data.results.length === 0 && (
                  <tr><td colSpan="8" className="text-center text-muted py-4"><Bilingue cle="vide.aucuneFormation" className="bilingue-inline" /></td></tr>
                )}
                {data.results.map(f => {
                  const pct = Math.min(100, (f.nb_inscrits_actifs / f.capacite) * 100)
                  return (
                    <tr key={f.id}>
                      <td>
                        <Link to={`/formations/${f.id}`} className="text-decoration-none fw-semibold">{f.titre}</Link>
                        {f.formateurs?.length > 0 && (
                          <div className="text-muted small">
                            {f.formateurs.map(fo => `${fo.prenom} ${fo.nom}`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td>{formatDate(f.date_debut)}</td>
                      <td>{formatDate(f.date_fin)}</td>
                      <td>{f.duree} h</td>
                      <td>{f.capacite}</td>
                      <td style={{ minWidth: 110 }}>
                        <div className="d-flex align-items-center gap-2">
                          <div className="progress flex-grow-1" style={{ height: 8 }}>
                            <div className={`progress-bar ${pct >= 100 ? 'bg-danger' : 'bg-success'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <small>{f.nb_inscrits_actifs}/{f.capacite}</small>
                        </div>
                      </td>
                      <td><StatusBadge type="formation" statut={f.statut} /></td>
                      <td className="text-nowrap">
                        <Link to={`/formations/${f.id}`} className="btn btn-sm btn-outline-primary me-1">{texte('common.detail')}</Link>
                        <Link to={`/formations/${f.id}/modifier`} className="btn btn-sm btn-outline-secondary me-1">{texte('common.modifier')}</Link>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => setASupprimer(f)}>{texte('common.supprimer')}</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </>
      )}

      <ConfirmModal
        show={!!aSupprimer}
        onHide={() => setASupprimer(null)}
        onConfirm={confirmerSuppression}
        titre={texte('common.supprimer')}
        message={aSupprimer && `Voulez-vous vraiment supprimer « ${aSupprimer.titre} » ? Cette action est irréversible.`}
      />
    </div>
  )
}
