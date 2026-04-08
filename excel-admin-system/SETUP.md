# Excel Admin System - Setup Guide

## Overview

The Excel Admin System is a complete Next.js application with authentication, Excel file management, and admin capabilities. This guide walks through the setup process.

## Prerequisites

- Node.js 18+ and npm/yarn
- PostgreSQL database (Supabase or local)
- Gmail account (for OTP emails)
- Google OAuth credentials

## Step 1: Environment Variables

Create a `.env.local` file in the project root:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/excel_admin"

# NextAuth Configuration
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"  # Generate with: openssl rand -base64 32

# Google OAuth (from Google Cloud Console)
GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Gmail Configuration (for OTP emails)
GMAIL_USER="your-email@gmail.com"
GMAIL_PASS="your-app-specific-password"  # Generate in Gmail Account Settings

# Environment
NODE_ENV="development"
```

### Getting Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project
3. Enable Google+ API
4. Create OAuth 2.0 credentials (Web application)
5. Add `http://localhost:3000/api/auth/callback/google` to authorized redirect URIs
6. Copy Client ID and Client Secret to `.env.local`

### Getting Gmail App Password

1. Enable 2-Step Verification on your Google Account
2. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Select Mail and Windows Computer
4. Copy the generated password to `.env.local`

## Step 2: Database Setup

### Option A: Supabase (Recommended)

