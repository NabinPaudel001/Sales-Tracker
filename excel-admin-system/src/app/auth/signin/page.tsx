'use client';

import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function SignIn() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      const result = await signIn('google', {
        redirect: false,
      });

      if (result?.error) {
        alert('Sign-in failed: ' + result.error);
      } else if (result?.ok) {
        router.push('/auth/otp');
      }
    } catch (error) {
      console.error('Sign-in error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Excel Admin System</h1>
          <p className="text-gray-600 mt-2">Manage your data efficiently</p>
        </div>

        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-white border-2 border-gray-300 rounded-lg px-4 py-3 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition"
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <image href="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZmlsbD0iIzQyODVGNCIgZD0iTTIyLjU2IDEyLjI1YzAgLS43OC0uMDctMS41Mi0uMi0yLjI1SDEydjQuMjZoNi4yNGMtLjI2IDEuMzcuNjQgMi41NiAxLjcgMy4zMXYyLjc3aDE3LjVjMS41OS0xLjQzIDIuNTYtMy41NCAyLjU2LTZ4MTEiLz48L3N2Zz4=" />
            <text x="10" y="15" fill="white" fontSize="14">
              {loading ? 'Signing in...' : 'Sign in with Google'}
            </text>
          </svg>
          {loading ? 'Signing in...' : 'Sign in with Google'}
        </button>

        <div className="mt-8 p-4 bg-blue-50 rounded-lg">
          <h3 className="font-semibold text-gray-900 mb-2">How it works:</h3>
          <ol className="list-decimal list-inside text-sm text-gray-700 space-y-1">
            <li>Sign in with your Gmail account</li>
            <li>Verify your email with OTP</li>
            <li>Wait for admin approval</li>
            <li>Upload and manage Excel data</li>
          </ol>
        </div>

        <div className="mt-8 p-4 bg-gray-50 rounded-lg">
          <p className="text-xs text-gray-600">
            💡 New users will receive an OTP via email after signing in with Gmail. Only approved users can upload files and access the dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}
