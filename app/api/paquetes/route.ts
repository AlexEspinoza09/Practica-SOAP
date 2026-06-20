import { NextRequest } from 'next/server'
import { listarPaquetes, insertarPaquete } from '@/lib/db'
import { verifyToken, extractBearerToken } from '@/lib/auth'

function requireAuth(request: NextRequest): Response | null {
  const token = extractBearerToken(request.headers.get('Authorization'))
  if (!token) {
    return Response.json({ error: 'Token de autorización requerido.' }, { status: 401 })
  }
  try {
    verifyToken(token)
    return null
  } catch {
    return Response.json({ error: 'Token inválido o expirado.' }, { status: 401 })
  }
}

export async function GET(request: NextRequest) {
  const authError = requireAuth(request)
  if (authError) return authError

  const paquetes = listarPaquetes()
  return Response.json(paquetes, { status: 200 })
}

export async function POST(request: NextRequest) {
  const authError = requireAuth(request)
  if (authError) return authError

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'El cuerpo de la solicitud debe ser JSON válido' }, { status: 400 })
  }

  const { codigo, destinatario, fechaIngreso } = body

  if (!codigo || !String(codigo).trim()) {
    return Response.json({ error: 'El campo codigo es requerido' }, { status: 400 })
  }

  if (!destinatario || !String(destinatario).trim()) {
    return Response.json({ error: 'El campo destinatario es requerido' }, { status: 400 })
  }

  if (String(destinatario).trim().length > 100) {
    return Response.json(
      { error: 'El destinatario no puede superar 100 caracteres' },
      { status: 400 }
    )
  }

  if (!fechaIngreso) {
    return Response.json({ error: 'El campo fechaIngreso es requerido' }, { status: 400 })
  }

  const fechaStr = String(fechaIngreso)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaStr) || isNaN(new Date(fechaStr).getTime())) {
    return Response.json(
      { error: 'Formato de fecha inválido. Use YYYY-MM-DD (ej: 2025-11-01)' },
      { status: 400 }
    )
  }

  try {
    const paquete = insertarPaquete(
      String(codigo).trim(),
      String(destinatario).trim(),
      fechaStr
    )
    return Response.json(paquete, { status: 201 })
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      return Response.json(
        { error: `Ya existe un paquete con el codigo "${String(codigo).trim()}"` },
        { status: 409 }
      )
    }
    console.error('[POST /api/paquetes]', err)
    return Response.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
