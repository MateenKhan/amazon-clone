const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function setupDatabase() {
  // First connect to default postgres database to create our database
  const defaultPool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: 'postgres',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD
  });

  try {
    console.log('🔄 Checking if database exists...');
    
    const dbName = process.env.DB_NAME || 'amazon_clone';
    
    // Check if database exists
    const checkDb = await defaultPool.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbName]
    );

    if (checkDb.rows.length === 0) {
      console.log(`📦 Creating database: ${dbName}`);
      await defaultPool.query(`CREATE DATABASE ${dbName}`);
      console.log('✅ Database created successfully');
    } else {
      console.log('✅ Database already exists');
    }

    await defaultPool.end();

    // Now connect to our database and run schema
    const appPool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: dbName,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD
    });

    console.log('🔄 Running database schema...');
    
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    await appPool.query(schema);
    
    console.log('✅ Database schema created successfully');

    await appPool.end();

    console.log('');
    console.log('🎉 Database setup complete!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Run: npm run seed-db (to add sample data)');
    console.log('2. Run: npm run dev (to start the server)');
    console.log('');

  } catch (error) {
    console.error('❌ Database setup error:', error);
    process.exit(1);
  }
}

setupDatabase();