import NextAuth, { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Usuario", type: "text", placeholder: "admin@velara.com" },
        password: { label: "Contraseña", type: "password" }
      },
      async authorize(credentials) {
        // MOCK AUTHENTICATION con Roles
        if (credentials?.password === "admin123") {
          if (credentials.username === "admin@velara.com") {
            return { id: "1", name: "Administrador de Validación", email: "admin@velara.com", role: "Admin" }
          }
          if (credentials.username === "revisor@velara.com") {
            return { id: "2", name: "Carlos Revisor", email: "revisor@velara.com", role: "Revisor" }
          }
          if (credentials.username === "lector@velara.com") {
            return { id: "3", name: "Marta Lectora", email: "lector@velara.com", role: "Lector" }
          }
        }
        return null
      }
    })
  ],
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60, // 24 hours
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as string
      }
      return session
    }
  },
  secret: process.env.NEXTAUTH_SECRET || "velara-secret-key-development",
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
