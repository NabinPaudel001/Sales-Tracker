import type { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import nodemailer from 'nodemailer';

let prisma: any = null;

// Lazy load Prisma
function getPrisma() {
  if (prisma) return prisma;
  try {
    prisma = require('./prisma').default;
    return prisma;
  } catch (error) {
    console.warn('Prisma is not available:', error);
    return null;
  }
}

// OTP storage (in production, use Redis or database)
const otpStore: Map<string, { otp: string; expiresAt: number }> = new Map();

export function generateOTP(): string {
  return Math.random().toString().slice(2, 8);
}

export function storeOTP(email: string, otp: string): void {
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
  otpStore.set(email, { otp, expiresAt });
}

export function verifyOTP(email: string, otp: string): boolean {
  const stored = otpStore.get(email);
  if (!stored) return false;
  
  if (Date.now() > stored.expiresAt) {
    otpStore.delete(email);
    return false;
  }
  
  const isValid = stored.otp === otp;
  if (isValid) {
    otpStore.delete(email); // OTP is one-time use
  }
  return isValid;
}

export async function sendOTPEmail(email: string, otp: string): Promise<void> {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_SERVER_HOST || 'smtp.ethereal.email',
      port: parseInt(process.env.EMAIL_SERVER_PORT || '587'),
      auth: {
        user: process.env.EMAIL_SERVER_USER,
        pass: process.env.EMAIL_SERVER_PASSWORD,
      },
    });

    const mailOptions = {
      from: process.env.EMAIL_FROM || '"Excel Admin" <noreply@example.com>',
      to: email,
      subject: `Your Login Code: ${otp}`,
      text: `Your One-Time Password is: ${otp}. It expires in 10 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e1e4e8; border-radius: 8px;">
          <h2 style="color: #24292e; text-align: center;">Excel Admin System</h2>
          <p style="color: #586069; font-size: 16px; text-align: center;">Use the code below to sign in to your account.</p>
          <div style="background-color: #f6f8fa; border-radius: 6px; padding: 20px; margin: 20px 0; text-align: center;">
            <span style="font-size: 32px; font-weight: bold; color: #0366d6; letter-spacing: 4px;">${otp}</span>
          </div>
          <p style="color: #586069; font-size: 14px; text-align: center;">This code will expire in 10 minutes. If you didn't request this code, please ignore this email.</p>
        </div>
      `,
    };

    if (process.env.EMAIL_SERVER_USER && process.env.EMAIL_SERVER_PASSWORD) {
      await transporter.sendMail(mailOptions);
    } else {
      console.log('--- OTP EMAIL (FALLBACK) ---');
      console.log(`To: ${email}`);
      console.log(`OTP: ${otp}`);
      console.log('-----------------------------');
    }
  } catch (error) {
    console.error('Failed to send OTP email:', error);
    throw error;
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      allowDangerousEmailAccountLinking: true,
    }),
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
        email: { label: "Email", type: "email" },
        otp: { label: "OTP", type: "text" },
        type: { label: "Type", type: "text" }
      },
      async authorize(credentials) {
        if (!credentials) return null;
        
        // Debug logs for login
        console.log('Login attempt:', { 
          type: credentials.type, 
          username: credentials.username, 
          email: credentials.email 
        });

        const dbPrisma = getPrisma();

        // 1. Admin Login Flow
        if (credentials.type === 'admin') {
          console.log('[AUTH] Admin login flow triggered');
          if (credentials.username === 'admin' && credentials.password === 'root1@3') {
            console.log('[AUTH] Admin credentials MATCHED');
            
            const adminData = { 
              id: 'admin-id', // Constant ID for admin 
              name: 'System Admin', 
              email: 'admin@system.com', 
              role: 'admin', 
              status: 'approved' 
            };

            if (!dbPrisma) {
              console.warn('[AUTH] Prisma not available, returning virtual admin user');
              return adminData;
            }

            try {
              let adminUser = await dbPrisma.user.findUnique({
                where: { email: 'admin@system.com' }
              });

              if (!adminUser) {
                console.log('[AUTH] Creating admin user in database');
                adminUser = await dbPrisma.user.create({
                  data: {
                    email: 'admin@system.com',
                    name: 'System Admin',
                    role: 'admin',
                    status: 'approved',
                  }
                });
              } else if (adminUser.role !== 'admin' || adminUser.status !== 'approved') {
                console.log('[AUTH] Updating existing admin user to ensure role/status');
                adminUser = await dbPrisma.user.update({
                  where: { id: adminUser.id },
                  data: { role: 'admin', status: 'approved' }
                });
              }
              
              const result = {
                id: adminUser.id.toString(),
                name: adminUser.name,
                email: adminUser.email,
                role: adminUser.role,
                status: adminUser.status,
              };
              console.log('[AUTH] Admin login successful, returning:', result);
              return result;
            } catch (dbError) {
              console.error('[AUTH] Database error in admin login:', dbError);
              return adminData; // Fallback
            }
          }
          console.warn('[AUTH] Admin credentials mismatch');
          return null;
        }

        // 2. OTP Verification Flow
        if (credentials.type === 'otp') {
          const { email, otp } = credentials;
          if (!email || !otp) return null;

          const isValid = verifyOTP(email, otp);
          if (!isValid) return null;

          if (!dbPrisma) {
            return { id: email, name: email, email, role: 'user', status: 'pending' };
          }

          let user = await dbPrisma.user.findUnique({ where: { email } });
          if (!user) {
            user = await dbPrisma.user.create({
              data: {
                email,
                name: email.split('@')[0],
                role: 'user',
                status: 'pending',
              }
            });
          }
          return {
            id: user.id.toString(),
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status,
          };
        }

        return null;
      }
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        console.log('[AUTH] JWT callback - user detected:', { id: user.id, role: user.role });
        token.id = user.id;
        token.status = user.status;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.status = token.status as string;
        session.user.role = token.role as string;
        console.log('[AUTH] Session callback - resulting role:', session.user.role);
      }
      return session;
    },
    async signIn({ user, account }) {
      console.log('[AUTH] signIn callback triggered for:', user.email);
      
      // Special case for admin login via credentials
      if (account?.provider === 'credentials' && user.email === 'admin@system.com') {
        console.log('[AUTH] signIn callback - Admin bypassed DB checks, allowing');
        return true;
      }

      if (!user.email) {
        console.warn('[AUTH] signIn callback - No email provided, rejecting');
        return false;
      }

      try {
        const dbPrisma = getPrisma();

        if (!dbPrisma) {
          console.warn('[AUTH] Prisma not available in signIn callback, allowing');
          return true;
        }

        // Find or create user
        let dbUser = await dbPrisma.user.findUnique({
          where: { email: user.email },
        });

        if (!dbUser) {
          console.log('[AUTH] signIn callback - User not found in DB, creating:', user.email);
          dbUser = await dbPrisma.user.create({
            data: {
              email: user.email,
              name: user.name || '',
              image: (user as any).image || null,
              role: (user as any).role || 'user',
              status: (user as any).status || 'pending',
            },
          });
        }

        console.log('[AUTH] signIn callback - SUCCESS for:', dbUser.email);
        // Store updated info back into user object for JWT callback
        user.id = dbUser.id.toString();
        (user as any).status = dbUser.status;
        (user as any).role = dbUser.role;

        return true;
      } catch (error) {
        console.error('[AUTH] Error in signIn callback:', error);
        return false;
      }
    },
  },
  pages: {
    signIn: '/auth/signin',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET,
};