1. Create a project on [Supabase](https://supabase.com/)
2. Copy the connection string to `DATABASE_URL`
3. Run migrations:

```bash
npm run prisma:migrate
```

### Option B: Local PostgreSQL

```bash
# Create database
createdb excel_admin

# Update DATABASE_URL in .env.local
DATABASE_URL="postgresql://postgres:password@localhost:5432/excel_admin"

# Run migrations
npm run prisma:migrate
```

## Step 3: Prisma Setup

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Create tables in database
npx prisma migrate dev --name init

# Optional: Seed admin user
npx prisma db seed
```

## Step 4: Run Development Server

```bash
npm run dev
```

Visit `http://localhost:3000`

## Step 5: Create First Admin

1. Sign in with Gmail at `http://localhost:3000`
2. Verify OTP from your email
3. Manually update user in database:

```bash
npx prisma studio
```

Then update the user:
- Set `role` to "admin"
- Set `status` to "approved"

## Application Flow

### New User (Gmail Sign-in)

1. User signs in with Gmail
2. System creates user with:
   - `status` = "pending"
   - `role` = "user"
3. OTP sent to Gmail email
4. User verifies OTP
5. User waits for admin approval
6. Shown "Pending Approval" page

### Admin Approval

1. Admin logs in (already approved)
2. Goes to `/admin`
3. Sees list of pending users
4. Approves or rejects users
5. Can also change user roles

### After Approval

User can now:
- Access `/dashboard` - view their data and metrics
- Access `/upload` - upload Excel files
- View sortable, paginated table

Admin can additionally:
- Access `/admin/dashboard` - view all users' data
- Edit/delete rows
- See user-wise metrics breakdown

## Project Structure

```
excel-admin-system/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── [...nextauth]/route.ts
│   │   │   │   ├── verify-otp/route.ts
│   │   │   │   └── resend-otp/route.ts
│   │   │   ├── admin/
│   │   │   │   ├── users/route.ts (user mgmt)
│   │   │   │   ├── data/route.ts (edit/delete)
│   │   │   │   └── dashboard/route.ts (metrics)
│   │   │   ├── upload/route.ts
│   │   │   └── dashboard/
│   │   │       ├── metrics/route.ts
│   │   │       └── data/route.ts
│   │   ├── auth/
│   │   │   ├── signin/page.tsx
│   │   │   ├── otp/page.tsx
│   │   │   └── pending/page.tsx
│   │   ├── admin/
│   │   │   ├── page.tsx (approval panel)
│   │   │   └── dashboard/page.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── upload/page.tsx
│   │   ├── layout.tsx
│   │   ├── page.tsx (home)
│   │   └── globals.css
│   ├── lib/
│   │   ├── auth.ts (NextAuth config)
│   │   └── prisma.ts
│   └── middleware.ts
├── prisma/
│   └── schema.prisma
├── package.json
├── tsconfig.json
└── .env.local
```

## Available Routes

### Public Routes
- `/` - Home page
- `/auth/signin` - Sign in with Gmail
- `/auth/otp` - OTP verification
- `/auth/pending` - Pending approval page

### Protected Routes (Approved Users Only)
- `/dashboard` - User dashboard with metrics
- `/upload` - Excel file upload
- `/admin/dashboard` - Admin dashboard (admin only)

### Admin-Only Routes
- `/admin` - User approval panel

## API Endpoints

### Authentication
- `POST /api/auth/[...nextauth]` - NextAuth handlers
- `POST /api/auth/verify-otp` - Verify OTP
- `POST /api/auth/resend-otp` - Resend OTP

### Admin
- `GET /api/admin/users` - Get users (filter by status)
- `PATCH /api/admin/users` - Approve/reject/change role
- `GET /api/admin/dashboard` - Get all data with metrics
- `PATCH /api/admin/data` - Edit data row
- `DELETE /api/admin/data` - Delete data row

### User
- `POST /api/upload` - Upload Excel file
- `GET /api/dashboard/metrics` - User metrics
- `GET /api/dashboard/data` - User's Excel data (paginated)

## Excel File Format

Required columns (case-sensitive):
- `Date` - ISO date string (YYYY-MM-DD)
- `Customer` - Customer name
- `Purchase` - Purchase amount (number)
- `Sales` - Sales amount (number)
- `Pending` - Pending amount (number)

### Example
| Date | Customer | Purchase | Sales | Pending |
|------|----------|----------|-------|---------|
| 2024-01-15 | John Doe | 1000 | 800 | 200 |
| 2024-01-16 | Jane Smith | 1500 | 1200 | 300 |

## Features Implemented

### Authentication & Security
- ✅ Gmail OAuth with NextAuth
- ✅ OTP email verification (6-digit, 10 min expiry)
- ✅ User approval workflow
- ✅ Role-based access control
- ✅ Input validation and sanitization
- ✅ Protection against XSS and injection

### Excel Management
- ✅ File upload with validation (.xlsx only, 5MB max)
- ✅ ExcelJS parsing with column validation
- ✅ Data sanitization (HTML removal, length limits)
- ✅ Duplicate prevention (Date + Customer)
- ✅ Prisma transactions for bulk inserts

### User Dashboard
- ✅ Metrics display (Total Purchase, Sales, Pending)
- ✅ Sortable table (click headers to sort)
- ✅ Pagination (10 rows per page)
- ✅ Search functionality
- ✅ Read-only view of user's data

### Admin Dashboard
- ✅ All users' data aggregated
- ✅ User-wise metrics breakdown
- ✅ Edit/delete individual rows
- ✅ Overall metrics
- ✅ Search and filtering
- ✅ User management panel

### Admin Panel
- ✅ Pending users list
- ✅ Approve/reject buttons
- ✅ Change user roles
- ✅ Filter by status
- ✅ User info display

## Troubleshooting

### OTP Not Sending
- Check Gmail credentials in `.env.local`
- Verify "Less secure app access" is enabled (or use App Password)
- Check email service logs

### Database Connection Error
- Verify `DATABASE_URL` is correct
- Check if PostgreSQL is running
- Ensure firewall allows connection

### Google OAuth Issues
- Verify OAuth credentials are correct
- Check redirect URI matches `NEXTAUTH_URL/api/auth/callback/google`
- Clear browser cookies and try again

### Upload Fails
- Ensure file is `.xlsx` format
- Check file size < 5MB
- Verify all required columns present
- Check console for validation errors

## Performance Tips

- Use PostgreSQL indexes on frequently filtered columns
- Implement caching for metrics
- Consider Redis for OTP storage in production
- Add pagination limits for large datasets
- Use database transactions for data consistency

## Security Checklist

- [ ] Set `NEXTAUTH_SECRET` to strong random value
- [ ] Use `.env.local` (never commit secrets)
- [ ] Enable HTTPS in production
- [ ] Set `NEXTAUTH_URL` to production domain
- [ ] Use Gmail App Password (not full password)
- [ ] Review Prisma security best practices
- [ ] Implement rate limiting for APIs
- [ ] Add CORS headers if needed
- [ ] Regular security audits

## Deployment

### Vercel (Recommended for Next.js)

```bash
# Push to GitHub
git push origin main

# Import to Vercel
# Set environment variables in Vercel dashboard
# Run migrations after deployment
npx prisma migrate deploy
```

### Other Platforms

1. Build the application: `npm run build`
2. Set all environment variables
3. Run `npx prisma migrate deploy`
4. Start server: `npm run start`

## Support & Documentation

- [Next.js Docs](https://nextjs.org/docs)
- [NextAuth.js Docs](https://next-auth.js.org/)
- [Prisma Docs](https://www.prisma.io/docs/)
- [ExcelJS Docs](https://www.npmjs.com/package/exceljs)

## License

MIT
