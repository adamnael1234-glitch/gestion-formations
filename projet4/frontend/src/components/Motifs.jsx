export function PageDecoration() {
  return <div className="zellige-page-decoration" aria-hidden="true" />
}

export function ZelligeRosette({ className = '', src = '/zellige-rosette.svg' }) {
  return (
    <img
      className={className}
      src={src}
      alt=""
      aria-hidden="true"
      draggable="false"
    />
  )
}

export function Frise({ className = '' }) {
  return <div className={`zellige-ribbon ${className}`} aria-hidden="true" />
}

export function SeparateurZellige({ className = '', motif = '/zellige-rosette.svg' }) {
  return (
    <div className={`zellige-separator ${className}`} aria-hidden="true">
      <span />
      <ZelligeRosette src={motif} />
      <span />
    </div>
  )
}
