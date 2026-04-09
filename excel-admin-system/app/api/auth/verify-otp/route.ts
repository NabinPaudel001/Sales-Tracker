import { NextRequest, NextResponse } from 'next/server';
import { verifyOTP } from '@/lib/auth';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const { email, otp } = await request.json();

    // Validate input
    if (!email || !otp) {
      return NextResponse.json(
        { error: 'Email and OTP are required' },
        { status: 400 }
      );
    }

    // Verify OTP
    const isValidOTP = verifyOTP(email, otp);
    if (!isValidOTP) {
      return NextResponse.json(
        { error: 'Invalid or expired OTP' },
        { status: 400 }
      );
    }

    // Try to use Prisma, but don't fail if it's not available
    try {
      const prisma = require('@/lib/prisma').default;

      // Check if user exists, if not create them
      let user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user) {
        // Get user name from email or create with email
        const nameParts = email.split('@')[0];
        user = await prisma.user.create({
          data: {
            email,
            name: nameParts,
            role: 'user',
            status: 'pending',
          },
        });
      } else if (user.status === 'pending') {
        // User exists but not approved yet
        return NextResponse.json(
          {
            success: true,
            message: 'OTP verified. Awaiting admin approval.',
            status: 'pending'
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          message: 'OTP verified successfully',
          status: user.status
        },
        { status: 200 }
      );
    } catch (dbError) {
      console.warn('Database operations not available, skipping user creation');
      return NextResponse.json(
        {
          success: true,
          message: 'OTP verified successfully',
          status: 'pending'
        },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error('OTP verification error:', error);
    return NextResponse.json(
      { error: 'Failed to verify OTP' },
      { status: 500 }
    );
  }
}
