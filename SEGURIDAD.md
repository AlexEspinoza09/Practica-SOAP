# Ejercicio 5 — Seguridad: JWT + WS-Security

Este documento describe las dos medidas de seguridad implementadas en el proyecto:
- **JWT (JSON Web Token)** para el módulo REST de Paquetes.
- **WS-Security UsernameToken** para el módulo SOAP de Productos.

---

## Usuarios de prueba

Los usuarios están almacenados en la tabla `users` de SQLite con contraseñas encriptadas con **bcrypt**.

| Usuario   | Contraseña  |
|-----------|-------------|
| `admin`   | `admin123`  |
| `usuario` | `pass123`   |

> Los usuarios se crean automáticamente al iniciar el servidor por primera vez.

---

## 1. JWT — API REST de Paquetes

### Cómo funciona

1. El cliente envía credenciales al endpoint de login (`POST /api/auth/login`).
2. El servidor valida las credenciales contra la base de datos (bcrypt).
3. Si son válidas, retorna un **token JWT** firmado, válido por **2 horas**.
4. El cliente incluye el token en el header `Authorization: Bearer <token>` en cada petición a `/api/paquetes`.
5. El servidor verifica el token con la clave secreta. Si es inválido o expirado, retorna `401 Unauthorized`.

### Diagrama de flujo

```
Cliente                              Servidor
  |                                     |
  |-- POST /api/auth/login ------------>|
  |   { username, password }            |  Verifica bcrypt en SQLite
  |<-- 200 { token: "eyJ..." } ---------|
  |                                     |
  |-- GET /api/paquetes --------------->|
  |   Authorization: Bearer eyJ...      |  Verifica JWT con clave secreta
  |<-- 200 [{ id, codigo, ... }] -------|
```

### Endpoint de Login

```
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**Respuesta exitosa (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Errores:**
| Código | Descripción |
|--------|-------------|
| `400`  | Faltan `username` o `password` |
| `401`  | Credenciales inválidas |

### Endpoints protegidos con JWT

Todos los endpoints de paquetes requieren el token:

```bash
# Obtener token
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r .token)

# Listar paquetes
curl http://localhost:3000/api/paquetes \
  -H "Authorization: Bearer $TOKEN"

# Registrar paquete
curl -X POST http://localhost:3000/api/paquetes \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"codigo":"PKG-001","destinatario":"Juan Perez","fechaIngreso":"2026-06-17"}'
```

**Sin token (401):**
```json
{ "error": "Token de autorización requerido." }
```

**Token inválido/expirado (401):**
```json
{ "error": "Token inválido o expirado." }
```

### Implementación

- **`lib/auth.ts`** — Funciones `signToken()`, `verifyToken()`, `checkPassword()`, `extractBearerToken()`
- **`app/api/auth/login/route.ts`** — Endpoint de login
- **`app/api/paquetes/route.ts`** — Middleware `requireAuth()` aplicado en `GET` y `POST`

La clave secreta JWT se configura con la variable de entorno `JWT_SECRET`. Si no está definida, usa un valor por defecto (solo para desarrollo).

---

## 2. WS-Security UsernameToken — Servicio SOAP de Productos

### Cómo funciona

1. El cliente incluye un bloque `<wsse:Security>` en el **SOAP Header** de cada petición.
2. El servidor extrae el `Username` y `Password` del header con regex (maneja prefijos de namespace).
3. Busca el usuario en SQLite y valida la contraseña con **bcrypt**.
4. Si las credenciales son inválidas, retorna un `soap:Fault` con código `soap:Client` y HTTP 401.

### Formato del SOAP Header

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>admin</wsse:Username>
        <wsse:Password>admin123</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soap:Header>
  <soap:Body>
    <listarProductos xmlns="http://productos.soap.local"/>
  </soap:Body>
</soap:Envelope>
```

### Ejemplo con curl

```bash
# Listar productos (con WS-Security)
curl -X POST http://localhost:3000/api/soap \
  -H "Content-Type: text/xml; charset=utf-8" \
  -d '<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>admin</wsse:Username>
        <wsse:Password>admin123</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soap:Header>
  <soap:Body>
    <listarProductos xmlns="http://productos.soap.local"/>
  </soap:Body>
</soap:Envelope>'

# Registrar producto (con WS-Security)
curl -X POST http://localhost:3000/api/soap \
  -H "Content-Type: text/xml; charset=utf-8" \
  -d '<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>admin</wsse:Username>
        <wsse:Password>admin123</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soap:Header>
  <soap:Body>
    <registrarProducto xmlns="http://productos.soap.local">
      <nombre>Laptop Pro</nombre>
      <descripcion>Laptop de alta gama</descripcion>
      <precio>1299.99</precio>
      <stock>10</stock>
      <estado>ACTIVO</estado>
    </registrarProducto>
  </soap:Body>
</soap:Envelope>'
```

**Sin credenciales o credenciales inválidas (HTTP 401):**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <soap:Fault>
      <faultcode>soap:Client</faultcode>
      <faultstring>Acceso no autorizado. Se requiere WS-Security UsernameToken válido.</faultstring>
    </soap:Fault>
  </soap:Body>
</soap:Envelope>
```

### Implementación

- **`lib/db.ts`** — `findUserByUsername()` para buscar el usuario en SQLite
- **`lib/auth.ts`** — `checkPassword()` para validar bcrypt
- **`app/api/soap/route.ts`** — `validateWsSecurity()` valida el header en cada operación; `authFault()` retorna el error SOAP apropiado

---

## Comparación: JWT vs WS-Security

| Característica         | JWT (REST)                            | WS-Security (SOAP)                        |
|------------------------|---------------------------------------|-------------------------------------------|
| Protocolo              | HTTP/REST                             | SOAP/XML                                  |
| Transporte del token   | Header `Authorization: Bearer`        | `<soap:Header>` del envelope              |
| Formato del token      | JWT compacto (base64url)              | XML UsernameToken en claro                |
| Estado del servidor    | Sin estado (stateless)                | Sin estado (validación por request)       |
| Expiración             | Configurable (2h en este proyecto)    | No aplica (por request)                   |
| Estándar               | RFC 7519                              | OASIS WS-Security 1.0                     |
| Hashing de contraseña  | bcrypt (en login; token no expone pwd)| bcrypt (comparación por cada petición)    |

---

## Variables de entorno

| Variable     | Descripción                              | Valor por defecto           |
|--------------|------------------------------------------|-----------------------------|
| `JWT_SECRET` | Clave secreta para firmar tokens JWT     | `soap_next_secret_key_ejercicio5` |

> Para producción, defina `JWT_SECRET` con un valor aleatorio seguro en `.env.local`.

---

## Estructura de archivos relevantes

```
soap-app/
├── lib/
│   ├── auth.ts                    # JWT helpers + bcrypt
│   └── db.ts                      # users table + findUserByUsername()
└── app/
    ├── api/
    │   ├── auth/login/route.ts    # POST /api/auth/login
    │   ├── paquetes/route.ts      # GET/POST protegidos con JWT
    │   └── soap/route.ts          # SOAP protegido con WS-Security
    ├── components/
    │   └── LoginForm.tsx          # Componente de login reutilizable
    ├── paquetes/page.tsx          # UI con flujo de login JWT
    └── productos/page.tsx         # UI con flujo de login WS-Security
```
