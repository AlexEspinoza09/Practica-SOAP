# Consulta de Países - SOAP

Aplicación web que consume un servicio SOAP público para consultar información básica de un país a partir de su código ISO de dos letras.

## ¿Qué hace?

Ingresás un código de país (ej: `EC`, `US`, `AR`) y la app consulta el servicio SOAP de [webservices.oorsprong.org](http://webservices.oorsprong.org/websamples.countryinfo/CountryInfoService.wso) para mostrarte:

- Nombre del país
- Capital
- Moneda (nombre y código)
- Código telefónico internacional

## Instalación

```bash
cd soap-app
npm install
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000) en el navegador.



# Documentación — Servicio SOAP de Gestión de Productos

**Tecnologías:** Next.js 16 · TypeScript · SQLite (better-sqlite3) · Tailwind CSS  
**Rama Git:** `ejercicio-2-productos`  
**URL local:** `http://localhost:3000/productos`

---

## 1. Código fuente del proyecto

### Estructura de archivos

```
soap-app/
├── app/
│   ├── api/
│   │   └── soap/
│   │       └── route.ts          ← Servidor SOAP: expone WSDL y procesa operaciones
│   └── productos/
│       └── page.tsx              ← Interfaz web (cliente SOAP en el navegador)
├── lib/
│   └── db.ts                     ← Capa de acceso a SQLite
├── scripts/
│   └── create_table.sql          ← Script SQL de la tabla
└── next.config.ts                ← Configuración de Next.js
```

### `lib/db.ts` — Acceso a la base de datos

```typescript
import Database from 'better-sqlite3'
import path from 'path'

const DB_PATH = path.join(process.cwd(), 'productos.db')
let _db: Database.Database | null = null

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.exec(`
      CREATE TABLE IF NOT EXISTS productos (
        id          INTEGER        PRIMARY KEY AUTOINCREMENT,
        nombre      VARCHAR(100)   NOT NULL,
        descripcion VARCHAR(255)   DEFAULT '',
        precio      DECIMAL(10,2)  NOT NULL,
        stock       INTEGER        NOT NULL DEFAULT 0,
        estado      VARCHAR(20)    NOT NULL DEFAULT 'ACTIVO'
      )
    `)
  }
  return _db
}

export function listarProductos(): Producto[] {
  return getDb().prepare('SELECT * FROM productos ORDER BY id DESC').all() as Producto[]
}

export function obtenerProductoPorId(id: number): Producto | undefined {
  return getDb().prepare('SELECT * FROM productos WHERE id = ?').get(id) as Producto | undefined
}

export function registrarProducto(nombre, descripcion, precio, stock, estado): number {
  const result = getDb()
    .prepare('INSERT INTO productos (nombre, descripcion, precio, stock, estado) VALUES (?, ?, ?, ?, ?)')
    .run(nombre, descripcion, precio, stock, estado)
  return result.lastInsertRowid as number
}
```

### `app/api/soap/route.ts` — Servidor SOAP

El archivo expone dos endpoints HTTP:

- **`GET /api/soap?wsdl`** → devuelve el archivo WSDL en XML
- **`POST /api/soap`** → recibe un SOAP Envelope, detecta la operación por su nombre de elemento y ejecuta la lógica correspondiente

```typescript
export async function POST(request: NextRequest) {
  const rawXml = await request.text()

  // Detecta el nombre de la operación dentro del Body
  const opMatch = rawXml.match(
    /<(?:[^:>]+:)?(listarProductos|obtenerProductoPorId|registrarProducto)[\s/>]/
  )
  const op = opMatch[1]

  if (op === 'listarProductos') { /* ... */ }
  if (op === 'obtenerProductoPorId') { /* ... */ }
  if (op === 'registrarProducto') { /* ... validaciones + INSERT */ }
}
```

### `app/productos/page.tsx` — Cliente SOAP en el navegador

La interfaz es un componente React (`'use client'`) con tres pestañas.  
Para comunicarse con el servicio SOAP construye el XML directamente y lo envía por `fetch`:

```typescript
function buildEnvelope(operation: string, params = ''): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <${operation} xmlns="http://productos.soap.local">
      ${params}
    </${operation}>
  </soap:Body>
</soap:Envelope>`
}

