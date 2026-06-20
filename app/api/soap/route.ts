import { NextRequest } from 'next/server'
import {
  listarProductos,
  obtenerProductoPorId,
  registrarProducto,
  findUserByUsername,
  type Producto,
} from '@/lib/db'
import { checkPassword } from '@/lib/auth'

const NS = 'http://productos.soap.local'

// ─── Helpers ────────────────────────────────────────────────────────────────

function xml(body: string, status = 200): Response {
  return new Response(
    `<?xml version="1.0" encoding="utf-8"?>\n<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">\n  <soap:Body>\n    ${body}\n  </soap:Body>\n</soap:Envelope>`,
    { status, headers: { 'Content-Type': 'text/xml; charset=utf-8' } }
  )
}

function fault(message: string, code = 'soap:Client', status = 400): Response {
  return xml(
    `<soap:Fault>\n      <faultcode>${code}</faultcode>\n      <faultstring>${message}</faultstring>\n    </soap:Fault>`,
    status
  )
}

function authFault(): Response {
  return fault('Acceso no autorizado. Se requiere WS-Security UsernameToken válido.', 'soap:Client', 401)
}

function validateWsSecurity(rawXml: string): boolean {
  const username = get(rawXml, 'Username')
  const password = get(rawXml, 'Password')
  console.log('[WS-Sec] username:', JSON.stringify(username), '| password:', JSON.stringify(password))
  if (!username || !password) { console.log('[WS-Sec] FAIL: credenciales vacías'); return false }
  const user = findUserByUsername(username)
  console.log('[WS-Sec] user found:', user ? user.username : 'NOT FOUND')
  if (!user) return false
  const ok = checkPassword(password, user.password_hash)
  console.log('[WS-Sec] checkPassword:', ok)
  return ok
}

function get(rawXml: string, tag: string): string {
  const m = rawXml.match(new RegExp(`<(?:[^:>]+:)?${tag}(?=[\\s>/])[^>]*>([^<]*)`, 'i'))
  return m?.[1]?.trim() ?? ''
}

function productoXml(p: Producto): string {
  return `<producto>
        <id>${p.id}</id>
        <nombre>${p.nombre}</nombre>
        <descripcion>${p.descripcion ?? ''}</descripcion>
        <precio>${p.precio}</precio>
        <stock>${p.stock}</stock>
        <estado>${p.estado}</estado>
      </producto>`
}

// ─── WSDL ────────────────────────────────────────────────────────────────────

const WSDL = `<?xml version="1.0" encoding="UTF-8"?>
<wsdl:definitions name="ProductosService"
  targetNamespace="${NS}"
  xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
  xmlns:tns="${NS}"
  xmlns:xsd="http://www.w3.org/2001/XMLSchema">

  <wsdl:types>
    <xsd:schema targetNamespace="${NS}">
      <xsd:complexType name="Producto">
        <xsd:sequence>
          <xsd:element name="id"          type="xsd:int"/>
          <xsd:element name="nombre"      type="xsd:string"/>
          <xsd:element name="descripcion" type="xsd:string"/>
          <xsd:element name="precio"      type="xsd:decimal"/>
          <xsd:element name="stock"       type="xsd:int"/>
          <xsd:element name="estado"      type="xsd:string"/>
        </xsd:sequence>
      </xsd:complexType>
    </xsd:schema>
  </wsdl:types>

  <!-- Messages -->
  <wsdl:message name="listarProductosRequest"/>
  <wsdl:message name="listarProductosResponse">
    <wsdl:part name="return" type="tns:Producto"/>
  </wsdl:message>

  <wsdl:message name="obtenerProductoPorIdRequest">
    <wsdl:part name="id" type="xsd:int"/>
  </wsdl:message>
  <wsdl:message name="obtenerProductoPorIdResponse">
    <wsdl:part name="return" type="tns:Producto"/>
  </wsdl:message>

  <wsdl:message name="registrarProductoRequest">
    <wsdl:part name="nombre"      type="xsd:string"/>
    <wsdl:part name="descripcion" type="xsd:string"/>
    <wsdl:part name="precio"      type="xsd:decimal"/>
    <wsdl:part name="stock"       type="xsd:int"/>
    <wsdl:part name="estado"      type="xsd:string"/>
  </wsdl:message>
  <wsdl:message name="registrarProductoResponse">
    <wsdl:part name="mensaje" type="xsd:string"/>
  </wsdl:message>

  <!-- Port Type -->
  <wsdl:portType name="ProductosPortType">
    <wsdl:operation name="listarProductos">
      <wsdl:input  message="tns:listarProductosRequest"/>
      <wsdl:output message="tns:listarProductosResponse"/>
    </wsdl:operation>
    <wsdl:operation name="obtenerProductoPorId">
      <wsdl:input  message="tns:obtenerProductoPorIdRequest"/>
      <wsdl:output message="tns:obtenerProductoPorIdResponse"/>
    </wsdl:operation>
    <wsdl:operation name="registrarProducto">
      <wsdl:input  message="tns:registrarProductoRequest"/>
      <wsdl:output message="tns:registrarProductoResponse"/>
    </wsdl:operation>
  </wsdl:portType>

  <!-- Binding -->
  <wsdl:binding name="ProductosBinding" type="tns:ProductosPortType">
    <soap:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
    <wsdl:operation name="listarProductos">
      <soap:operation soapAction="listarProductos"/>
      <wsdl:input><soap:body use="literal"/></wsdl:input>
      <wsdl:output><soap:body use="literal"/></wsdl:output>
    </wsdl:operation>
    <wsdl:operation name="obtenerProductoPorId">
      <soap:operation soapAction="obtenerProductoPorId"/>
      <wsdl:input><soap:body use="literal"/></wsdl:input>
      <wsdl:output><soap:body use="literal"/></wsdl:output>
    </wsdl:operation>
    <wsdl:operation name="registrarProducto">
      <soap:operation soapAction="registrarProducto"/>
      <wsdl:input><soap:body use="literal"/></wsdl:input>
      <wsdl:output><soap:body use="literal"/></wsdl:output>
    </wsdl:operation>
  </wsdl:binding>

  <!-- Service -->
  <wsdl:service name="ProductosService">
    <wsdl:port name="ProductosPort" binding="tns:ProductosBinding">
      <soap:address location="http://localhost:3000/api/soap"/>
    </wsdl:port>
  </wsdl:service>

</wsdl:definitions>`

