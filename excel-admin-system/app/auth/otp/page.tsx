'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';

function OTPContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');

  useEffect(() => {
    const emailParam = searchParams.get('email');
    if (emailParam) {
      setEmail(emailParam);
    } else if (status === 'authenticated' && session?.user?.email) {
      setEmail(session.user.email);
    }
  }, [status, session, searchParams]);

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !otp) {
      setMessageType('error');
      setMessage('Please enter email and OTP');
      return;
    }

    try {
      setLoading(true);
      setMessage('');
      
      const result = await signIn('credentials', {
        email,
        otp,
        type: 'otp',
        redirect: false,
      });

      if (result?.error) {
        setMessageType('error');
        setMessage('Invalid or expired OTP');
      } else {
        setMessageType('success');
        setMessage('OTP verified! Redirecting...');
        
        // Fetch current session to check status
        const sessionRes = await fetch('/api/auth/session');
        const sessionData = await sessionRes.json();
        
        setTimeout(() => {
          if (sessionData?.user?.status === 'approved') {
            router.push('/dashboard');
          } else {
            router.push('/auth/pending');
          }
        }, 1500);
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
        setMessage('New code sent to your email');
        setOtp('');
      } else {
        setMessageType('error');
        setMessage(data.error || 'Failed to resend code');
      }
    } catch (error) {
      setMessageType('error');
      setMessage('Failed to resend code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center px-4 relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full"></div>
      
      <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-3xl shadow-2xl p-8 max-w-md w-full relative z-10">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-blue-600/20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-blue-500/20">
            <svg className="w-8 h-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Verify Identity</h1>
          <p className="text-slate-400 mt-2">Enter the 6-digit code sent to your email</p>
        </div>

        <form onSubmit={handleVerifyOTP} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2 ml-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!!searchParams.get('email')}
              className="w-full bg-slate-800/50 border border-slate-700 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:bg-slate-900/50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-4 ml-1">One-Time Password</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              maxLength={6}
              className="w-full bg-slate-800/50 border border-slate-700 text-white rounded-xl px-4 py-4 text-center text-3xl tracking-[0.5em] font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              placeholder="000000"
            />
          </div>

          {message && (
            <div
              className={`p-4 rounded-xl text-sm border ${
                messageType === 'success'
                  ? 'bg-green-500/10 border-green-500/20 text-green-400'
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              } animate-in fade-in slide-in-from-top-2 duration-300`}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold py-4 rounded-xl hover:from-blue-500 hover:to-indigo-500 shadow-lg shadow-blue-500/25 transition-all disabled:opacity-50 active:scale-[0.98]"
          >
            {loading ? 'Verifying...' : 'Verify & Sign In'}
          </button>
        </form>

        <div className="mt-8 space-y-4">
          <button
            onClick={handleResendOTP}
            disabled={loading}
            className="w-full text-slate-400 hover:text-white font-medium text-sm transition-colors disabled:opacity-50"
          >
            Didn't receive a code? <span className="text-blue-500">Resend</span>
          </button>

          <button
            onClick={() => router.push('/auth/signin')}
            className="w-full text-slate-500 hover:text-slate-300 font-medium text-sm transition-colors"
          >
            ← Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}

export default function OTPVerification() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0f172a] flex items-center justify-center text-white">Loading...</div>}>
      <OTPContent />
    </Suspense>
  );
}
