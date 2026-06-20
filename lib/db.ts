import Database from 'better-sqlite3'
import path from 'path'
import bcrypt from 'bcryptjs'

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
      CREATE TABLE IF NOT EXISTS estudiante (
        id            INTEGER      PRIMARY KEY AUTOINCREMENT,
        nombre        VARCHAR(100) NOT NULL,
        correo        VARCHAR(100) NOT NULL UNIQUE,
        carrera       VARCHAR(100) NOT NULL,
        fecha_ingreso DATE         NOT NULL,
        estado        INTEGER      NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS users (
        id            INTEGER      PRIMARY KEY AUTOINCREMENT,
        username      VARCHAR(50)  NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL
      );
    `)
    seedUsers(_db)
  }
  return _db
}

function seedUsers(db: Database.Database): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c
  if (count === 0) {
    const insert = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
    insert.run('admin', bcrypt.hashSync('admin123', 10))
    insert.run('usuario', bcrypt.hashSync('pass123', 10))
  }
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

// ─── Estudiantes ─────────────────────────────────────────────────────────────

export interface Estudiante {
  id: number
  nombre: string
  correo: string
  carrera: string
  fecha_ingreso: string
  estado: boolean
}

interface EstudianteRow {
  id: number
  nombre: string
  correo: string
  carrera: string
  fecha_ingreso: string
  estado: number
}

function mapEstudiante(row: EstudianteRow): Estudiante {
  return { ...row, estado: row.estado === 1 }
}

export function listarEstudiantes(): Estudiante[] {
  return (getDb().prepare('SELECT * FROM estudiante ORDER BY id DESC').all() as EstudianteRow[]).map(mapEstudiante)
}

export function obtenerEstudiantePorId(id: number): Estudiante | undefined {
  const row = getDb().prepare('SELECT * FROM estudiante WHERE id = ?').get(id) as EstudianteRow | undefined
  return row ? mapEstudiante(row) : undefined
}

export function crearEstudiante(input: Omit<Estudiante, 'id'>): Estudiante {
  const db = getDb()
  const result = db
    .prepare('INSERT INTO estudiante (nombre, correo, carrera, fecha_ingreso, estado) VALUES (?, ?, ?, ?, ?)')
    .run(input.nombre, input.correo, input.carrera, input.fecha_ingreso, input.estado ? 1 : 0)
  return mapEstudiante(db.prepare('SELECT * FROM estudiante WHERE id = ?').get(result.lastInsertRowid) as EstudianteRow)
}

export function actualizarEstudiante(id: number, input: Omit<Estudiante, 'id'>): Estudiante | undefined {
  const db = getDb()
  const result = db
    .prepare('UPDATE estudiante SET nombre=?, correo=?, carrera=?, fecha_ingreso=?, estado=? WHERE id=?')
    .run(input.nombre, input.correo, input.carrera, input.fecha_ingreso, input.estado ? 1 : 0, id)
  if (result.changes === 0) return undefined
  return mapEstudiante(db.prepare('SELECT * FROM estudiante WHERE id = ?').get(id) as EstudianteRow)
}

export function eliminarEstudiante(id: number): boolean {
  return getDb().prepare('DELETE FROM estudiante WHERE id = ?').run(id).changes > 0
}

// ─── Users ────────────────────────────────────────────────────────────────────

export interface User {
  id: number
  username: string
  password_hash: string
}

export function findUserByUsername(username: string): User | undefined {
  return getDb().prepare('SELECT * FROM users WHERE username = ?').get(username) as User | undefined
}
