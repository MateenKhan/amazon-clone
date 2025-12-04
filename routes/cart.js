const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// Get User Cart
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ci.*, 
              p.name, p.base_price, p.sale_price, p.stock_quantity, p.is_active,
              (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as image
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.user_id = $1
       ORDER BY ci.created_at DESC`,
      [req.user.id]
    );

    // Calculate totals
    let subtotal = 0;
    const items = result.rows.map(item => {
      const price = item.sale_price || item.base_price;
      const itemTotal = price * item.quantity;
      subtotal += itemTotal;
      
      return {
        ...item,
        price,
        itemTotal
      };
    });

    res.json({
      items,
      summary: {
        subtotal,
        itemCount: items.reduce((sum, item) => sum + item.quantity, 0)
      }
    });
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Failed to get cart' });
  }
});

// Add to Cart
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { productId, quantity = 1, customizations } = req.body;

    // Check if product exists and is active
    const productResult = await db.query(
      'SELECT id, stock_quantity, is_active FROM products WHERE id = $1',
      [productId]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = productResult.rows[0];

    if (!product.is_active) {
      return res.status(400).json({ error: 'Product is not available' });
    }

    if (product.stock_quantity < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    // Check if item already in cart
    const existingItem = await db.query(
      'SELECT id, quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    if (existingItem.rows.length > 0) {
      // Update quantity
      const newQuantity = existingItem.rows[0].quantity + quantity;
      
      if (product.stock_quantity < newQuantity) {
        return res.status(400).json({ error: 'Insufficient stock' });
      }

      await db.query(
        'UPDATE cart_items SET quantity = $1, customizations = $2 WHERE id = $3',
        [newQuantity, JSON.stringify(customizations), existingItem.rows[0].id]
      );
    } else {
      // Add new item
      await db.query(
        `INSERT INTO cart_items (user_id, product_id, quantity, customizations)
         VALUES ($1, $2, $3, $4)`,
        [req.user.id, productId, quantity, JSON.stringify(customizations)]
      );
    }

    res.json({ message: 'Item added to cart' });
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Failed to add to cart' });
  }
});

// Update Cart Item
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { quantity, customizations } = req.body;

    // Get cart item
    const cartItem = await db.query(
      `SELECT ci.*, p.stock_quantity 
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.id = $1 AND ci.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (cartItem.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    if (cartItem.rows[0].stock_quantity < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    await db.query(
      'UPDATE cart_items SET quantity = $1, customizations = $2 WHERE id = $3',
      [quantity, JSON.stringify(customizations), req.params.id]
    );

    res.json({ message: 'Cart updated' });
  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({ error: 'Failed to update cart' });
  }
});

// Remove from Cart
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM cart_items WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    res.json({ message: 'Item removed from cart' });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ error: 'Failed to remove item' });
  }
});

// Clear Cart
router.delete('/', authenticateToken, async (req, res) => {
  try {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    res.json({ message: 'Cart cleared' });
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ error: 'Failed to clear cart' });
  }
});

module.exports = router;