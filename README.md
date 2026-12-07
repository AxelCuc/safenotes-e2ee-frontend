# SafeNotes E2EE — Frontend

Cliente web de notas cifradas de extremo a extremo (**Zero-Knowledge**) construido con **React** y **Vite**. Toda la derivación de claves y el cifrado/descifrado de notas ocurren exclusivamente en el navegador del usuario mediante la **Web Crypto API**, garantizando que el servidor nunca reciba texto plano ni claves criptográficas.

## Características principales

* **Arquitectura Zero-Knowledge:** La contraseña del usuario nunca se usa para cifrar directamente; se deriva localmente con **PBKDF2-SHA256** (600,000 iteraciones) usando el `kdf_salt` de la cuenta para obtener una clave simétrica **AES-GCM-256**.
* **Clave volátil en memoria:** La clave derivada vive únicamente en la memoria RAM de la sesión activa y se descarta al cerrar sesión o recargar la página.
* **Autenticación y sesión endurecida:** Comunicación con la API mediante cookies de sesión (`credentials: 'include'`) y envío de token anti-CSRF (`X-CSRF-Token`) en operaciones de escritura.
* **Bóveda personal cifrada:** Creación, lectura, edición y eliminación de notas con vector de inicialización (`IV`) único por operación.
* **Panel de Administración (RBAC):** Vista protegida (`#admin`) visible únicamente para cuentas con rol `admin`. Muestra métricas globales, gráfica de registros y metadatos de usuarios sin comprometer el cifrado de las notas.

## Estructura del proyecto

```text
frontend/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── App.jsx                   # Estado de sesión, rol RBAC y clave en memoria
    ├── api.js                    # Cliente HTTP con cookies y manejo de CSRF
    ├── crypto.js                 # Derivación PBKDF2 y cifrado/descifrado AES-GCM
    ├── styles.css                # Estilos responsivos sin frameworks externos
    └── components/
        ├── TopBar.jsx            # Navegación entre "Mi bóveda" y "Panel Admin"
        ├── Dashboard.jsx         # Bóveda personal de notas cifradas
        ├── AdminPanel.jsx        # KPIs, gráfica CSS y tabla de usuarios
        └── Background.jsx        # Fondo visual de la interfaz
```

## Ejecución en local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar la URL del backend:**
   Crea un archivo `.env` en la raíz de `frontend/` (no se sube a Git):
   ```env
   VITE_API_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)
   ```

3. **Iniciar servidor de desarrollo:**
   ```bash
   npm run dev
   ```

4. **Generar build de producción:**
   ```bash
   npm run build
   ```

## Despliegue en Vercel

1. Importa el repositorio del frontend en **Vercel**.
2. Configura la variable de entorno `VITE_API_URL` apuntando a la URL pública de tu backend en Render (sin barra diagonal al final).
3. Comando de compilación: `npm run build` | Directorio de salida: `dist`.