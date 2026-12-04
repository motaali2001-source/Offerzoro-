import { neon } = from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';

const sql = neon(process.env.POSTGRES_PRISMA_URL || process.env.DATABASE_URL);

async function createTestPublisher() {
  try {
    // Hash password
    const hashedPassword = await bcrypt.hash('Test@1234', 10);
    
    // Create user
    const userRes = await sql`
      INSERT INTO "user" (id, email, name, role, "emailVerified", "createdAt", "updatedAt")
      VALUES (gen_random_uuid(), 'publisher@test.com', 'Test Publisher', 'user', true, NOW(), NOW())
      RETURNING id, email, role
    `;
    
    console.log('✓ User created:', userRes[0].email);
    
    // Create account with password
    const accountRes = await sql`
      INSERT INTO account (id, "userId", "providerId", "accountId", password, "createdAt", "updatedAt")
      VALUES (gen_random_uuid(), $1, 'credential', $2, $3, NOW(), NOW())
      RETURNING "userId"
    `(userRes[0].id, userRes[0].email, hashedPassword);
    
    console.log('✓ Account created with password');
    
    // Create affiliate profile
    const affiliateRes = await sql`
      INSERT INTO affiliate (
        "userId", name, email, status, "payoutMethod", "totalClicks", "totalConversions",
        balance, "pendingBalance", "approvedBalance", "totalEarnings", 
        "createdAt", "updatedAt"
      ) VALUES (
        $1, 'Test Publisher', 'publisher@test.com', 'active', 'bank_transfer', 5, 2,
        100, 50, 25, 75, NOW(), NOW()
      )
      RETURNING id, "userId", name
    `(userRes[0].id);
    
    console.log('✓ Affiliate profile created');
    console.log('\nTest user ready:');
    console.log('  Email: publisher@test.com');
    console.log('  Password: Test@1234');
  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  }
}

createTestPublisher();
