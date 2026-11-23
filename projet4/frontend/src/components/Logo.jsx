export default function Logo({ className = '', height = 48 }) {
  return (
    <img
      src="/logo.png"
      alt="Insigne des Forces Auxiliaires du Maroc"
      className={className}
      style={{ height, width: 'auto' }}
      draggable={false}
    />
  )
}
