import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

function sanitizeValue(value: any, type: 'number' | 'string' | 'date'): any {
  if (value === null || value === undefined) {
    return null;
  }

  if (type === 'number') {
    const num = parseFloat(value);
    if (isNaN(num)) return null;
    return num;
  }

  if (type === 'date') {
    if (typeof value === 'string') {
      const date = new Date(value);
      if (isNaN(date.getTime())) return null;
      return value;
    }
    return null;
  }

  if (type === 'string') {
    if (typeof value !== 'string') {
      value = String(value);
    }
    return value
      .replace(/<[^>]*>/g, '')
      .substring(0, 255);
  }

  return value;
}

// PATCH - Update Excel data row
export async function PATCH(request: NextRequest) {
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

    const { id, date, customer, purchase, sales, pending } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'Data ID is required' },
        { status: 400 }
      );
    }

    // Sanitize input
    const updateData: any = {};
    if (date !== undefined) updateData.date = sanitizeValue(date, 'date');
    if (customer !== undefined) updateData.customer = sanitizeValue(customer, 'string');
    if (purchase !== undefined) updateData.purchase = sanitizeValue(purchase, 'number');
    if (sales !== undefined) updateData.sales = sanitizeValue(sales, 'number');
    if (pending !== undefined) updateData.pending = sanitizeValue(pending, 'number');

    const updatedData = await prisma.excelData.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(
      { success: true, data: updatedData },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error updating data:', error);
    return NextResponse.json(
      { error: 'Failed to update data' },
      { status: 500 }
    );
  }
}

// DELETE - Delete Excel data row
export async function DELETE(request: NextRequest) {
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

    const id = request.nextUrl.searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Data ID is required' },
        { status: 400 }
      );
    }

    await prisma.excelData.delete({
      where: { id: parseInt(id, 10) },
    });

    return NextResponse.json(
      { success: true, message: 'Data deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting data:', error);
    return NextResponse.json(
      { error: 'Failed to delete data' },
      { status: 500 }
    );
  }
}
