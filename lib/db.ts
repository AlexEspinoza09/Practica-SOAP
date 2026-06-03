import Database from 'better-sqlite3'
import path from 'path'

const DB_PATH = path.join(process.cwd(), 'productos.db')

let _db: Database.Database | null = null

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.exec(`
      CREATE TABLE IF NOT EXISTS productos (
        id      INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre      VARCHAR(100)    NOT NULL,
        descripcion VARCHAR(255)    DEFAULT '',
        precio      DECIMAL(10,2)  NOT NULL,
        stock       INTEGER         NOT NULL DEFAULT 0,
        estado      VARCHAR(20)     NOT NULL DEFAULT 'ACTIVO'
      )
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
