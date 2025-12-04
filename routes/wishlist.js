const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// Get User Wishlist
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT w.id as wishlist_id, w.created_at as added_at,
              p.id, p.name, p.slug, p.base_price, p.sale_price, p.stock_quantity,
              (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as image,
              (SELECT AVG(rating) FROM reviews WHERE product_id = p.id) as avg_rating
       FROM wishlists w
       JOIN products p ON w.product_id = p.id
       WHERE w.user_id = $1 AND p.is_active = TRUE
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );

    res.json({ wishlist: result.rows });
  } catch (error) {
    console.error('Get wishlist error:', error);
    res.status(500).json({ error: 'Failed to get wishlist' });
  }
});

// Add to Wishlist
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { productId } = req.body;

    // Check if product exists
    const productResult = await db.query(
      'SELECT id FROM products WHERE id = $1 AND is_active = TRUE',
      [productId]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if already in wishlist
    const existing = await db.query(
      'SELECT id FROM wishlists WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Product already in wishlist' });
    }

    await db.query(
      'INSERT INTO wishlists (user_id, product_id) VALUES ($1, $2)',
      [req.user.id, productId]
    );

    res.status(201).json({ message: 'Added to wishlist' });
  } catch (error) {
    console.error('Add to wishlist error:', error);
    res.status(500).json({ error: 'Failed to add to wishlist' });
  }
});

// Remove from Wishlist
router.delete('/:productId', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2',
      [req.user.id, req.params.productId]
    );

    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    console.error('Remove from wishlist error:', error);
    res.status(500).json({ error: 'Failed to remove from wishlist' });
  }
});

// Check if Product in Wishlist
router.get('/check/:productId', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id FROM wishlists WHERE user_id = $1 AND product_id = $2',
      [req.user.id, req.params.productId]
    );

    res.json({ inWishlist: result.rows.length > 0 });
  } catch (error) {
    console.error('Check wishlist error:', error);
    res.status(500).json({ error: 'Failed to check wishlist' });
  }
});

module.exports = router;