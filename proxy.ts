import { withAuth } from "next-auth/middleware"

export default withAuth({
  pages: {
    signIn: "/login",
  },
})

export const config = {
  // Proteger la bandeja de entrada y las rutas de revisión.
  // Permitimos el acceso libre estático y a /login.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|login).*)"],
}
