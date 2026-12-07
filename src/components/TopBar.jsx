// Barra superior compartida por la bóveda y el Panel Admin.
// Las pestañas solo existen para administradores; para los demás la barra queda igual que antes.
export default function TopBar({ user, isAdmin, section, onSection, onLogout }) {
  return (
    <header className="topbar">
      <div className="brand">
        <i className="dot" />
        SafeNotes
      </div>

      {isAdmin && (
        <nav className="tabs" aria-label="Secciones">
          <button
            className={`tab ${section === "vault" ? "on" : ""}`}
            aria-current={section === "vault" ? "page" : undefined}
            onClick={() => onSection("vault")}
          >
            Mi bóveda
          </button>
          <button
            className={`tab ${section === "admin" ? "on" : ""}`}
            aria-current={section === "admin" ? "page" : undefined}
            onClick={() => onSection("admin")}
          >
            Panel Admin
          </button>
        </nav>
      )}

      <div className="topbar-right">
        <span className="who-small">{user.display_name}</span>
        <button className="btn ghost sm" onClick={onLogout}>Cerrar sesión</button>
      </div>
    </header>
  );
}
