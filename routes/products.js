const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Get All Products with Filters
router.get('/', async (req, res) => {
  try {
    const { 
      category, search, minPrice, maxPrice, sort = 'created_at', 
      order = 'DESC', page = 1, limit = 20, featured 
    } = req.query;

    let query = `
      SELECT p.*, c.name as category_name,
             (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as primary_image,
             (SELECT AVG(rating) FROM reviews WHERE product_id = p.id) as avg_rating,
             (SELECT COUNT(*) FROM reviews WHERE product_id = p.id) as review_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = TRUE
    `;
    
    const params = [];
    let paramCount = 0;

    if (category) {
      paramCount++;
      query += ` AND p.category_id = $${paramCount}`;
      params.push(category);
    }

    if (search) {
      paramCount++;
      query += ` AND (p.name ILIKE $${paramCount} OR p.description ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    if (minPrice) {
      paramCount++;
      query += ` AND p.base_price >= $${paramCount}`;
      params.push(minPrice);
    }

    if (maxPrice) {
      paramCount++;
      query += ` AND p.base_price <= $${paramCount}`;
      params.push(maxPrice);
    }

    if (featured === 'true') {
      query += ` AND p.is_featured = TRUE`;
    }

    // Sorting
    const validSorts = ['created_at', 'base_price', 'name'];
    const validOrders = ['ASC', 'DESC'];
    const sortBy = validSorts.includes(sort) ? sort : 'created_at';
    const orderBy = validOrders.includes(order.toUpperCase()) ? order.toUpperCase() : 'DESC';
    
    query += ` ORDER BY p.${sortBy} ${orderBy}`;

    // Pagination
    const offset = (page - 1) * limit;
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    params.push(limit);
    
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(offset);

    const result = await db.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM products p WHERE p.is_active = TRUE';
    const countParams = [];
    let countParamCount = 0;

    if (category) {
      countParamCount++;
      countQuery += ` AND p.category_id = $${countParamCount}`;
      countParams.push(category);
    }

    if (search) {
      countParamCount++;
      countQuery += ` AND (p.name ILIKE $${countParamCount} OR p.description ILIKE $${countParamCount})`;
      countParams.push(`%${search}%`);
    }

    const countResult = await db.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      products: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Failed to get products' });
  }
});

// Get Single Product with Full Details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Get product
    const productResult = await db.query(
      `SELECT p.*, c.name as category_name,
              (SELECT AVG(rating) FROM reviews WHERE product_id = p.id) as avg_rating,
              (SELECT COUNT(*) FROM reviews WHERE product_id = p.id) as review_count
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.id = $1 AND p.is_active = TRUE`,
      [id]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = productResult.rows[0];

    // Get images
    const imagesResult = await db.query(
      'SELECT * FROM product_images WHERE product_id = $1 ORDER BY sort_order',
      [id]
    );

    // Get customization options
    const optionsResult = await db.query(
      `SELECT co.*, 
              json_agg(json_build_object(
                'id', cv.id,
                'value', cv.value,
                'priceModifier', cv.price_modifier,
                'stockQuantity', cv.stock_quantity,
                'isAvailable', cv.is_available
              )) as values
       FROM customization_options co
       LEFT JOIN customization_values cv ON cv.option_id = co.id
       WHERE co.product_id = $1
       GROUP BY co.id
       ORDER BY co.created_at`,
      [id]
    );

    res.json({
      product: {
        ...product,
        images: imagesResult.rows,
        customization_options: optionsResult.rows
      }
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Failed to get product' });
  }
});

// Create Product (Admin Only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const {
      name, slug, description, shortDescription, categoryId,
      basePrice, salePrice, sku, stockQuantity, weight, dimensions,
      isCustomizable, brand, images, customizationOptions
    } = req.body;

    // Create product
    const productResult = await db.query(
      `INSERT INTO products 
       (name, slug, description, short_description, category_id, base_price, 
        sale_price, sku, stock_quantity, weight, dimensions, is_customizable, brand, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [name, slug, description, shortDescription, categoryId, basePrice,
       salePrice, sku, stockQuantity, weight, JSON.stringify(dimensions),
       isCustomizable, brand, req.user.id]
    );

    const product = productResult.rows[0];

    // Add images
    if (images && images.length > 0) {
      for (let i = 0; i < images.length; i++) {
        await db.query(
          `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [product.id, images[i].url, images[i].altText, i === 0, i]
        );
      }
    }

    // Add customization options
    if (customizationOptions && customizationOptions.length > 0) {
      for (const option of customizationOptions) {
        const optionResult = await db.query(
          `INSERT INTO customization_options 
           (product_id, option_name, option_type, is_required, price_modifier)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [product.id, option.name, option.type, option.isRequired, option.priceModifier]
        );

        const optionId = optionResult.rows[0].id;

        // Add option values
        if (option.values && option.values.length > 0) {
          for (const value of option.values) {
            await db.query(
              `INSERT INTO customization_values 
               (option_id, value, price_modifier, stock_quantity, is_available)
               VALUES ($1, $2, $3, $4, $5)`,
              [optionId, value.value, value.priceModifier, value.stockQuantity, value.isAvailable]
            );
          }
        }
      }
    }

    res.status(201).json({ message: 'Product created', product });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update Product (Admin Only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name, description, shortDescription, categoryId, basePrice, salePrice,
      stockQuantity, weight, isActive, isFeatured
    } = req.body;

    const result = await db.query(
      `UPDATE products 
       SET name = $1, description = $2, short_description = $3, category_id = $4,
           base_price = $5, sale_price = $6, stock_quantity = $7, weight = $8,
           is_active = $9, is_featured = $10
       WHERE id = $11
       RETURNING *`,
      [name, description, shortDescription, categoryId, basePrice, salePrice,
       stockQuantity, weight, isActive, isFeatured, id]
    );

    res.json({ message: 'Product updated', product: result.rows[0] });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete Product (Admin Only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = $1', [req.params.id]);
    res.json({ message: 'Product deleted' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

module.exports = router;