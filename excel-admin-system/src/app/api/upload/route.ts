import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import * as ExcelJS from 'exceljs';

const ALLOWED_EXTENSIONS = ['.xlsx'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const REQUIRED_COLUMNS = ['Date', 'Customer', 'Purchase', 'Sales', 'Pending'];

function validateFileType(fileName: string): boolean {
  const ext = fileName.toLowerCase().substring(fileName.lastIndexOf('.'));
  return ALLOWED_EXTENSIONS.includes(ext);
}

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
    if (value instanceof Date) {
      return value.toISOString().split('T')[0];
    }
    return null;
  }

  if (type === 'string') {
    // Prevent script injection
    if (typeof value !== 'string') {
      value = String(value);
    }
    // Remove HTML tags and special characters that could cause injection
    return value
      .replace(/<[^>]*>/g, '')
      .substring(0, 255); // Limit string length
  }

  return value;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Check if user is approved
    const user = await prisma.user.findUnique({
      where: { email: session.user.email! },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    if (user.status !== 'approved') {
      return NextResponse.json(
        { error: 'User not approved to upload files' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Validate file type
    if (!validateFileType(file.name)) {
      return NextResponse.json(
        { error: 'Only .xlsx files are allowed' },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 5MB limit' },
        { status: 400 }
      );
    }

    // Read file as buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Parse Excel file
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      return NextResponse.json(
        { error: 'No worksheet found in Excel file' },
        { status: 400 }
      );
    }

    // Get headers
    const headers = worksheet.getRow(1).values as string[];
    const headerMap = new Map<string, number>();

    headers.forEach((header, index) => {
      if (header) {
        headerMap.set(header.trim(), index);
      }
    });

    // Validate required columns
    const missingColumns = REQUIRED_COLUMNS.filter(
      (col) => !headerMap.has(col)
    );

    if (missingColumns.length > 0) {
      return NextResponse.json(
        { error: `Missing required columns: ${missingColumns.join(', ')}` },
        { status: 400 }
      );
    }

    // Save upload metadata
    const upload = await prisma.upload.create({
      data: {
        userId: user.id,
        fileName: file.name,
      },
    });

    // Parse and validate rows
    const rowsToInsert: any[] = [];
    const processedKeys = new Set<string>();

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header

      const date = sanitizeValue(
        row.getCell(headerMap.get('Date')!).value,
        'date'
      );
      const customer = sanitizeValue(
        row.getCell(headerMap.get('Customer')!).value,
        'string'
      );
      const purchase = sanitizeValue(
        row.getCell(headerMap.get('Purchase')!).value,
        'number'
      );
      const sales = sanitizeValue(
        row.getCell(headerMap.get('Sales')!).value,
        'number'
      );
      const pending = sanitizeValue(
        row.getCell(headerMap.get('Pending')!).value,
        'number'
      );

      // Skip rows with missing critical data
      if (!date || !customer) {
        return;
      }

      // Check for duplicates based on Date + Customer
      const uniqueKey = `${date}-${customer}`;
      if (processedKeys.has(uniqueKey)) {
        return; // Skip duplicate in same upload
      }
      processedKeys.add(uniqueKey);

      rowsToInsert.push({
        userId: user.id,
        date,
        customer,
        purchase,
        sales,
        pending,
      });
    });

    // Insert rows using transaction
    if (rowsToInsert.length > 0) {
      await prisma.$transaction(
        rowsToInsert.map((data) =>
          prisma.excelData.create({ data })
        )
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Uploaded ${file.name}`,
        uploadId: upload.id,
        rowsInserted: rowsToInsert.length,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload file' },
      { status: 500 }
    );
  }
}
