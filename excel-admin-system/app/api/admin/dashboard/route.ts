import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email! },
    });

    if (!user || user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Admin access required' },
        { status: 403 }
      );
    }

    // Get pagination and sorting params
    const page = parseInt(request.nextUrl.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(request.nextUrl.searchParams.get('pageSize') || '10', 10);
    const sortBy = request.nextUrl.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = request.nextUrl.searchParams.get('sortOrder') || 'desc';
    const searchTerm = request.nextUrl.searchParams.get('search') || '';

    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // Build where clause for searching
    const where: any = {};
    if (searchTerm) {
      where.OR = [
        { customer: { contains: searchTerm, mode: 'insensitive' } },
        { date: { contains: searchTerm, mode: 'insensitive' } },
        { user: { email: { contains: searchTerm, mode: 'insensitive' } } },
      ];
    }

    // Validate sortBy to prevent injection
    const validSortFields = ['date', 'customer', 'purchase', 'sales', 'pending', 'createdAt'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const order = sortOrder === 'asc' ? 'asc' : 'desc';

    const [allData, total, overallMetrics] = await Promise.all([
      prisma.excelData.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
        orderBy: { [sortField]: order },
        skip,
        take,
      }),
      prisma.excelData.count({ where }),
      prisma.excelData.aggregate({
        _sum: {
          purchase: true,
          sales: true,
          pending: true,
        },
        _count: true,
      }),
    ]);

    const totalPages = Math.ceil(total / pageSize);

    // Get user-wise breakdown
    const userMetrics = await prisma.excelData.groupBy({
      by: ['userId'],
      _sum: {
        purchase: true,
        sales: true,
        pending: true,
      },
      _count: true,
    });

    // Enrich user metrics with user info
    const enrichedUserMetrics = await Promise.all(
      userMetrics.map(async (metric) => {
        const userData = await prisma.user.findUnique({
          where: { id: metric.userId },
          select: { email: true, name: true },
        });
        return {
          ...metric,
          user: userData,
        };
      })
    );

    return NextResponse.json(
      {
        data: allData,
        pagination: {
          page,
          pageSize,
          total,
          totalPages,
        },
        overallMetrics: {
          totalRecords: overallMetrics._count,
          totalPurchase: overallMetrics._sum.purchase || 0,
          totalSales: overallMetrics._sum.sales || 0,
          totalPending: overallMetrics._sum.pending || 0,
        },
        userMetrics: enrichedUserMetrics,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Admin dashboard error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch admin dashboard data' },
      { status: 500 }
    );
  }
}