// ─── Handlers ────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.has('wsdl')) {
    return new Response(WSDL, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } })
  }
  return Response.json({ info: 'POST para SOAP, GET ?wsdl para el WSDL' })
}

export async function POST(request: NextRequest) {
  let rawXml: string
  try {
    rawXml = await request.text()
  } catch {
    return fault('No se pudo leer el cuerpo de la solicitud')
  }

  if (!validateWsSecurity(rawXml)) return authFault()

  const opMatch = rawXml.match(
    /<(?:[^:>]+:)?(listarProductos|obtenerProductoPorId|registrarProducto)[\s/>]/
  )
  if (!opMatch) return fault('Operación SOAP no reconocida')

  const op = opMatch[1]

  try {
    // ── listarProductos ────────────────────────────────────────────────────
    if (op === 'listarProductos') {
      const productos = listarProductos()
      const items = productos.map(productoXml).join('\n    ')
      return xml(
        `<listarProductosResponse xmlns="${NS}">\n    ${items || '<sin_resultados/>'}\n    </listarProductosResponse>`
      )
    }

    // ── obtenerProductoPorId ───────────────────────────────────────────────
    if (op === 'obtenerProductoPorId') {
      const idStr = get(rawXml, 'id')
      const id = parseInt(idStr, 10)
      if (isNaN(id)) return fault('El campo id debe ser un número entero')

      const producto = obtenerProductoPorId(id)
      if (!producto) return fault(`No existe un producto con id ${id}`)

      return xml(
        `<obtenerProductoPorIdResponse xmlns="${NS}">\n    ${productoXml(producto)}\n    </obtenerProductoPorIdResponse>`
      )
    }

    // ── registrarProducto ──────────────────────────────────────────────────
    if (op === 'registrarProducto') {
      const nombre      = get(rawXml, 'nombre')
      const descripcion = get(rawXml, 'descripcion')
      const precioStr   = get(rawXml, 'precio')
      const stockStr    = get(rawXml, 'stock')
      const estado      = get(rawXml, 'estado').toUpperCase()

      if (!nombre)
        return fault('El nombre del producto no puede estar vacío')

      const precio = parseFloat(precioStr)
      if (isNaN(precio) || precio <= 0)
        return fault('El precio debe ser un número mayor a 0')

      const stock = parseInt(stockStr, 10)
      if (isNaN(stock) || stock < 0)
        return fault('El stock debe ser un número entero mayor o igual a 0')

      if (estado !== 'ACTIVO' && estado !== 'INACTIVO')
        return fault('El estado debe ser ACTIVO o INACTIVO')

      const id = registrarProducto(nombre, descripcion, precio, stock, estado)
      return xml(
        `<registrarProductoResponse xmlns="${NS}">\n      <mensaje>Producto registrado con ID ${id}</mensaje>\n    </registrarProductoResponse>`
      )
    }
  } catch (err) {
    console.error('[SOAP]', err)
    return fault('Error interno del servidor')
  }

  return fault('Operación no implementada')
}
