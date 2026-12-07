import { useCallback, useEffect, useState } from "react";
import { api, setCsrf, setUnauthorizedHandler } from "./api.js";
import { cryptoAvailable, deriveMasterKey } from "./crypto.js";
import Background from "./components/Background.jsx";
import Landing from "./components/Landing.jsx";
import AuthForm from "./components/AuthForm.jsx";
import Dashboard from "./components/Dashboard.jsx";
import AdminPanel from "./components/AdminPanel.jsx";

// La sección activa se refleja en la URL (#admin) para poder abrir o recargar el panel directamente.
const hashSection = () => (window.location.hash === "#admin" ? "admin" : "vault");
const clearHash = () =>
  window.history.replaceState(null, "", window.location.pathname + window.location.search);

const DENIED_MESSAGE =
  "Acceso denegado: el Panel de Administración es solo para cuentas con rol de administrador.";

/**
 * status:
 *   boot        -> preguntando al servidor si ya hay sesión
 *   guest       -> sin sesión (landing / login / registro)
 *   locked      -> la cookie de sesión sigue válida, pero la clave maestra no está en memoria
 *   vault       -> sesión + clave maestra en memoria (aquí viven la bóveda y, para admins, el Panel Admin)
 *   unsupported -> el navegador no ofrece Web Crypto (contexto no seguro)
 */
export default function App() {
  const [status, setStatus] = useState("boot");
  const [view, setView] = useState("landing"); // landing | login | register
  const [session, setSession] = useState(null); // { user: {..., role}, kdf_salt, kdf_iterations, csrf_token }
  const [masterKey, setMasterKey] = useState(null); // CryptoKey no extraíble, solo en memoria
  const [notice, setNotice] = useState("");
  const [section, setSection] = useState(hashSection); // vault | admin
  const [accessNotice, setAccessNotice] = useState("");

  const isAdmin = session?.user?.role === "admin";

  const backToGuest = useCallback((message = "") => {
    setCsrf(null);
    setMasterKey(null);
    setSession(null);
    setNotice(message);
    setAccessNotice("");
    setSection("vault");
    clearHash();
    setView(message ? "login" : "landing");
    setStatus("guest");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => backToGuest("Tu sesión expiró. Inicia sesión de nuevo."));
    if (!cryptoAvailable()) {
      setStatus("unsupported");
      return;
    }
    api
      .me()
      .then((s) => {
        setCsrf(s.csrf_token);
        setSession(s);
        setStatus("locked");
      })
      .catch(() => setStatus("guest"));
  }, [backToGuest]);

  // Mantener la sección sincronizada con la URL (botón atrás, o alguien escribiendo #admin).
  useEffect(() => {
    const onHash = () => setSection(hashSection());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Control de acceso en la interfaz: un usuario sin rol admin que intente abrir el panel
  // es devuelto a su bóveda con un aviso. (La barrera real es el 403 del backend.)
  useEffect(() => {
    if (status === "vault" && section === "admin" && !isAdmin) {
      clearHash();
      setSection("vault");
      setAccessNotice(DENIED_MESSAGE);
    }
  }, [status, section, isAdmin]);

  const goSection = useCallback((next) => {
    setAccessNotice("");
    if (next === "admin") window.location.hash = "admin";
    else clearHash();
    setSection(next);
  }, []);

  async function login(email, password) {
    const s = await api.login({ email, password });
    // La clave maestra se deriva AQUÍ, en el navegador. Nunca se envía a ningún lado.
    const key = await deriveMasterKey(password, s.kdf_salt, s.kdf_iterations);
    setCsrf(s.csrf_token);
    setSession(s);
    setMasterKey(key);
    setNotice("");
    setStatus("vault");
  }

  async function register({ email, display_name, password }) {
    await api.register({ email, display_name, password });
    await login(email, password);
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      /* si falla, igualmente limpiamos la memoria local */
    }
    backToGuest();
  }

  const active = status === "vault" && isAdmin && section === "admin" ? "admin" : "vault";

  let screen;
  if (status === "boot") {
    screen = <div className="center"><span className="pulse" /></div>;
  } else if (status === "unsupported") {
    screen = (
      <div className="center">
        <div className="plain-msg">
          <h1>Este navegador no puede cifrar</h1>
          <p>
            La Web Crypto API solo funciona en conexiones seguras. Abre la aplicación desde
            http://localhost:5173 o http://127.0.0.1:5173 en el mismo equipo donde corre el servidor.
          </p>
        </div>
      </div>
    );
  } else if (status === "vault") {
    // La bóveda se queda montada (solo oculta) al abrir el Panel Admin: así no se pierden
    // las notas ya descifradas y la clave maestra sigue en memoria sin volver a pedir contraseña.
    screen = (
      <>
        <div hidden={active !== "vault"}>
          <Dashboard
            user={session.user}
            cryptoKey={masterKey}
            onLogout={logout}
            isAdmin={isAdmin}
            onSection={goSection}
            notice={accessNotice}
            onDismissNotice={() => setAccessNotice("")}
          />
        </div>
        {active === "admin" && <AdminPanel user={session.user} onSection={goSection} onLogout={logout} />}
      </>
    );
  } else if (status === "locked") {
    screen = (
      <AuthForm
        mode="unlock"
        email={session.user.email}
        name={session.user.display_name}
        onSubmit={({ password }) => login(session.user.email, password)}
        onLogout={logout}
      />
    );
  } else if (view === "login" || view === "register") {
    screen = (
      <AuthForm
        mode={view}
        notice={notice}
        onSubmit={(v) => (view === "login" ? login(v.email, v.password) : register(v))}
        onSwitch={() => {
          setNotice("");
          setView(view === "login" ? "register" : "login");
        }}
        onBack={() => {
          setNotice("");
          setView("landing");
        }}
      />
    );
  } else {
    screen = <Landing onLogin={() => setView("login")} onRegister={() => setView("register")} />;
  }

  return (
    <>
      <Background />
      <div className="screen" key={`${status}-${view}`}>
        {screen}
      </div>
    </>
  );
}
