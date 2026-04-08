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

    if (!user || user.status !== 'approved') {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Get user's Excel data metrics
    const metrics = await prisma.excelData.aggregate({
      where: { userId: user.id },
      _sum: {
        purchase: true,
        sales: true,
        pending: true,
      },
      _count: true,
    });

    return NextResponse.json(
      {
        totalRecords: metrics._count,
        totalPurchase: metrics._sum.purchase || 0,
        totalSales: metrics._sum.sales || 0,
        totalPending: metrics._sum.pending || 0,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Metrics error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch metrics' },
      { status: 500 }
    );
  }
}
