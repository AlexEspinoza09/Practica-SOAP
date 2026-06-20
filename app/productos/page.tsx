'use client'

import { useState, useEffect, FormEvent } from 'react'
import Link from 'next/link'
import LoginForm from '@/app/components/LoginForm'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Producto {
  id: number
  nombre: string
  descripcion: string
  precio: number
  stock: number
  estado: string
}

interface Credentials { username: string; password: string }

type Tab = 'listar' | 'buscar' | 'registrar'

// ─── SOAP Client Helpers ─────────────────────────────────────────────────────

const WSSE_NS = 'http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd'

function buildEnvelope(operation: string, creds: Credentials, params = ''): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Header>
    <wsse:Security xmlns:wsse="${WSSE_NS}">
      <wsse:UsernameToken>
        <wsse:Username>${creds.username}</wsse:Username>
        <wsse:Password>${creds.password}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soap:Header>
  <soap:Body>
    <${operation} xmlns="http://productos.soap.local">
      ${params}
    </${operation}>
  </soap:Body>
</soap:Envelope>`
}

async function callSoap(operation: string, creds: Credentials, params = ''): Promise<Document> {
  const res = await fetch('/api/soap', {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    body: buildEnvelope(operation, creds, params),
  })
  const text = await res.text()
  const doc = new DOMParser().parseFromString(text, 'text/xml')

  const fault = doc.getElementsByTagNameNS('*', 'Fault')[0]
  if (fault) {
    const msg = doc.getElementsByTagNameNS('*', 'faultstring')[0]?.textContent ?? 'Error desconocido'
    throw new Error(msg)
  }
  return doc
}

function parseProducto(el: Element): Producto {
  const t = (tag: string) => el.getElementsByTagNameNS('*', tag)[0]?.textContent?.trim() ?? ''
  return {
    id: parseInt(t('id'), 10),
    nombre: t('nombre'),
    descripcion: t('descripcion'),
    precio: parseFloat(t('precio')),
    stock: parseInt(t('stock'), 10),
    estado: t('estado'),
  }
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function EstadoBadge({ estado }: { estado: string }) {
  const isActive = estado === 'ACTIVO'
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
      isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
    }`}>
      {estado}
    </span>
  )
}

function ProductoCard({ p }: { p: Producto }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-xs text-gray-400 font-mono">ID #{p.id}</p>
          <h3 className="text-lg font-bold text-gray-900">{p.nombre}</h3>
        </div>
        <EstadoBadge estado={p.estado} />
      </div>
      <p className="text-sm text-gray-500 mb-4">{p.descripcion || '—'}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-indigo-50 rounded-lg p-3 text-center">
          <p className="text-xs text-indigo-400 uppercase tracking-wide font-semibold">Precio</p>
          <p className="text-lg font-bold text-indigo-700">${p.precio.toFixed(2)}</p>
        </div>
        <div className="bg-indigo-50 rounded-lg p-3 text-center">
          <p className="text-xs text-indigo-400 uppercase tracking-wide font-semibold">Stock</p>
          <p className="text-lg font-bold text-indigo-700">{p.stock}</p>
        </div>
      </div>
    </div>
  )
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────

