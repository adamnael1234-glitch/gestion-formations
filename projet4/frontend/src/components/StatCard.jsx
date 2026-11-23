export default function StatCard({ titre, valeur, icon = '◈', couleur = 'primary', sousTexte }) {
  return (
    <div className="card shadow-sm h-100">
      <div className="card-body d-flex align-items-center">
        <div className={`stat-icon rounded-circle bg-${couleur} bg-opacity-10 text-${couleur} d-flex align-items-center justify-content-center me-3`} style={{ width: 48, height: 48, fontSize: 22 }}>
          {icon}
        </div>
        <div>
          <div className="text-muted small text-uppercase">{titre}</div>
          <div className="fs-3 fw-bold">{valeur ?? '—'}</div>
          {sousTexte && <div className="text-muted small">{sousTexte}</div>}
        </div>
      </div>
    </div>
  )
}