async function callSoap(operation: string, params = ''): Promise<Document> {
  const res = await fetch('/api/soap', {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    body: buildEnvelope(operation, params),
  })
  const doc = new DOMParser().parseFromString(await res.text(), 'text/xml')
  const fault = doc.getElementsByTagNameNS('*', 'Fault')[0]
  if (fault) throw new Error(doc.getElementsByTagNameNS('*', 'faultstring')[0]?.textContent ?? '')
  return doc
}
```

---

## 2. Script SQL de creación de la tabla

Archivo: `create_table.sql` (ubicado fuera del proyecto)

```sql
CREATE TABLE IF NOT EXISTS productos (
  id          INTEGER         PRIMARY KEY AUTOINCREMENT,
  nombre      VARCHAR(100)    NOT NULL,
  descripcion VARCHAR(255)    DEFAULT '',
  precio      DECIMAL(10, 2)  NOT NULL,
  stock       INTEGER         NOT NULL DEFAULT 0,
  estado      VARCHAR(20)     NOT NULL DEFAULT 'ACTIVO'
);
```

> La base de datos se crea automáticamente como archivo `productos.db` en la raíz del proyecto al iniciar el servidor por primera vez.

---

## 3. Capturas de prueba del servicio SOAP

Las pruebas se realizaron enviando peticiones SOAP directamente al endpoint `POST /api/soap`.

---

### 3.1 `registrarProducto` — Registro exitoso

**Petición enviada:**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <registrarProducto xmlns="http://productos.soap.local">
      <nombre>Teclado Mecánico</nombre>
      <descripcion>Switch Cherry MX Red, retroiluminación RGB</descripcion>
      <precio>89.50</precio>
      <stock>12</stock>
      <estado>ACTIVO</estado>
    </registrarProducto>
  </soap:Body>
</soap:Envelope>
```

**Respuesta del servicio:**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <registrarProductoResponse xmlns="http://productos.soap.local">
      <mensaje>Producto registrado con ID 4</mensaje>
    </registrarProductoResponse>
  </soap:Body>
</soap:Envelope>
```

> **Captura:** Abrir `http://localhost:3000/productos`, ir a la pestaña **"Registrar"**, completar el formulario y presionar "Registrar Producto". Se muestra el mensaje de confirmación en verde con el ID asignado.

---

### 3.2 `listarProductos` — Listado de todos los productos

**Petición enviada:**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <listarProductos xmlns="http://productos.soap.local"/>
  </soap:Body>
</soap:Envelope>
```

**Respuesta del servicio:**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <listarProductosResponse xmlns="http://productos.soap.local">
      <producto>
        <id>5</id>
        <nombre>Monitor 4K</nombre>
        <descripcion>27 pulgadas, 144Hz, panel IPS</descripcion>
        <precio>450</precio>
        <stock>3</stock>
        <estado>INACTIVO</estado>
      </producto>
      <producto>
        <id>4</id>
        <nombre>Teclado Mecánico</nombre>
        <descripcion>Switch Cherry MX Red, retroiluminación RGB</descripcion>
        <precio>89.5</precio>
        <stock>12</stock>
        <estado>ACTIVO</estado>
      </producto>
      <producto>
        <id>1</id>
        <nombre>Laptop Gamer</nombre>
        <descripcion>RTX 4060, 16GB RAM</descripcion>
        <precio>1299.99</precio>
        <stock>5</stock>
        <estado>ACTIVO</estado>
      </producto>
    </listarProductosResponse>
  </soap:Body>
</soap:Envelope>
```

> **Captura:** En la pestaña **"Listar productos"** se visualiza la tabla con todos los registros y su estado (badge verde/rojo).

---

### 3.3 `obtenerProductoPorId` — Búsqueda por ID

**Petición enviada:**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <obtenerProductoPorId xmlns="http://productos.soap.local">
      <id>4</id>
    </obtenerProductoPorId>
  </soap:Body>
</soap:Envelope>
```

**Respuesta del servicio:**
```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <obtenerProductoPorIdResponse xmlns="http://productos.soap.local">
      <producto>
        <id>4</id>
        <nombre>Teclado Mecánico</nombre>
        <descripcion>Switch Cherry MX Red, retroiluminación RGB</descripcion>
        <precio>89.5</precio>
        <stock>12</stock>
        <estado>ACTIVO</estado>
      </producto>
    </obtenerProductoPorIdResponse>
  </soap:Body>
