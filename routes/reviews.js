const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// Get Product Reviews
router.get('/product/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 10, sort = 'created_at' } = req.query;

    const offset = (page - 1) * limit;

    const result = await db.query(
      `SELECT r.*, 
              u.first_name, u.last_name,
              (SELECT json_agg(image_url) FROM review_images WHERE review_id = r.id) as images
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.product_id = $1
       ORDER BY r.${sort === 'helpful' ? 'helpful_count' : 'created_at'} DESC
       LIMIT $2 OFFSET $3`,
      [productId, limit, offset]
    );

    // Get total count and rating distribution
    const statsResult = await db.query(
      `SELECT 
        COUNT(*) as total_reviews,
        AVG(rating) as avg_rating,
        COUNT(CASE WHEN rating = 5 THEN 1 END) as five_star,
        COUNT(CASE WHEN rating = 4 THEN 1 END) as four_star,
        COUNT(CASE WHEN rating = 3 THEN 1 END) as three_star,
        COUNT(CASE WHEN rating = 2 THEN 1 END) as two_star,
        COUNT(CASE WHEN rating = 1 THEN 1 END) as one_star
       FROM reviews
       WHERE product_id = $1`,
      [productId]
    );

    res.json({
      reviews: result.rows,
      stats: statsResult.rows[0],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(statsResult.rows[0].total_reviews)
      }
    });
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ error: 'Failed to get reviews' });
  }
});

// Create Review
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { productId, rating, title, comment } = req.body;

    // Check if product exists
    const productResult = await db.query(
      'SELECT id FROM products WHERE id = $1',
      [productId]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if user already reviewed
    const existingReview = await db.query(
      'SELECT id FROM reviews WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    if (existingReview.rows.length > 0) {
      return res.status(400).json({ error: 'You already reviewed this product' });
    }

    // Check if verified purchase
    const purchaseResult = await db.query(
      `SELECT COUNT(*) 
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.id
       WHERE o.user_id = $1 AND oi.product_id = $2 AND o.payment_status = 'completed'`,
      [req.user.id, productId]
    );

    const isVerifiedPurchase = parseInt(purchaseResult.rows[0].count) > 0;

    const result = await db.query(
      `INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [productId, req.user.id, rating, title, comment, isVerifiedPurchase]
    );

    res.status(201).json({ message: 'Review created', review: result.rows[0] });
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({ error: 'Failed to create review' });
  }
});

// Update Review
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { rating, title, comment } = req.body;

    const result = await db.query(
      `UPDATE reviews 
       SET rating = $1, title = $2, comment = $3
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [rating, title, comment, req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json({ message: 'Review updated', review: result.rows[0] });
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

// Delete Review
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      'DELETE FROM reviews WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json({ message: 'Review deleted' });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

// Mark Review as Helpful
router.post('/:id/helpful', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = $1',
      [req.params.id]
    );

    res.json({ message: 'Marked as helpful' });
  } catch (error) {
    console.error('Mark helpful error:', error);
    res.status(500).json({ error: 'Failed to mark as helpful' });
  }
});

module.exports = router;