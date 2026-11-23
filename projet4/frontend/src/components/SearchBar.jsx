import { texte } from '../i18n/textes'

export default function SearchBar({ value, onChange, placeholder, className = '' }) {
  return (
    <div className={`input-group ${className}`}>
      <span className="input-group-text" aria-hidden="true">⌕</span>
      <input
        type="text"
        className="form-control"
        placeholder={placeholder || texte('common.rechercher')}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
      {value && (
        <button className="btn btn-outline-secondary" onClick={() => onChange('')} type="button">
          {texte('common.effacer')}
        </button>
      )}
    </div>
  )
}
