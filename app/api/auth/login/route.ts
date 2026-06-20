import { findUserByUsername } from '@/lib/db'
import { signToken, checkPassword } from '@/lib/auth'

export async function POST(req: Request) {
  let body: { username?: string; password?: string }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Cuerpo de solicitud inválido.' }, { status: 400 })
  }

  const { username, password } = body
  if (!username || !password) {
    return Response.json({ error: 'Se requieren username y password.' }, { status: 400 })
  }

  const user = findUserByUsername(username)
  if (!user || !checkPassword(password, user.password_hash)) {
    return Response.json({ error: 'Credenciales inválidas.' }, { status: 401 })
  }

  const token = signToken({ sub: user.id, username: user.username })
  return Response.json({ token })
}
