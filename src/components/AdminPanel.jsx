import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import TopBar from "./TopBar.jsx";

const RANGES = [7, 14, 30];
const PAGE = 100;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const nf = new Intl.NumberFormat("es-MX");
const avgFmt = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// "2026-12-06" -> "6 dic" (se corta el texto a mano para que la zona horaria no corra el día)
const shortDate = (iso) => {
  const [, m, d] = String(iso).split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ""}`;
};
const fmtDate = (iso) => new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

const toErr = (e) => ({
  kind: e.status === 403 ? "forbidden" : e.status === 0 ? "network" : "other",
  message: e.message || "Ocurrió un error inesperado.",
});

function ErrorBox({ err, onRetry }) {
  return (
    <div className="err-box" role="alert">
      <p>
        {err.kind === "network"
          ? "No se pudo conectar con el servidor. Revisa tu conexión o que el backend esté despierto."
          : err.message}
      </p>
      <button className="btn ghost sm" onClick={onRetry}>Reintentar</button>
    </div>
  );
}

/** Gráfica de barras con CSS puro: sin librerías, así el build de Vercel no se complica. */
export function RegistrationsChart({ data, dim }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const step = data.length <= 7 ? 1 : data.length <= 14 ? 2 : 5;
  const showValues = data.length <= 14;
  return (
    <>
      <div
        className={`chart ${dim ? "dim" : ""}`}
        style={{ "--n": data.length }}
        role="img"
        aria-label={`Registros por día: ${total} en ${data.length} días`}
      >
        {data.map((d, i) => {
          const labeled = i % step === (data.length - 1) % step;
          const height = d.count === 0 ? 0 : Math.max(5, (d.count / max) * 100);
          return (
            <div className="col" key={d.date} title={`${shortDate(d.date)}: ${d.count} registro(s)`}>
              <div className="bar-area">
                <div
                  className={`bar ${d.count === 0 ? "zero" : ""}`}
                  style={{ height: `${height}%`, animationDelay: `${i * 18}ms` }}
                >
                  {showValues && d.count > 0 && <span className="val">{d.count}</span>}
                </div>
              </div>
              <span className="lab">{labeled ? shortDate(d.date) : ""}</span>
            </div>
          );
        })}
      </div>
      <p className="chart-foot">
        <span>{nf.format(total)} registro(s) en {data.length} días</span>
        <span>Máximo diario: {nf.format(Math.max(0, ...data.map((d) => d.count)))}</span>
      </p>
    </>
  );
}

export default function AdminPanel({ user, onSection, onLogout }) {
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState(null);
  const [statsErr, setStatsErr] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [usersErr, setUsersErr] = useState(null);
  const [usersLoading, setUsersLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [query, setQuery] = useState("");
  const [tick, setTick] = useState(0); // sube al pulsar "Actualizar" o "Reintentar"

  // Estadísticas: se vuelven a pedir al cambiar el rango o al actualizar.
  // (Un 401 lo maneja api.js: App cierra la sesión local y manda al login.)
  useEffect(() => {
    let dead = false;
    setStatsLoading(true);
    setStatsErr(null);
    api
      .adminStats(days)
      .then((data) => !dead && setStats(data))
      .catch((e) => !dead && setStatsErr(toErr(e)))
      .finally(() => !dead && setStatsLoading(false));
    return () => {
      dead = true;
    };
  }, [days, tick]);

  useEffect(() => {
    let dead = false;
    setUsersLoading(true);
    setUsersErr(null);
    setMoreError("");
    api
      .adminUsers(PAGE, 0)
      .then((rows) => {
        if (dead) return;
        setUsers(rows);
        setHasMore(rows.length === PAGE);
      })
      .catch((e) => !dead && setUsersErr(toErr(e)))
      .finally(() => !dead && setUsersLoading(false));
    return () => {
      dead = true;
    };
  }, [tick]);

  async function loadMore() {
    setLoadingMore(true);
    setMoreError("");
    try {
      const rows = await api.adminUsers(PAGE, users.length);
      setUsers((prev) => [...prev, ...rows]);
      setHasMore(rows.length === PAGE);
    } catch (e) {
      setMoreError(e.message);
    } finally {
      setLoadingMore(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? users.filter((u) => u.email.toLowerCase().includes(q)) : users;
  }, [users, query]);

  const refresh = () => setTick((t) => t + 1);
  const denied = statsErr?.kind === "forbidden" || usersErr?.kind === "forbidden";
  const busy = statsLoading || usersLoading;

  const kpis = stats && [
    ["Total de usuarios", nf.format(stats.total_users)],
    ["Notas cifradas", nf.format(stats.total_notes)],
    ["Promedio de notas por usuario", avgFmt.format(stats.avg_notes_per_user)],
    ["Nuevos usuarios, últimos 7 días", nf.format(stats.new_users_last_7_days)],
  ];

  return (
    <div className="dash">
      <TopBar user={user} isAdmin section="admin" onSection={onSection} onLogout={onLogout} />

      <main className="admin">
        <div className="admin-head">
          <div>
            <h1>Panel de administración</h1>
            <p className="muted">Métricas agregadas y metadatos de cuentas.</p>
          </div>
          {!denied && (
            <button className="btn ghost sm" onClick={refresh} disabled={busy}>
              {busy ? "Actualizando…" : "Actualizar"}
            </button>
          )}
        </div>

        <aside className="zk-banner" role="note">
          <i className="dot" />
          <p>
            <strong>Zero-Knowledge.</strong> Como administrador solo ves métricas agregadas y metadatos de cuentas
            (correo, rol, fecha de alta y cantidad de notas). El contenido de las notas y las claves de cifrado
            nunca llegan al servidor en claro, así que no son accesibles ni siquiera para ti.
          </p>
        </aside>

        {denied ? (
          <div className="denied" role="alert">
            <h2>Acceso denegado</h2>
            <p className="muted">Tu cuenta no tiene permisos de administrador para ver esta sección.</p>
            <button className="btn primary" onClick={() => onSection("vault")}>Volver a mi bóveda</button>
          </div>
        ) : (
          <>
            <section className="kpis" aria-label="Indicadores">
              {statsErr && !stats ? (
                <ErrorBox err={statsErr} onRetry={refresh} />
              ) : kpis ? (
                kpis.map(([label, value]) => (
                  <div className="kpi" key={label}>
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </div>
                ))
              ) : (
                [0, 1, 2, 3].map((i) => (
                  <div className="kpi" key={i} aria-hidden="true">
                    <span className="skel" style={{ height: 34, width: "55%" }} />
                    <span className="skel" style={{ height: 14, width: "85%" }} />
                  </div>
                ))
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Registros por día</h2>
                <div className="seg" role="group" aria-label="Rango de días">
                  {RANGES.map((r) => (
                    <button
                      key={r}
                      className={`seg-btn ${days === r ? "on" : ""}`}
                      aria-pressed={days === r}
                      onClick={() => setDays(r)}
                    >
                      {r} días
                    </button>
                  ))}
                </div>
              </div>
              {statsErr ? (
                <ErrorBox err={statsErr} onRetry={refresh} />
              ) : stats ? (
                <RegistrationsChart key={days} data={stats.registrations_by_day} dim={statsLoading} />
              ) : (
                <span className="skel chart-skel" aria-hidden="true" />
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Usuarios registrados</h2>
                <input
                  type="search"
                  className="usearch"
                  placeholder="Buscar por correo"
                  aria-label="Buscar usuario por correo"
                  maxLength={254}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              {usersErr ? (
                <ErrorBox err={usersErr} onRetry={refresh} />
              ) : (
                <>
                  <div className="table-wrap">
                    <table className="utable">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Correo electrónico</th>
                          <th>Rol</th>
                          <th>Fecha de registro</th>
                          <th>Notas cifradas</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersLoading
                          ? [0, 1, 2, 3, 4].map((i) => (
                              <tr key={i} aria-hidden="true">
                                <td colSpan={5}>
                                  <span className="skel" style={{ height: 18, width: "100%" }} />
                                </td>
                              </tr>
                            ))
                          : filtered.map((u) => (
                              <tr key={u.id}>
                                <td data-label="ID">{u.id}</td>
                                <td data-label="Correo">{u.email}</td>
                                <td data-label="Rol">
                                  <span className={`badge ${u.role === "admin" ? "admin" : ""}`}>
                                    {u.role === "admin" ? "Admin" : "Usuario"}
                                  </span>
                                </td>
                                <td data-label="Registro">{fmtDate(u.created_at)}</td>
                                <td data-label="Notas cifradas">{nf.format(u.notes_count)}</td>
                              </tr>
                            ))}
                      </tbody>
                    </table>
                  </div>

                  {!usersLoading && filtered.length === 0 && (
                    <p className="muted">
                      {users.length === 0 ? "Aún no hay usuarios registrados." : "Ningún correo coincide con la búsqueda."}
                    </p>
                  )}

                  {!usersLoading && (
                    <div className="table-foot">
                      <span>Mostrando {nf.format(filtered.length)} de {nf.format(users.length)} cargados</span>
                      {hasMore && (
                        <button className="btn ghost sm" onClick={loadMore} disabled={loadingMore}>
                          {loadingMore ? "Cargando…" : "Cargar más"}
                        </button>
                      )}
                    </div>
                  )}
                  {moreError && <p className="error" role="alert">{moreError}</p>}
                </>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
