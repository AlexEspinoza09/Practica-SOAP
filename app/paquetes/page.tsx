'use client'

import { useState, useEffect, FormEvent } from 'react'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Paquete {
  id: number
  codigo: string
  destinatario: string
  fechaIngreso: string
}

type Tab = 'listar' | 'registrar'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}

// ─── Listar Tab ───────────────────────────────────────────────────────────────

function ListarTab() {
  const [paquetes, setPaquetes] = useState<Paquete[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function cargar() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/paquetes')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al cargar')
      setPaquetes(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error de red')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { cargar() }, [])

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          {paquetes.length} paquete{paquetes.length !== 1 ? 's' : ''} registrado{paquetes.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={cargar}
          disabled={loading}
          className="text-sm text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1.5 disabled:opacity-50"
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

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">{error}</p>
      )}

      {paquetes.length === 0 && !loading ? (
        <div className="text-center py-12 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10"/>
          </svg>
          <p className="text-sm">No hay paquetes registrados aún.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                {['ID', 'Código', 'Destinatario', 'Fecha Ingreso'].map(h => (
                  <th key={h} className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paquetes.map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="py-3 px-3 font-mono text-gray-400 text-xs">#{p.id}</td>
                  <td className="py-3 px-3 font-mono font-semibold text-indigo-700">{p.codigo}</td>
                  <td className="py-3 px-3 text-gray-800">{p.destinatario}</td>
                  <td className="py-3 px-3 text-gray-600">{formatDate(p.fechaIngreso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Registrar Tab ────────────────────────────────────────────────────────────

function RegistrarTab({ onRegistrado }: { onRegistrado: () => void }) {
  const [form, setForm] = useState({ codigo: '', destinatario: '', fechaIngreso: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState<Paquete | null>(null)

  function set(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }))
    setError('')
    setSuccess(null)
  }

  function validate(): string {
    if (!form.codigo.trim())        return 'El código es requerido.'
    if (!form.destinatario.trim())  return 'El destinatario es requerido.'
    if (form.destinatario.trim().length > 100) return 'El destinatario no puede superar 100 caracteres.'
    if (!form.fechaIngreso)         return 'La fecha de ingreso es requerida.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.fechaIngreso)) return 'Formato de fecha inválido. Use YYYY-MM-DD.'
    return ''
  }

  async function registrar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess(null)

    const err = validate()
    if (err) { setError(err); return }

    setLoading(true)
    try {
      const res = await fetch('/api/paquetes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo: form.codigo.trim(),
          destinatario: form.destinatario.trim(),
          fechaIngreso: form.fechaIngreso,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Error al registrar el paquete')
      } else {
        setSuccess(data)
        setForm({ codigo: '', destinatario: '', fechaIngreso: '' })
        onRegistrado()
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={registrar} noValidate className="space-y-4">
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          Código de tracking <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={form.codigo}
          onChange={e => set('codigo', e.target.value)}
          placeholder="Ej: EC-XYZ-0001"
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          Destinatario <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={form.destinatario}
          onChange={e => set('destinatario', e.target.value)}
          placeholder="Nombre completo"
          maxLength={100}
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
        />
        <p className="text-xs text-gray-400 mt-1 text-right">{form.destinatario.length}/100</p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          Fecha de ingreso <span className="text-red-500">*</span>
        </label>
        <input
          type="date"
          value={form.fechaIngreso}
          onChange={e => set('fechaIngreso', e.target.value)}
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
        />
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
        <div className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
          <p className="font-semibold mb-1">Paquete registrado — ID #{success.id}</p>
          <p className="font-mono text-xs text-green-600">{JSON.stringify(success, null, 2)}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
            Registrando...
          </>
        ) : 'Registrar paquete'}
      </button>
    </form>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PaquetesPage() {
  const [tab, setTab] = useState<Tab>('listar')
  const [refreshKey, setRefreshKey] = useState(0)

  const tabs: { id: Tab; label: string }[] = [
    { id: 'listar',    label: 'Listar paquetes' },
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
          <h1 className="text-3xl font-bold text-gray-900">Gestión de Paquetes</h1>
          <p className="text-gray-500 mt-1 text-sm">API REST — SQLite</p>
          <div className="flex items-center justify-center gap-4 mt-2">
            <Link href="/" className="text-xs text-indigo-500 hover:text-indigo-700 underline">
              ← Consulta de Países
            </Link>
            <Link href="/productos" className="text-xs text-indigo-500 hover:text-indigo-700 underline">
              ← Gestión de Productos
            </Link>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden mb-4">
          {/* Tabs */}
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
            {tab === 'listar'    && <ListarTab key={refreshKey} />}
            {tab === 'registrar' && (
              <RegistrarTab onRegistrado={() => { setRefreshKey(k => k + 1) }} />
            )}
          </div>
        </div>

        {/* API info */}
        <div className="bg-white/60 rounded-xl px-5 py-4 text-xs text-gray-500 space-y-1">
          <p className="font-semibold text-gray-600 mb-2">Endpoints REST</p>
          <p><span className="font-mono bg-green-100 text-green-700 px-1.5 py-0.5 rounded">GET</span>  <span className="font-mono ml-1">/api/paquetes</span> — lista todos los paquetes</p>
          <p><span className="font-mono bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">POST</span> <span className="font-mono ml-1">/api/paquetes</span> — registra un nuevo paquete</p>
        </div>
      </div>
    </div>
  )
}