</soap:Envelope>
```

> **Captura:** En la pestaña **"Buscar por ID"**, ingresar `4` y presionar "Buscar". Aparece la tarjeta del producto con sus datos y precio en azul.

---

### 3.4 Validaciones — Respuestas de error (`soap:Fault`)

**Nombre vacío:**
```xml
<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>El nombre del producto no puede estar vacío</faultstring>
</soap:Fault>
```

**Precio negativo (`precio = -5`):**
```xml
<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>El precio debe ser un número mayor a 0</faultstring>
</soap:Fault>
```

**Estado inválido (`estado = "PENDIENTE"`):**
```xml
<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>El estado debe ser ACTIVO o INACTIVO</faultstring>
</soap:Fault>
```

**ID inexistente (`id = 999`):**
```xml
<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>No existe un producto con id 999</faultstring>
</soap:Fault>
```

> **Captura:** En el formulario de registro ingresar un precio de `0` o dejar el nombre vacío. El mensaje de error aparece en rojo debajo del formulario.

---

## 4. Registros guardados en la base de datos

Consulta ejecutada directamente sobre `productos.db`:

```sql
SELECT * FROM productos ORDER BY id;
```

**Resultado:**

| id | nombre             | descripcion                              | precio  | stock | estado   |
|----|--------------------|------------------------------------------|---------|-------|----------|
| 1  | Laptop Gamer       | RTX 4060, 16GB RAM                       | 1299.99 | 5     | ACTIVO   |
| 2  | Mouse Inalambrico  | DPI ajustable                            | 35.99   | 20    | ACTIVO   |
| 3  | Case               | Case de pc gamer                         | 100     | 5     | ACTIVO   |
| 4  | Teclado Mecánico   | Switch Cherry MX Red, retroiluminación RGB| 89.5   | 12    | ACTIVO   |
| 5  | Monitor 4K         | 27 pulgadas, 144Hz, panel IPS            | 450     | 3     | INACTIVO |

> **Captura:** Para ver la DB visualmente, instalar la extensión **"SQLite Viewer"** en VS Code, abrir el archivo `soap-app/productos.db` y tomar captura de la tabla `productos`.

---

## 5. Explicación de cada operación

### `listarProductos()`

No recibe parámetros. El servidor ejecuta `SELECT * FROM productos ORDER BY id DESC` y convierte cada fila en un bloque `<producto>...</producto>` dentro del `<listarProductosResponse>`. Si no hay productos, devuelve la respuesta vacía sin error.

---

### `obtenerProductoPorId(id)`

Recibe un entero `id`. El servidor valida que sea un número válido, luego ejecuta `SELECT * FROM productos WHERE id = ?`. Si no encuentra el registro devuelve un `soap:Fault` con el mensaje `"No existe un producto con id X"`. Si lo encuentra, serializa la fila como XML y la incluye en la respuesta.

---

### `registrarProducto(nombre, descripcion, precio, stock, estado)`

Recibe los cinco campos del producto. Antes de insertar aplica las siguientes validaciones en orden:

| Campo   | Validación                        | Error devuelto                              |
|---------|-----------------------------------|---------------------------------------------|
| nombre  | No puede estar vacío              | `El nombre del producto no puede estar vacío` |
| precio  | Debe ser número mayor a 0         | `El precio debe ser un número mayor a 0`     |
| stock   | Debe ser entero mayor o igual a 0 | `El stock debe ser un número entero mayor o igual a 0` |
| estado  | Solo `ACTIVO` o `INACTIVO`        | `El estado debe ser ACTIVO o INACTIVO`       |

Si pasa todas las validaciones, ejecuta `INSERT INTO productos (...)` y devuelve el ID generado en el mensaje de confirmación: `"Producto registrado con ID X"`.

Cualquier error de validación se devuelve como `soap:Fault` con `faultcode: soap:Client`, siguiendo el estándar SOAP 1.1.

---

## Cómo ejecutar el proyecto

```bash
cd soap-app
npm install
npm run dev
```

| URL | Descripción |
|-----|-------------|
| `http://localhost:3000/productos` | Interfaz web de gestión |
| `http://localhost:3000/api/soap?wsdl` | WSDL del servicio |
| `POST http://localhost:3000/api/soap` | Endpoint SOAP |

---

# Ejercicio 3 — API REST de Paquetes

**Rama Git:** `ejercicio_3_API_REST`  
**Tecnologías:** Next.js 16 · TypeScript · SQLite (better-sqlite3) · Tailwind CSS

## ¿Qué hace?

API REST que permite registrar y consultar paquetes en bodega. Los datos se guardan en la tabla `paquete` dentro de la misma base de datos SQLite del proyecto.

## Instalación

```bash
cd soap-app
npm install
npm run dev
```

