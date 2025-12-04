const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Get All Categories
router.get('/', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT c.*, 
             (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = TRUE) as product_count,
             parent.name as parent_name
      FROM categories c
      LEFT JOIN categories parent ON c.parent_id = parent.id
      WHERE c.is_active = TRUE
      ORDER BY c.name
    `);

    res.json({ categories: result.rows });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Failed to get categories' });
  }
});

// Get Category Tree (hierarchical)
router.get('/tree', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT c.*, 
             (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = TRUE) as product_count
      FROM categories c
      WHERE c.is_active = TRUE
      ORDER BY c.parent_id NULLS FIRST, c.name
    `);

    // Build tree structure
    const categories = result.rows;
    const categoryMap = {};
    const tree = [];

    categories.forEach(cat => {
      categoryMap[cat.id] = { ...cat, children: [] };
    });

    categories.forEach(cat => {
      if (cat.parent_id) {
        if (categoryMap[cat.parent_id]) {
          categoryMap[cat.parent_id].children.push(categoryMap[cat.id]);
        }
      } else {
        tree.push(categoryMap[cat.id]);
      }
    });

    res.json({ categories: tree });
  } catch (error) {
    console.error('Get category tree error:', error);
    res.status(500).json({ error: 'Failed to get category tree' });
  }
});

// Get Single Category
router.get('/:id', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT c.*, 
              (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = TRUE) as product_count
       FROM categories c
       WHERE c.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json({ category: result.rows[0] });
  } catch (error) {
    console.error('Get category error:', error);
    res.status(500).json({ error: 'Failed to get category' });
  }
});

// Create Category (Admin Only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, slug, description, parentId, imageUrl } = req.body;

    const result = await db.query(
      `INSERT INTO categories (name, slug, description, parent_id, image_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, slug, description, parentId || null, imageUrl || null]
    );

    res.status(201).json({ message: 'Category created', category: result.rows[0] });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update Category (Admin Only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, description, parentId, imageUrl, isActive } = req.body;

    const result = await db.query(
      `UPDATE categories 
       SET name = $1, description = $2, parent_id = $3, image_url = $4, is_active = $5
       WHERE id = $6
       RETURNING *`,
      [name, description, parentId, imageUrl, isActive, req.params.id]
    );

    res.json({ message: 'Category updated', category: result.rows[0] });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete Category (Admin Only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // Check if category has products
    const productCheck = await db.query(
      'SELECT COUNT(*) FROM products WHERE category_id = $1',
      [req.params.id]
    );

    if (parseInt(productCheck.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete category with products' });
    }

    await db.query('DELETE FROM categories WHERE id = $1', [req.params.id]);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

module.exports = router;