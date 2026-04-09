let prismaClient: any = null;

function getPrismaClient() {
  if (prismaClient) return prismaClient;

  try {
    const { PrismaClient } = require('@prisma/client');

    const globalForPrisma = global as unknown as { prisma: any };

    if (!globalForPrisma.prisma) {
      globalForPrisma.prisma = new PrismaClient({
        datasourceUrl: process.env.DATABASE_URL,
        log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
      });
    }

    prismaClient = globalForPrisma.prisma;
    return prismaClient;
  } catch (error) {
    console.error('Failed to initialize Prisma client:', error);
    return null;
  }
}

const prisma = new Proxy({}, {
  get: (target, prop) => {
    const client = getPrismaClient();
    if (!client) {
      console.error('[PRISMA] Database client is NOT available. This may be due to a failed generation or missing environment variables.');
      
      // Return a function that throws to prevent "Cannot read property 'findUnique' of undefined"
      return new Proxy({}, {
        get: () => {
          return () => {
            throw new Error('Prisma client was not initialized. Check server logs.');
          };
        }
      });
    }
    return (client as any)[prop];
  },
});

export default prisma;
