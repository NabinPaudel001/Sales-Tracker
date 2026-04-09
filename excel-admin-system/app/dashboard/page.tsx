'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

interface ExcelData {
  id: number;
  date: string;
  customer: string;
  purchase: number;
  sales: number;
  pending: number;
  createdAt: string;
}

interface Metrics {
  totalRecords: number;
  totalPurchase: number;
  totalSales: number;
  totalPending: number;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [data, setData] = useState<ExcelData[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
    } else if (status === 'authenticated' && session?.user?.status !== 'approved') {
      router.push('/auth/pending');
    } else if (status === 'authenticated') {
      fetchMetrics();
      fetchData();
    }
  }, [status, session, router, page, sortBy, sortOrder, searchTerm]);

  const fetchMetrics = async () => {
    try {
      const res = await fetch('/api/dashboard/metrics');
      const data = await res.json();
      if (res.ok) {
        setMetrics(data);
      } else {
        console.error('Failed to fetch metrics:', data.error);
      }
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        sortBy,
        sortOrder,
        search: searchTerm,
      });
      const res = await fetch(`/api/dashboard/data?${params}`);
      const result = await res.json();
      
      if (res.ok && result.data) {
        setData(result.data);
        setTotalPages(result.pagination?.totalPages || 1);
      } else {
        console.error('Failed to fetch data:', result.error);
        setData([]);
        setTotalPages(1);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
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
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-600">Welcome, {session?.user?.email}</p>
          </div>
          <div className="flex gap-4">
            <a href="/upload" className="text-blue-600 hover:text-blue-700">
              Upload Excel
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

      <main className="max-w-7xl mx-auto px-4 py-12">
        {/* Metrics */}
        {metrics && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600 text-sm font-medium">Total Records</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {metrics.totalRecords}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600 text-sm font-medium">Total Purchase</p>
              <p className="text-3xl font-bold text-blue-600 mt-2">
                ${(metrics.totalPurchase ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600 text-sm font-medium">Total Sales</p>
              <p className="text-3xl font-bold text-green-600 mt-2">
                ${(metrics.totalSales ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600 text-sm font-medium">Total Pending</p>
              <p className="text-3xl font-bold text-orange-600 mt-2">
                ${(metrics.totalPending ?? 0).toFixed(2)}
              </p>
            </div>
          </div>
        )}

        {/* Search and Filter */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <input
            type="text"
            placeholder="Search by customer or date..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-600">Loading...</div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-gray-600">
              No data found. <a href="/upload" className="text-blue-600 hover:underline">Upload an Excel file</a>
            </div>
          ) : (
            <>
              <table className="w-full">
                <thead className="bg-gray-100 border-b">
                  <tr>
                    {['date', 'customer', 'purchase', 'sales', 'pending'].map((field) => (
                      <th
                        key={field}
                        onClick={() => handleSort(field)}
                        className="px-6 py-3 text-left text-sm font-semibold text-gray-900 cursor-pointer hover:bg-gray-200"
                      >
                        <div className="flex items-center gap-2">
                          {field.charAt(0).toUpperCase() + field.slice(1)}
                          {sortBy === field && (
                            <span>{sortOrder === 'asc' ? '▲' : '▼'}</span>
                          )}
                        </div>
                      </th>
                    ))}
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Uploaded</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm text-gray-900">{row.date}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.customer}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">${row.purchase?.toFixed(2) || '-'}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">${row.sales?.toFixed(2) || '-'}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">${row.pending?.toFixed(2) || '-'}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {new Date(row.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              <div className="px-6 py-4 border-t flex justify-between items-center">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 bg-gray-200 text-gray-900 rounded hover:bg-gray-300 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages}
                  className="px-4 py-2 bg-gray-200 text-gray-900 rounded hover:bg-gray-300 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
