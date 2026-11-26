export default function StatCard({ titre, valeur, icon = '◈', couleur = 'primary', sousTexte }) {
  return (
    <div className="card shadow-sm h-100 stat-card">
      <div className="card-body d-flex align-items-center">
        <div className={`stat-icon rounded-circle bg-${couleur} bg-opacity-10 text-${couleur} d-flex align-items-center justify-content-center me-3`} style={{ width: 52, height: 52, fontSize: 24 }}>
          <span className="stat-icon-pattern" aria-hidden="true" />
          <span className="stat-icon-glyph" aria-hidden="true">{icon}</span>
        </div>
        <div className="min-w-0">
          <div className="stat-card-title text-muted small text-uppercase">{titre}</div>
          <div className="stat-card-value">{valeur ?? '—'}</div>
          {sousTexte && <div className="text-muted small">{sousTexte}</div>}
        </div>
      </div>
    </div>
  )
}
