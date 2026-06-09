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
      );
      CREATE TABLE IF NOT EXISTS paquete (
        id            INTEGER      PRIMARY KEY AUTOINCREMENT,
        codigo        VARCHAR(30)  NOT NULL UNIQUE,
        destinatario  VARCHAR(100) NOT NULL,
        fecha_ingreso DATE         NOT NULL
      );
    `)
  }
  return _db
}

export interface Producto {
  id: number
  nombre: string
  descripcion: string
  precio: number
  stock: number
  estado: string
}

export function listarProductos(): Producto[] {
  return getDb().prepare('SELECT * FROM productos ORDER BY id DESC').all() as Producto[]
}

export function obtenerProductoPorId(id: number): Producto | undefined {
  return getDb().prepare('SELECT * FROM productos WHERE id = ?').get(id) as Producto | undefined
}

export function registrarProducto(
  nombre: string,
  descripcion: string,
  precio: number,
  stock: number,
  estado: string
): number {
  const result = getDb()
    .prepare('INSERT INTO productos (nombre, descripcion, precio, stock, estado) VALUES (?, ?, ?, ?, ?)')
    .run(nombre, descripcion, precio, stock, estado)
  return result.lastInsertRowid as number
}

// ─── Paquetes ────────────────────────────────────────────────────────────────

export interface Paquete {
  id: number
  codigo: string
  destinatario: string
  fechaIngreso: string
}

interface PaqueteRow {
  id: number
  codigo: string
  destinatario: string
  fecha_ingreso: string
}

function mapRow(row: PaqueteRow): Paquete {
  return { id: row.id, codigo: row.codigo, destinatario: row.destinatario, fechaIngreso: row.fecha_ingreso }
}

export function listarPaquetes(): Paquete[] {
  return (getDb().prepare('SELECT * FROM paquete ORDER BY id DESC').all() as PaqueteRow[]).map(mapRow)
}

export function insertarPaquete(codigo: string, destinatario: string, fechaIngreso: string): Paquete {
  const db = getDb()
  const result = db
    .prepare('INSERT INTO paquete (codigo, destinatario, fecha_ingreso) VALUES (?, ?, ?)')
    .run(codigo, destinatario, fechaIngreso)
  return mapRow(db.prepare('SELECT * FROM paquete WHERE id = ?').get(result.lastInsertRowid) as PaqueteRow)
}
