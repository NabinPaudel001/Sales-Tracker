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
  user: {
    id: number;
    email: string;
    name: string;
  };
}

interface OverallMetrics {
  totalRecords: number;
  totalPurchase: number;
  totalSales: number;
  totalPending: number;
}

interface UserMetric {
  userId: number;
  _count: number;
  _sum: {
    purchase: number;
    sales: number;
    pending: number;
  };
  user: {
    email: string;
    name: string;
  };
}

export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [allData, setAllData] = useState<ExcelData[]>([]);
  const [metrics, setMetrics] = useState<OverallMetrics | null>(null);
  const [userMetrics, setUserMetrics] = useState<UserMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<ExcelData>>({});

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
    } else if (status === 'authenticated' && session?.user?.role !== 'admin') {
      router.push('/dashboard');
    } else if (status === 'authenticated') {
      fetchData();
    }
  }, [status, session, router, page, sortBy, sortOrder, searchTerm]);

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
      const res = await fetch(`/api/admin/dashboard?${params}`);
      const result = await res.json();
      setAllData(result.data);
      setMetrics(result.overallMetrics);
      setUserMetrics(result.userMetrics);
      setTotalPages(result.pagination.totalPages);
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

  const handleEdit = (row: ExcelData) => {
    setEditingId(row.id);
    setEditData({ ...row });
  };

  const handleSaveEdit = async () => {
    try {
      const res = await fetch('/api/admin/data', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editData),
      });

      if (res.ok) {
        setEditingId(null);
        fetchData();
      }
    } catch (error) {
      console.error('Error saving:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this row?')) return;

    try {
      const res = await fetch(`/api/admin/data?id=${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error deleting:', error);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-600">Loading...</p>
      </div>
    );
  }

  if (status === 'unauthenticated' || session?.user?.role !== 'admin') {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <div className="flex gap-4">
            <a href="/admin" className="text-blue-600 hover:text-blue-700">
              Approvals
            </a>
            <a href="/dashboard" className="text-blue-600 hover:text-blue-700">
              My Dashboard
            </a>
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
        {/* Overall Metrics */}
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
                ${metrics.totalPurchase.toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600 text-sm font-medium">Total Sales</p>
              <p className="text-3xl font-bold text-green-600 mt-2">
                ${metrics.totalSales.toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600 text-sm font-medium">Total Pending</p>
              <p className="text-3xl font-bold text-orange-600 mt-2">
                ${metrics.totalPending.toFixed(2)}
              </p>
            </div>
          </div>
        )}

        {/* User Metrics */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">User-wise Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 text-left">Email</th>
                  <th className="px-4 py-2 text-left">Name</th>
                  <th className="px-4 py-2 text-right">Records</th>
                  <th className="px-4 py-2 text-right">Purchase</th>
                  <th className="px-4 py-2 text-right">Sales</th>
                  <th className="px-4 py-2 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {userMetrics.map((metric) => (
                  <tr key={metric.userId} className="hover:bg-gray-50">
                    <td className="px-4 py-2">{metric.user.email}</td>
                    <td className="px-4 py-2">{metric.user.name}</td>
                    <td className="px-4 py-2 text-right">{metric._count}</td>
                    <td className="px-4 py-2 text-right">
                      ${metric._sum.purchase?.toFixed(2) || '0.00'}
                    </td>
                    <td className="px-4 py-2 text-right">
                      ${metric._sum.sales?.toFixed(2) || '0.00'}
                    </td>
                    <td className="px-4 py-2 text-right">
                      ${metric._sum.pending?.toFixed(2) || '0.00'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Search */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <input
            type="text"
            placeholder="Search by customer, date, or email..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-600">Loading...</div>
          ) : allData.length === 0 ? (
            <div className="p-8 text-center text-gray-600">No data found.</div>
          ) : (
            <>
              <table className="w-full">
                <thead className="bg-gray-100 border-b">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">User</th>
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
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {allData.map((row) => (
                    <tr key={row.id} className={`hover:bg-gray-50 ${editingId === row.id ? 'bg-blue-50' : ''}`}>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div>
                          <p className="font-medium">{row.user.email}</p>
                          <p className="text-gray-600">{row.user.name}</p>
                        </div>
                      </td>
                      {editingId === row.id ? (
                        <>
                          <td className="px-6 py-4">
                            <input
                              type="text"
                              value={editData.date || ''}
                              onChange={(e) => setEditData({ ...editData, date: e.target.value })}
                              className="w-full px-2 py-1 border rounded"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <input
                              type="text"
                              value={editData.customer || ''}
                              onChange={(e) => setEditData({ ...editData, customer: e.target.value })}
                              className="w-full px-2 py-1 border rounded"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <input
                              type="number"
                              value={editData.purchase || ''}
                              onChange={(e) => setEditData({ ...editData, purchase: parseFloat(e.target.value) })}
                              className="w-full px-2 py-1 border rounded"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <input
                              type="number"
                              value={editData.sales || ''}
                              onChange={(e) => setEditData({ ...editData, sales: parseFloat(e.target.value) })}
                              className="w-full px-2 py-1 border rounded"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <input
                              type="number"
                              value={editData.pending || ''}
                              onChange={(e) => setEditData({ ...editData, pending: parseFloat(e.target.value) })}
                              className="w-full px-2 py-1 border rounded"
                            />
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-6 py-4 text-sm text-gray-900">{row.date}</td>
                          <td className="px-6 py-4 text-sm text-gray-900">{row.customer}</td>
                          <td className="px-6 py-4 text-sm text-gray-600">${row.purchase?.toFixed(2) || '-'}</td>
                          <td className="px-6 py-4 text-sm text-gray-600">${row.sales?.toFixed(2) || '-'}</td>
                          <td className="px-6 py-4 text-sm text-gray-600">${row.pending?.toFixed(2) || '-'}</td>
                        </>
                      )}
                      <td className="px-6 py-4 text-sm flex gap-2">
                        {editingId === row.id ? (
                          <>
                            <button
                              onClick={handleSaveEdit}
                              className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleEdit(row)}
                              className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(row.id)}
                              className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700"
                            >
                              Delete
                            </button>
                          </>
                        )}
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
