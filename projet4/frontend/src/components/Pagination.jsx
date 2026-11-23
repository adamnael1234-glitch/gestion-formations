import { texte } from '../i18n/textes'

export default function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null
  const pages = []
  const start = Math.max(1, page - 2)
  const end = Math.min(totalPages, page + 2)
  for (let i = start; i <= end; i++) pages.push(i)

  return (
    <nav aria-label="Pagination">
      <ul className="pagination justify-content-center">
        <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
          <button className="page-link" onClick={() => onPage(page - 1)}>{texte('common.precedent')}</button>
        </li>
        {start > 1 && <li className="page-item disabled"><span className="page-link">…</span></li>}
        {pages.map(p => (
          <li key={p} className={`page-item ${p === page ? 'active' : ''}`}>
            <button className="page-link" onClick={() => onPage(p)}>{p}</button>
          </li>
        ))}
        {end < totalPages && <li className="page-item disabled"><span className="page-link">…</span></li>}
        <li className={`page-item ${page >= totalPages ? 'disabled' : ''}`}>
          <button className="page-link" onClick={() => onPage(page + 1)}>{texte('common.suivant')}</button>
        </li>
      </ul>
    </nav>
  )
}
