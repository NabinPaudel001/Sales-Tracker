'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function UploadPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
    } else if (status === 'authenticated' && session?.user?.status !== 'approved') {
      router.push('/auth/pending');
    }
  }, [status, session, router]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleFileUpload = async (file: File) => {
    // Validate file type
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setMessageType('error');
      setMessage('Only .xlsx files are allowed');
      return;
    }

    // Validate file size
    if (file.size > 5 * 1024 * 1024) {
      setMessageType('error');
      setMessage('File size exceeds 5MB limit');
      return;
    }

    try {
      setUploading(true);
      setMessage('');

      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        setMessageType('success');
        setMessage(`✓ ${data.message} - ${data.rowsInserted} rows inserted`);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        setMessageType('error');
        setMessage(`✗ ${data.error}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      setMessageType('error');
      setMessage('Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-600">Loading...</p>
      </div>
    );
  }

  if (status === 'unauthenticated' || session?.user?.status !== 'approved') {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Upload Excel</h1>
          <div className="flex gap-4">
            <a href="/dashboard" className="text-blue-600 hover:text-blue-700">
              Dashboard
            </a>
            {session?.user?.role === 'admin' && (
              <a href="/admin" className="text-blue-600 hover:text-blue-700">
                Admin Panel
              </a>
            )}
            <button
              onClick={() => {
                fetch('/api/auth/signout', { method: 'POST' });
                router.push('/');
              }}
              className="text-red-600 hover:text-red-700"
            >
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold mb-4 text-gray-900">Upload Excel File</h2>

          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Requirements:</h3>
            <ul className="list-disc list-inside text-gray-700 space-y-1">
              <li>File format: .xlsx only</li>
              <li>Maximum file size: 5MB</li>
              <li>Required columns: Date, Customer, Purchase, Sales, Pending</li>
              <li>Data validation: Dates, numbers, no scripts/injection</li>
            </ul>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition ${
              isDragging
                ? 'border-blue-600 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="text-blue-600 hover:text-blue-700 font-semibold disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Click to select or drag file here'}
            </button>
          </div>

          {message && (
            <div
              className={`mt-6 p-4 rounded-lg ${
                messageType === 'success'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {message}
            </div>
          )}

          <div className="mt-8 p-4 bg-gray-100 rounded-lg">
            <h3 className="font-semibold text-gray-900 mb-3">Sample Excel Format:</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="px-4 py-2 text-left">Date</th>
                    <th className="px-4 py-2 text-left">Customer</th>
                    <th className="px-4 py-2 text-left">Purchase</th>
                    <th className="px-4 py-2 text-left">Sales</th>
                    <th className="px-4 py-2 text-left">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  <tr>
                    <td className="px-4 py-2">2024-01-15</td>
                    <td className="px-4 py-2">John Doe</td>
                    <td className="px-4 py-2">1000</td>
                    <td className="px-4 py-2">800</td>
                    <td className="px-4 py-2">200</td>
                  </tr>
                  <tr className="bg-gray-50">
                    <td className="px-4 py-2">2024-01-16</td>
                    <td className="px-4 py-2">Jane Smith</td>
                    <td className="px-4 py-2">1500</td>
                    <td className="px-4 py-2">1200</td>
                    <td className="px-4 py-2">300</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
