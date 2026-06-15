'use client'

import { useState, useEffect, FormEvent } from 'react'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Estudiante {
  id: string
  nombre: string
  correo: string
  carrera: string
  fecha_ingreso: string
  estado: boolean
}

type Mode = 'list' | 'create' | 'edit'

const EMPTY_FORM = { nombre: '', correo: '', carrera: '', fecha_ingreso: '', estado: true }

// ─── GraphQL Client ───────────────────────────────────────────────────────────

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  if (json.errors?.length) throw new Error(json.errors[0].message)
  return json.data as T
}

const Q_LISTAR = `query { estudiantes { id nombre correo carrera fecha_ingreso estado } }`

const M_CREAR = `
  mutation Crear($input: EstudianteInput!) {
    crearEstudiante(input: $input) { id nombre correo carrera fecha_ingreso estado }
  }`

const M_ACTUALIZAR = `
  mutation Actualizar($id: ID!, $input: EstudianteInput!) {
    actualizarEstudiante(id: $id, input: $input) { id nombre correo carrera fecha_ingreso estado }
  }`

const M_ELIMINAR = `
  mutation Eliminar($id: ID!) {
    eliminarEstudiante(id: $id)
  }`

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function EstadoBadge({ estado }: { estado: boolean }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
      estado ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'
    }`}>
      {estado ? 'Activo' : 'Inactivo'}
    </span>
  )
}

// ─── List View ────────────────────────────────────────────────────────────────

function ListView({
  estudiantes,
  loading,
  onRefresh,
  onEdit,
  onDelete,
}: {
  estudiantes: Estudiante[]
  loading: boolean
  onRefresh: () => void
  onEdit: (e: Estudiante) => void
  onDelete: (id: string) => void
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          {estudiantes.length} estudiante{estudiantes.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={onRefresh}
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

      {estudiantes.length === 0 && !loading ? (
        <div className="text-center py-12 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
          </svg>
          <p className="text-sm">No hay estudiantes registrados.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                {['ID', 'Nombre', 'Correo', 'Carrera', 'Ingreso', 'Estado', ''].map(h => (
                  <th key={h} className="text-left py-2 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {estudiantes.map(e => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="py-3 px-2 font-mono text-gray-400 text-xs">#{e.id}</td>
                  <td className="py-3 px-2 font-medium text-gray-900 whitespace-nowrap">{e.nombre}</td>
                  <td className="py-3 px-2 text-gray-600 text-xs">{e.correo}</td>
                  <td className="py-3 px-2 text-gray-700 whitespace-nowrap">{e.carrera}</td>
                  <td className="py-3 px-2 text-gray-600 whitespace-nowrap">{formatDate(e.fecha_ingreso)}</td>
                  <td className="py-3 px-2"><EstadoBadge estado={e.estado} /></td>
                  <td className="py-3 px-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => onEdit(e)}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium px-2 py-1 rounded-lg hover:bg-indigo-50 transition-colors"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => onDelete(e.id)}
                        className="text-xs text-red-500 hover:text-red-700 font-medium px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Form View ────────────────────────────────────────────────────────────────

function FormView({
  mode,
  initial,
  onSuccess,
  onCancel,
}: {
  mode: 'create' | 'edit'
  initial: typeof EMPTY_FORM & { id?: string }
  onSuccess: () => void
  onCancel: () => void
}) {
  const [form, setForm] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function set(field: string, value: string | boolean) {
    setForm(f => ({ ...f, [field]: value }))
    setError('')
    setSuccess('')
  }

  function validate(): string {
    if (!form.nombre.trim())      return 'El nombre es requerido.'
    if (!form.correo.trim())      return 'El correo es requerido.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.correo)) return 'El correo no tiene un formato válido.'
    if (!form.carrera.trim())     return 'La carrera es requerida.'
    if (!form.fecha_ingreso)      return 'La fecha de ingreso es requerida.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.fecha_ingreso)) return 'Formato de fecha inválido. Use YYYY-MM-DD.'
    return ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')
    const err = validate()
    if (err) { setError(err); return }

    setLoading(true)
    try {
      const input = {
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        carrera: form.carrera.trim(),
        fecha_ingreso: form.fecha_ingreso,
        estado: form.estado,
      }

      if (mode === 'create') {
        await gql(M_CREAR, { input })
        setSuccess('Estudiante creado correctamente.')
        setForm(EMPTY_FORM)
      } else {
        await gql(M_ACTUALIZAR, { id: initial.id, input })
        setSuccess('Estudiante actualizado correctamente.')
      }
      onSuccess()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al guardar')
    } finally {
      setLoading(false)
    }
  }

  const isEdit = mode === 'edit'

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Nombre completo <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.nombre}
            onChange={e => set('nombre', e.target.value)}
            placeholder="Ej: María García"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Correo electrónico <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            value={form.correo}
            onChange={e => set('correo', e.target.value)}
            placeholder="estudiante@universidad.edu"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Carrera <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.carrera}
            onChange={e => set('carrera', e.target.value)}
            placeholder="Ej: Ingeniería de Software"
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Fecha de ingreso <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.fecha_ingreso}
            onChange={e => set('fecha_ingreso', e.target.value)}
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />
        </div>

        <div className="sm:col-span-2 flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={form.estado}
            onClick={() => set('estado', !form.estado)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${form.estado ? 'bg-indigo-600' : 'bg-gray-300'}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${form.estado ? 'translate-x-6' : 'translate-x-1'}`}/>
          </button>
          <span className="text-sm font-semibold text-gray-700">
            Estado: <span className={form.estado ? 'text-green-600' : 'text-gray-400'}>{form.estado ? 'Activo' : 'Inactivo'}</span>
          </span>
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

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
          ) : null}
          {isEdit ? 'Actualizar estudiante' : 'Crear estudiante'}
        </button>
        {isEdit && (
          <button
            type="button"
            onClick={onCancel}
            className="px-5 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EstudiantesPage() {
  const [mode, setMode] = useState<Mode>('list')
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Estudiante | null>(null)
  const [deleteError, setDeleteError] = useState('')

  async function cargar() {
    setLoading(true)
    try {
      const data = await gql<{ estudiantes: Estudiante[] }>(Q_LISTAR)
      setEstudiantes(data.estudiantes ?? [])
    } catch {
      // silently fail on background refresh
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { cargar() }, [])

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este estudiante? Esta acción no se puede deshacer.')) return
    setDeleteError('')
    try {
      await gql(M_ELIMINAR, { id })
      setEstudiantes(prev => prev.filter(e => e.id !== id))
    } catch (e: unknown) {
      setDeleteError(e instanceof Error ? e.message : 'Error al eliminar')
    }
  }

  function handleEdit(e: Estudiante) {
    setEditing(e)
    setMode('edit')
  }

  function handleSuccess() {
    cargar()
    if (mode === 'create') return
    setMode('list')
    setEditing(null)
  }

  const tabs = [
    { id: 'list' as Mode,   label: 'Estudiantes' },
    { id: 'create' as Mode, label: 'Nuevo estudiante' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-start justify-center p-4 pt-10">
      <div className="w-full max-w-3xl">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 shadow-lg mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Gestión de Estudiantes</h1>
          <p className="text-gray-500 mt-1 text-sm">API GraphQL — SQLite</p>
          <div className="flex items-center justify-center gap-4 mt-2 flex-wrap">
            <Link href="/" className="text-xs text-indigo-500 hover:text-indigo-700 underline">← Países</Link>
            <Link href="/productos" className="text-xs text-indigo-500 hover:text-indigo-700 underline">← Productos</Link>
            <Link href="/paquetes" className="text-xs text-indigo-500 hover:text-indigo-700 underline">← Paquetes</Link>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden mb-4">
          {/* Tabs */}
          <div className="flex border-b border-gray-100">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => { setMode(t.id); setEditing(null) }}
                className={`flex-1 py-3.5 text-sm font-semibold transition-colors ${
                  (mode === t.id || (mode === 'edit' && t.id === 'list'))
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {mode === 'edit' && t.id === 'list' ? 'Editar estudiante' : t.label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {deleteError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">{deleteError}</p>
            )}

            {mode === 'list' && (
              <ListView
                estudiantes={estudiantes}
                loading={loading}
                onRefresh={cargar}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            )}
            {mode === 'create' && (
              <FormView
                mode="create"
                initial={EMPTY_FORM}
                onSuccess={handleSuccess}
                onCancel={() => setMode('list')}
              />
            )}
            {mode === 'edit' && editing && (
              <FormView
                key={editing.id}
                mode="edit"
                initial={{ ...editing, id: editing.id }}
                onSuccess={handleSuccess}
                onCancel={() => { setMode('list'); setEditing(null) }}
              />
            )}
          </div>
        </div>

        {/* GraphQL info */}
        <div className="bg-white/60 rounded-xl px-5 py-4 text-xs text-gray-500 space-y-1">
          <p className="font-semibold text-gray-600 mb-2">Endpoint GraphQL</p>
          <p>
            <span className="font-mono bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">GET/POST</span>
            <span className="font-mono ml-2">/api/graphql</span>
            <a href="/api/graphql" target="_blank" className="ml-2 text-indigo-400 hover:underline">
              Abrir playground →
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
