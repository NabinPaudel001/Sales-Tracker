'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';

export default function OTPVerification() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');

  useEffect(() => {
    if (status === 'authenticated' && session?.user?.email) {
      setEmail(session.user.email);
    }
  }, [status, session]);

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !otp) {
      setMessageType('error');
      setMessage('Please enter email and OTP');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessageType('success');
        setMessage('OTP verified! Redirecting...');
        
        setTimeout(() => {
          if (data.status === 'approved') {
            router.push('/dashboard');
          } else {
            router.push('/auth/pending');
          }
        }, 2000);
      } else {
        setMessageType('error');
        setMessage(data.error || 'Failed to verify OTP');
      }
    } catch (error) {
      console.error('OTP verification error:', error);
      setMessageType('error');
      setMessage('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (!email) {
      setMessageType('error');
      setMessage('Email is required');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessageType('success');
        setMessage('OTP sent to your email. Check your inbox.');
        setOtp('');
      } else {
        setMessageType('error');
        setMessage(data.error || 'Failed to resend OTP');
      }
    } catch (error) {
      setMessageType('error');
      setMessage('Failed to resend OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Verify Your Email</h1>
          <p className="text-gray-600 mt-2">Enter the OTP sent to your email</p>
        </div>

        <form onSubmit={handleVerifyOTP} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === 'authenticated'}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              placeholder="your@email.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              One-Time Password (OTP)
            </label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              maxLength="6"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-center text-2xl letter-spacing font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="000000"
            />
            <p className="text-xs text-gray-600 mt-2">Enter the 6-digit OTP</p>
          </div>

          {message && (
            <div
              className={`p-4 rounded-lg text-sm ${
                messageType === 'success'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {loading ? 'Verifying...' : 'Verify OTP'}
          </button>
        </form>

        <button
          onClick={handleResendOTP}
          disabled={loading}
          className="w-full mt-4 text-blue-600 hover:text-blue-700 font-medium text-sm disabled:opacity-50"
        >
          Didn't receive OTP? Resend
        </button>

        <div className="mt-8 p-4 bg-gray-50 rounded-lg">
          <p className="text-xs text-gray-600">
            🔒 Your OTP is valid for 10 minutes. If it expires, click "Resend" to get a new one.
          </p>
        </div>

        <button
          onClick={() => signIn()}
          className="w-full mt-4 text-center text-blue-600 hover:text-blue-700 font-medium text-sm"
        >
          Back to Sign In
        </button>
      </div>
    </div>
  );
}
