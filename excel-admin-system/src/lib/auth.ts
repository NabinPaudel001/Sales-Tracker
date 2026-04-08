import NextAuth, { type NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import prisma from './prisma';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

// Email transporter configuration
const emailTransporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

// Store OTP in memory (for production, use Redis or database)
const otpStore = new Map<
  string,
  { otp: string; expiresAt: number; email: string }
>();

export const generateOTP = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const sendOTPEmail = async (email: string, otp: string) => {
  try {
    await emailTransporter.sendMail({
      from: process.env.GMAIL_USER,
      to: email,
      subject: 'Your Excel Admin System OTP',
      html: `
        <h2>OTP Verification</h2>
        <p>Your One-Time Password (OTP) is:</p>
        <h1 style="font-size: 32px; font-weight: bold; color: #007bff;">${otp}</h1>
        <p>This OTP is valid for 10 minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
      `,
    });
  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw error;
  }
};

export const storeOTP = (email: string, otp: string) => {
  otpStore.set(email, {
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
    email,
  });
};

export const verifyOTP = (email: string, otp: string): boolean => {
  const storedData = otpStore.get(email);
  if (!storedData) return false;
  if (Date.now() > storedData.expiresAt) {
    otpStore.delete(email);
    return false;
  }
  const isValid = storedData.otp === otp;
  if (isValid) {
    otpStore.delete(email);
  }
  return isValid;
};

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  pages: {
    signIn: '/auth/signin',
    newUser: '/auth/otp',
  },
  callbacks: {
    async signIn({ user, account, isNewUser }) {
      if (isNewUser && user.email) {
        // New user - generate and send OTP
        const otp = generateOTP();
        await storeOTP(user.email, otp);
        await sendOTPEmail(user.email, otp);

        // Update user status to pending
        await prisma.user.update({
          where: { email: user.email },
          data: { status: 'pending', role: 'user' },
        });
      }

      // Check if user is approved
      const existingUser = await prisma.user.findUnique({
        where: { email: user.email! },
      });

      if (!existingUser) {
        return false;
      }

      if (existingUser.status === 'approved') {
        return true;
      }

      return '/auth/pending';
    },
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        session.user.role = user.role;
        session.user.status = user.status;
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.status = user.status;
      }
      return token;
    },
  },
  events: {
    async signIn({ user, isNewUser }) {
      if (isNewUser && user.email) {
        // Generate and send OTP for new users
        const otp = generateOTP();
        await storeOTP(user.email, otp);
        await sendOTPEmail(user.email, otp);
      }
    },
  },
  session: {
    strategy: 'database',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
};

export default NextAuth(authOptions);
