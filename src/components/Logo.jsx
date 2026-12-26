export default function Logo({ light = false, onClick }) {
  return (
    <a
      href="#/"
      className={`logo${light ? ' logo--light' : ''}`}
      aria-label="KANA — kembali ke beranda"
      onClick={onClick}
    >
      <svg className="logo__mark" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 1.5c.7 5.9 4.6 9.8 10.5 10.5-5.9.7-9.8 4.6-10.5 10.5C11.3 16.6 7.4 12.7 1.5 12 7.4 11.3 11.3 7.4 12 1.5Z"
          fill="currentColor"
        />
      </svg>
      <span className="logo__word">KANA</span>
    </a>
  )
}