function ListarTab({ creds }: { creds: Credentials }) {
  const [productos, setProductos] = useState<Producto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function cargar() {
    setLoading(true)
    setError('')
    try {
      const doc = await callSoap('listarProductos', creds)
      const items = Array.from(doc.getElementsByTagNameNS('*', 'producto'))
      setProductos(items.map(parseProducto))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al cargar productos')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { cargar() }, [])

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          {productos.length} producto{productos.length !== 1 ? 's' : ''} registrado{productos.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={cargar}
          disabled={loading}
          className="text-sm text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1 disabled:opacity-50"
        >
          {loading ? (
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
          )}
          Actualizar
        </button>
      </div>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      {productos.length === 0 && !loading ? (
        <div className="text-center py-12 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"/>
          </svg>
          <p className="text-sm">No hay productos registrados aún.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">ID</th>
                <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nombre</th>
                <th className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden sm:table-cell">Descripción</th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Precio</th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stock</th>
                <th className="text-center py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {productos.map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="py-3 px-3 font-mono text-gray-400">#{p.id}</td>
                  <td className="py-3 px-3 font-medium text-gray-900">{p.nombre}</td>
                  <td className="py-3 px-3 text-gray-500 hidden sm:table-cell max-w-[200px] truncate">{p.descripcion || '—'}</td>
                  <td className="py-3 px-3 text-right font-semibold text-gray-900">${p.precio.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right text-gray-700">{p.stock}</td>
                  <td className="py-3 px-3 text-center"><EstadoBadge estado={p.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function BuscarTab({ creds }: { creds: Credentials }) {
  const [idInput, setIdInput] = useState('')
  const [producto, setProducto] = useState<Producto | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function buscar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setProducto(null)

    if (!idInput.trim()) { setError('Ingrese el ID del producto.'); return }
    if (!/^\d+$/.test(idInput.trim())) { setError('El ID debe ser un número entero positivo.'); return }

    setLoading(true)
    try {
      const doc = await callSoap('obtenerProductoPorId', creds, `<id>${idInput.trim()}</id>`)
      const el = doc.getElementsByTagNameNS('*', 'producto')[0]
      if (el) setProducto(parseProducto(el))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al buscar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <form onSubmit={buscar} className="flex gap-3 mb-6">
        <input
          type="text"
          value={idInput}
          onChange={e => setIdInput(e.target.value)}
          placeholder="Ingrese el ID del producto"
          className="flex-1 border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold px-6 rounded-xl transition-colors duration-150 flex items-center gap-2"
        >
          {loading ? (
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
          ) : 'Buscar'}
        </button>
      </form>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {producto && <ProductoCard p={producto} />}
    </div>
  )
}

function RegistrarTab({ creds, onRegistrado }: { creds: Credentials; onRegistrado: () => void }) {
  const [form, setForm] = useState({
    nombre: '', descripcion: '', precio: '', stock: '', estado: 'ACTIVO',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function setField(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }))
    setError('')
    setSuccess('')
  }

  async function registrar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!form.nombre.trim()) { setError('El nombre no puede estar vacío.'); return }
    const precio = parseFloat(form.precio)
    if (isNaN(precio) || precio <= 0) { setError('El precio debe ser mayor a 0.'); return }
    const stock = parseInt(form.stock, 10)
    if (isNaN(stock) || stock < 0) { setError('El stock debe ser 0 o mayor.'); return }

    setLoading(true)
    try {
      const params = `
        <nombre>${form.nombre.trim()}</nombre>
        <descripcion>${form.descripcion.trim()}</descripcion>
        <precio>${form.precio}</precio>
        <stock>${form.stock}</stock>
        <estado>${form.estado}</estado>`
      const doc = await callSoap('registrarProducto', creds, params)
      const msg = doc.getElementsByTagNameNS('*', 'mensaje')[0]?.textContent ?? 'Producto registrado'
      setSuccess(msg)
      setForm({ nombre: '', descripcion: '', precio: '', stock: '', estado: 'ACTIVO' })
      onRegistrado()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al registrar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={registrar} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-1">Nombre *</label>
          <input
            type="text"
            value={form.nombre}
            onChange={e => setField('nombre', e.target.value)}
            placeholder="Ej: Laptop Gamer"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-1">Descripción</label>
          <input
            type="text"
            value={form.descripcion}
            onChange={e => setField('descripcion', e.target.value)}
            placeholder="Descripción del producto"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Precio *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={form.precio}
            onChange={e => setField('precio', e.target.value)}
            placeholder="0.00"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Stock *</label>
          <input
            type="number"
            min="0"
            value={form.stock}
            onChange={e => setField('stock', e.target.value)}
            placeholder="0"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-1">Estado *</label>
          <select
            value={form.estado}
            onChange={e => setField('estado', e.target.value)}
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition bg-white"
          >
            <option value="ACTIVO">ACTIVO</option>
            <option value="INACTIVO">INACTIVO</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
          </svg>
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
          <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
          </svg>
          {success}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 rounded-xl transition-colors duration-150 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
            Registrando...
          </>
        ) : 'Registrar Producto'}
      </button>
    </form>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const SESSION_KEY = 'productos_wsse'

export default function ProductosPage() {
  const [creds, setCreds] = useState<Credentials | null>(null)
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('listar')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const saved = sessionStorage.getItem(SESSION_KEY)
    if (saved) {
      try { setCreds(JSON.parse(saved)) } catch { /* ignore */ }
    }
  }, [])

  async function handleLogin(username: string, password: string) {
    setLoginLoading(true)
    setLoginError(null)
    try {
      const testEnvelope = buildEnvelope('listarProductos', { username, password })
      const res = await fetch('/api/soap', {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8' },
        body: testEnvelope,
      })
      const text = await res.text()
      const doc = new DOMParser().parseFromString(text, 'text/xml')
      const fault = doc.getElementsByTagNameNS('*', 'Fault')[0]
      if (fault) {
        const msg = doc.getElementsByTagNameNS('*', 'faultstring')[0]?.textContent ?? 'Credenciales inválidas'
        setLoginError(msg)
        return
      }
      const saved = { username, password }
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved))
      setCreds(saved)
    } catch {
      setLoginError('No se pudo conectar con el servidor.')
    } finally {
      setLoginLoading(false)
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY)
    setCreds(null)
  }

  if (!creds) {
    return (
      <LoginForm
        title="Gestión de Productos"
        subtitle="Autenticación WS-Security requerida para acceder"
        onLogin={handleLogin}
        loading={loginLoading}
        error={loginError}
      />
    )
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'listar',    label: 'Listar productos' },
    { id: 'buscar',    label: 'Buscar por ID' },
    { id: 'registrar', label: 'Registrar' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-start justify-center p-4 pt-10">
      <div className="w-full max-w-2xl">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 shadow-lg mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10"/>
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Gestión de Productos</h1>
          <p className="text-gray-500 mt-1 text-sm">Servicio SOAP — Protegido con WS-Security</p>
          <div className="flex items-center justify-center gap-4 mt-2">
            <Link href="/" className="text-xs text-indigo-500 hover:text-indigo-700 underline">
              ← Consulta de Países
            </Link>
            <Link href="/paquetes" className="text-xs text-indigo-500 hover:text-indigo-700 underline">
              Gestión de Paquetes →
            </Link>
            <button
              onClick={handleLogout}
              className="text-xs text-red-500 hover:text-red-700 underline"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        {/* WS-Security badge */}
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 mb-4 text-xs text-amber-700">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
          </svg>
          <span>Sesión autenticada con WS-Security UsernameToken como <strong>{creds.username}</strong></span>
        </div>

        {/* Tab nav */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden mb-4">
          <div className="flex border-b border-gray-100">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex-1 py-3.5 text-sm font-semibold transition-colors ${
                  tab === t.id
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {tab === 'listar'    && <ListarTab key={refreshKey} creds={creds} />}
            {tab === 'buscar'    && <BuscarTab creds={creds} />}
            {tab === 'registrar' && (
              <RegistrarTab creds={creds} onRegistrado={() => setRefreshKey(k => k + 1)} />
            )}
          </div>
        </div>

        {/* WSDL link */}
        <p className="text-center text-xs text-gray-400">
          WSDL disponible en{' '}
          <a href="/api/soap?wsdl" target="_blank" className="text-indigo-400 hover:underline font-mono">
            /api/soap?wsdl
          </a>
        </p>
      </div>
    </div>
  )
}
