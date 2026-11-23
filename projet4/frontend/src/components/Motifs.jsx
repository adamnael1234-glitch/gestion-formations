export function PageDecoration() {
  return <div className="zellige-page-decoration" aria-hidden="true" />
}

export function Frise({ className = '' }) {
  return <div className={`zellige-ribbon ${className}`} aria-hidden="true" />
}

export function SeparateurZellige({ className = '' }) {
  return (
    <div className={`zellige-separator ${className}`} aria-hidden="true">
      <span />
      <svg viewBox="0 0 40 40" focusable="false">
        <path d="M20 1 25 14 39 20 25 26 20 39 15 26 1 20 15 14Z" fill="#C9A227" />
        <path d="m20 8 4 8 8 4-8 4-4 8-4-8-8-4 8-4Z" fill="#7E131B" />
        <path d="m20 14 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="#FBF6EA" />
      </svg>
      <span />
    </div>
  )
}