Abrí [http://localhost:3000/paquetes](http://localhost:3000/paquetes) en el navegador.

## Endpoints

### `GET /api/paquetes`

Devuelve la lista de todos los paquetes registrados.

**Respuesta 200:**
```json
[
  {
    "id": 1,
    "codigo": "EC-XYZ-0001",
    "destinatario": "María Pérez",
    "fechaIngreso": "2025-11-01"
  }
]
```

---

### `POST /api/paquetes`

Registra un nuevo paquete en la base de datos.

**Body (JSON):**
```json
{
  "codigo": "EC-XYZ-0001",
  "destinatario": "María Pérez",
  "fechaIngreso": "2025-11-01"
}
```

**Respuestas:**

| Código | Caso |
|--------|------|
| `201 Created` | Paquete registrado correctamente |
| `400 Bad Request` | Falta un campo o la fecha tiene formato inválido |
| `409 Conflict` | Ya existe un paquete con ese `codigo` |

## Validaciones

| Campo | Regla |
|-------|-------|
| `codigo` | Requerido, no vacío, único en la base de datos |
| `destinatario` | Requerido, máximo 100 caracteres |
| `fechaIngreso` | Requerido, formato `YYYY-MM-DD`, fecha válida |

## Tabla en la base de datos

```sql
CREATE TABLE IF NOT EXISTS paquete (
  id            INTEGER      PRIMARY KEY AUTOINCREMENT,
  codigo        VARCHAR(30)  NOT NULL UNIQUE,
  destinatario  VARCHAR(100) NOT NULL,
  fecha_ingreso DATE         NOT NULL
);
```

El script completo está en `scripts/create_paquetes.sql` y en `create_paquetes.sql` fuera del proyecto.

## Rutas disponibles

| URL | Descripción |
|-----|-------------|
| `http://localhost:3000/paquetes` | Interfaz web (listar y registrar) |
| `GET http://localhost:3000/api/paquetes` | Lista todos los paquetes (JSON) |
| `POST http://localhost:3000/api/paquetes` | Registra un nuevo paquete (JSON) |

---

# Ejercicio 4 — API GraphQL de Estudiantes

**Rama Git:** `ejercicio-4-graphql`  
**Tecnologías:** Next.js 16 · TypeScript · GraphQL Yoga · SQLite (better-sqlite3) · Tailwind CSS

## ¿Qué hace?

API GraphQL completa con operaciones CRUD para gestionar estudiantes. Usa el mismo archivo SQLite del proyecto con una nueva tabla `estudiante`.

## Instalación

```bash
cd soap-app
npm install
npm run dev
```

- Interfaz web: [http://localhost:3000/estudiantes](http://localhost:3000/estudiantes)
- GraphQL Playground: [http://localhost:3000/api/graphql](http://localhost:3000/api/graphql)

## Endpoint

```
POST /api/graphql   ← operaciones GraphQL
GET  /api/graphql   ← abre el Playground interactivo en el navegador
```

## Schema GraphQL

```graphql
type Estudiante {
  id: ID!
  nombre: String!
  correo: String!
  carrera: String!
  fecha_ingreso: String!
  estado: Boolean!
}

input EstudianteInput {
  nombre: String!
  correo: String!
  carrera: String!
  fecha_ingreso: String!
  estado: Boolean!
}

type Query {
  estudiantes: [Estudiante]
  estudiante(id: ID!): Estudiante
}

type Mutation {
  crearEstudiante(input: EstudianteInput!): Estudiante
  actualizarEstudiante(id: ID!, input: EstudianteInput!): Estudiante
  eliminarEstudiante(id: ID!): Boolean
}
```

## Ejemplos de uso

### Query — Listar todos los estudiantes

```graphql
query {
  estudiantes {
    id
    nombre
    correo
    carrera
    fecha_ingreso
    estado
  }
}
```

### Query — Obtener un estudiante por ID

```graphql
query {
  estudiante(id: "1") {
    id
    nombre
    correo
    carrera
    fecha_ingreso
    estado
  }
}
```

### Mutation — Crear estudiante

```graphql
mutation {
  crearEstudiante(input: {
    nombre: "María García"
    correo: "mgarcia@uni.edu"
    carrera: "Ingeniería de Software"
    fecha_ingreso: "2024-03-01"
    estado: true
  }) {
    id
    nombre
    correo
  }
}
```

### Mutation — Actualizar estudiante

```graphql
mutation {
  actualizarEstudiante(id: "1", input: {
    nombre: "María García López"
    correo: "mgarcia@uni.edu"
    carrera: "Ingeniería de Software"
    fecha_ingreso: "2024-03-01"
    estado: false
  }) {
    id
    nombre
    estado
  }
}
```

### Mutation — Eliminar estudiante

```graphql
mutation {
  eliminarEstudiante(id: "1")
}
```

## Tabla en la base de datos

```sql
CREATE TABLE IF NOT EXISTS estudiante (
  id            INTEGER      PRIMARY KEY AUTOINCREMENT,
  nombre        VARCHAR(100) NOT NULL,
  correo        VARCHAR(100) NOT NULL UNIQUE,
  carrera       VARCHAR(100) NOT NULL,
  fecha_ingreso DATE         NOT NULL,
  estado        INTEGER      NOT NULL DEFAULT 1  -- 1=Activo, 0=Inactivo
);
```

## Rutas disponibles

| URL | Descripción |
|-----|-------------|
| `http://localhost:3000/estudiantes` | Interfaz web CRUD completa |
| `http://localhost:3000/api/graphql` | Endpoint GraphQL + Playground interactivo |
