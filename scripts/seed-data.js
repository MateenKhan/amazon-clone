const db = require('../config/database');
const bcrypt = require('bcryptjs');

async function seedData() {
  try {
    console.log('🌱 Seeding database...');

    // Create admin user
    console.log('Creating admin user...');
    const adminPassword = await bcrypt.hash('admin123', 10);
    const adminResult = await db.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      ['admin@amazon-clone.com', adminPassword, 'Admin', 'User', 'admin']
    );

    // Create test customer
    console.log('Creating test customer...');
    const customerPassword = await bcrypt.hash('customer123', 10);
    const customerResult = await db.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role, phone)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      ['customer@example.com', customerPassword, 'John', 'Doe', 'customer', '+1234567890']
    );

    const customerId = customerResult.rows.length > 0 ? customerResult.rows[0].id : null;

    // Create categories
    console.log('Creating categories...');
    const electronicsResult = await db.query(
      `INSERT INTO categories (name, slug, description, image_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      ['Electronics', 'electronics', 'Electronic devices and gadgets', 'https://images.unsplash.com/photo-1498049794561-7780e7231661']
    );

    const clothingResult = await db.query(
      `INSERT INTO categories (name, slug, description, image_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      ['Clothing', 'clothing', 'Fashion and apparel', 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04']
    );

    const booksResult = await db.query(
      `INSERT INTO categories (name, slug, description, image_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      ['Books', 'books', 'Books and reading materials', 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d']
    );

    const homeResult = await db.query(
      `INSERT INTO categories (name, slug, description, image_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      ['Home & Kitchen', 'home-kitchen', 'Home and kitchen essentials', 'https://images.unsplash.com/photo-1556912173-46c336c7fd55']
    );

    const electronicsId = electronicsResult.rows[0].id;
    const clothingId = clothingResult.rows[0].id;
    const booksId = booksResult.rows[0].id;
    const homeId = homeResult.rows[0].id;

    // Create products
    console.log('Creating products...');

    // Product 1: Laptop
    const laptop = await db.query(
      `INSERT INTO products (name, slug, description, short_description, category_id, base_price, sale_price, sku, stock_quantity, brand, is_featured, is_customizable)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        'Premium Ultrabook Laptop',
        'premium-ultrabook-laptop',
        'High-performance laptop with 16GB RAM, 512GB SSD, and stunning display. Perfect for professionals and creators.',
        'Powerful ultrabook for work and creativity',
        electronicsId,
        1299.99,
        1099.99,
        'LAPTOP-001',
        50,
        'TechPro',
        true,
        true
      ]
    );

    await db.query(
      `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING`,
      [laptop.rows[0].id, 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853', 'Premium Ultrabook Laptop', true, 0]
    );

    // Add customization for laptop
    const ramOption = await db.query(
      `INSERT INTO customization_options (product_id, option_name, option_type, is_required)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [laptop.rows[0].id, 'RAM', 'select', true]
    );

    await db.query(
      `INSERT INTO customization_values (option_id, value, price_modifier)
       VALUES ($1, $2, $3), ($1, $4, $5), ($1, $6, $7)`,
      [ramOption.rows[0].id, '8GB', -100, '16GB', 0, '32GB', 200]
    );

    const storageOption = await db.query(
      `INSERT INTO customization_options (product_id, option_name, option_type, is_required)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [laptop.rows[0].id, 'Storage', 'select', true]
    );

    await db.query(
      `INSERT INTO customization_values (option_id, value, price_modifier)
       VALUES ($1, $2, $3), ($1, $4, $5), ($1, $6, $7)`,
      [storageOption.rows[0].id, '256GB SSD', -100, '512GB SSD', 0, '1TB SSD', 150]
    );

    // Product 2: Smartphone
    const phone = await db.query(
      `INSERT INTO products (name, slug, description, short_description, category_id, base_price, sku, stock_quantity, brand, is_featured, is_customizable)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        'Flagship Smartphone 5G',
        'flagship-smartphone-5g',
        'Latest 5G smartphone with amazing camera, long battery life, and premium design.',
        'Premium 5G smartphone',
        electronicsId,
        899.99,
        'PHONE-001',
        100,
        'SmartTech',
        true,
        true
      ]
    );

    await db.query(
      `INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
       VALUES ($1, $2, $3, $4)`,
      [phone.rows[0].id, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9', 'Flagship Smartphone', true]
    );

    const colorOption = await db.query(
      `INSERT INTO customization_options (product_id, option_name, option_type, is_required)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [phone.rows[0].id, 'Color', 'select', true]
    );

    await db.query(
      `INSERT INTO customization_values (option_id, value, price_modifier, stock_quantity)
       VALUES ($1, $2, $3, $4), ($1, $5, $6, $7), ($1, $8, $9, $10)`,
      [colorOption.rows[0].id, 'Black', 0, 40, 'Silver', 0, 30, 'Gold', 50, 30]
    );

    // Product 3: T-Shirt
    const tshirt = await db.query(
      `INSERT INTO products (name, slug, description, short_description, category_id, base_price, sku, stock_quantity, brand, is_customizable)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        'Premium Cotton T-Shirt',
        'premium-cotton-tshirt',
        '100% premium cotton t-shirt with comfortable fit and durable construction.',
        'Comfortable premium cotton tee',
        clothingId,
        29.99,
        'TSHIRT-001',
        200,
        'FashionCo',
        true
      ]
    );

    await db.query(
      `INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
       VALUES ($1, $2, $3, $4)`,
      [tshirt.rows[0].id, 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab', 'Premium Cotton T-Shirt', true]
    );

    const sizeOption = await db.query(
      `INSERT INTO customization_options (product_id, option_name, option_type, is_required)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [tshirt.rows[0].id, 'Size', 'select', true]
    );

    await db.query(
      `INSERT INTO customization_values (option_id, value, stock_quantity)
       VALUES ($1, $2, $3), ($1, $4, $5), ($1, $6, $7), ($1, $8, $9)`,
      [sizeOption.rows[0].id, 'S', 50, 'M', 60, 'L', 50, 'XL', 40]
    );

    const tshirtColorOption = await db.query(
      `INSERT INTO customization_options (product_id, option_name, option_type, is_required)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [tshirt.rows[0].id, 'Color', 'select', true]
    );

    await db.query(
      `INSERT INTO customization_values (option_id, value, stock_quantity)
       VALUES ($1, $2, $3), ($1, $4, $5), ($1, $6, $7), ($1, $8, $9)`,
      [tshirtColorOption.rows[0].id, 'White', 60, 'Black', 70, 'Navy', 40, 'Gray', 30]
    );

    // Product 4: Book
    const book = await db.query(
      `INSERT INTO products (name, slug, description, short_description, category_id, base_price, sku, stock_quantity, brand)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        'The Art of Programming',
        'art-of-programming',
        'Comprehensive guide to modern programming practices and design patterns.',
        'Master programming with this comprehensive guide',
        booksId,
        49.99,
        'BOOK-001',
        150,
        'Tech Publishers'
      ]
    );

    await db.query(
      `INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
       VALUES ($1, $2, $3, $4)`,
      [book.rows[0].id, 'https://images.unsplash.com/photo-1532012197267-da84d127e765', 'The Art of Programming Book', true]
    );

    // Product 5: Coffee Maker
    const coffeeMaker = await db.query(
      `INSERT INTO products (name, slug, description, short_description, category_id, base_price, sale_price, sku, stock_quantity, brand, is_featured)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        'Premium Coffee Maker',
        'premium-coffee-maker',
        'Programmable coffee maker with thermal carafe and auto-shutoff feature.',
        'Start your day with perfect coffee',
        homeId,
        129.99,
        99.99,
        'COFFEE-001',
        80,
        'HomeEssentials',
        true
      ]
    );

    await db.query(
      `INSERT INTO product_images (product_id, image_url, alt_text, is_primary)
       VALUES ($1, $2, $3, $4)`,
      [coffeeMaker.rows[0].id, 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6', 'Premium Coffee Maker', true]
    );

    // Add sample reviews
    if (customerId) {
      console.log('Creating sample reviews...');
      
      await db.query(
        `INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (product_id, user_id) DO NOTHING`,
        [
          laptop.rows[0].id,
          customerId,
          5,
          'Excellent laptop!',
          'This laptop exceeded my expectations. Fast, reliable, and great battery life.',
          true
        ]
      );

      await db.query(
        `INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (product_id, user_id) DO NOTHING`,
        [
          phone.rows[0].id,
          customerId,
          4,
          'Great phone',
          'Amazing camera and performance. Battery could be better.',
          true
        ]
      );

      // Add sample address
      console.log('Creating sample address...');
      await db.query(
        `INSERT INTO addresses (user_id, address_type, is_default, full_name, street_address, city, state, postal_code, country, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          customerId,
          'both',
          true,
          'John Doe',
          '123 Main Street',
          'New York',
          'NY',
          '10001',
          'United States',
          '+1234567890'
        ]
      );
    }

    console.log('');
    console.log('✅ Database seeded successfully!');
    console.log('');
    console.log('📋 Test Credentials:');
    console.log('Admin:');
    console.log('  Email: admin@amazon-clone.com');
    console.log('  Password: admin123');
    console.log('');
    console.log('Customer:');
    console.log('  Email: customer@example.com');
    console.log('  Password: customer123');
    console.log('');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  }
}

seedData();