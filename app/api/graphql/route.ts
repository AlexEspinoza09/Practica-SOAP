import { createYoga, createSchema } from 'graphql-yoga'
import { GraphQLError } from 'graphql'
import {
  listarEstudiantes,
  obtenerEstudiantePorId,
  crearEstudiante,
  actualizarEstudiante,
  eliminarEstudiante,
  type Estudiante,
} from '@/lib/db'

// ─── Schema ──────────────────────────────────────────────────────────────────

const typeDefs = /* GraphQL */ `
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
`

// ─── Resolvers ────────────────────────────────────────────────────────────────

type Input = Omit<Estudiante, 'id'>

const resolvers = {
  Query: {
    estudiantes: () => listarEstudiantes(),
    estudiante: (_: unknown, { id }: { id: string }) =>
      obtenerEstudiantePorId(parseInt(id, 10)) ?? null,
  },
  Mutation: {
    crearEstudiante: (_: unknown, { input }: { input: Input }) => {
      try {
        return crearEstudiante(input)
      } catch (err: unknown) {
        if (err instanceof Error && err.message.includes('UNIQUE constraint failed'))
          throw new GraphQLError('Ya existe un estudiante registrado con ese correo electrónico.')
        throw err
      }
    },

    actualizarEstudiante: (_: unknown, { id, input }: { id: string; input: Input }) => {
      const numId = parseInt(id, 10)
      if (isNaN(numId)) throw new GraphQLError('El ID debe ser un número entero válido.')
      try {
        const result = actualizarEstudiante(numId, input)
        if (!result) throw new GraphQLError(`No existe un estudiante con ID ${id}.`)
        return result
      } catch (err: unknown) {
        if (err instanceof Error && err.message.includes('UNIQUE constraint failed'))
          throw new GraphQLError('Ya existe un estudiante registrado con ese correo electrónico.')
        throw err
      }
    },

    eliminarEstudiante: (_: unknown, { id }: { id: string }) => {
      const numId = parseInt(id, 10)
      if (isNaN(numId)) throw new GraphQLError('El ID debe ser un número entero válido.')
      const eliminado = eliminarEstudiante(numId)
      if (!eliminado) throw new GraphQLError(`No existe un estudiante con ID ${id}.`)
      return true
    },
  },
}

// ─── Yoga ─────────────────────────────────────────────────────────────────────

const { handleRequest } = createYoga({
  schema: createSchema({ typeDefs, resolvers }),
  graphqlEndpoint: '/api/graphql',
})

export function GET(req: Request) { return handleRequest(req, {}) }
export function POST(req: Request) { return handleRequest(req, {}) }
