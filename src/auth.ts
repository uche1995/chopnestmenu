import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/db/client";

const credentialsSchema = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  useSecureCookies: process.env.NODE_ENV === "production",
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/admin/login" },
  providers: [Credentials({
    credentials: { email: {}, password: { type: "password" } },
    async authorize(raw) {
      const parsed = credentialsSchema.safeParse(raw);
      if (!parsed.success) return null;
      const { rows } = await getPool().query("SELECT id,name,email,password_hash,role,is_active FROM users WHERE email=$1 LIMIT 1", [parsed.data.email.toLowerCase()]);
      const user = rows[0];
      if (!user || !user.is_active || !(await bcrypt.compare(parsed.data.password, user.password_hash as string))) return null;
      return { id: user.id as string, name: user.name as string, email: user.email as string, role: user.role as string };
    },
  })],
  callbacks: {
    async jwt({ token, user }) {
      if (user) { token.sub = user.id; token.role = (user as typeof user & { role?: string }).role; }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) Object.assign(session.user, { id: token.sub, role: token.role });
      return session;
    },
  },
});
