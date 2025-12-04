const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

// Get User Orders
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT o.*, 
             (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
      FROM orders o
      WHERE o.user_id = $1
    `;
    const params = [req.user.id];

    if (status) {
      params.push(status);
      query += ` AND o.status = $${params.length}`;
    }

    query += ` ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    // Get total count
    const countResult = await db.query(
      'SELECT COUNT(*) FROM orders WHERE user_id = $1' + (status ? ' AND status = $2' : ''),
      status ? [req.user.id, status] : [req.user.id]
    );

    res.json({
      orders: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(countResult.rows[0].count)
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Failed to get orders' });
  }
});

// Get Single Order
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const orderResult = await db.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];

    // Get order items
    const itemsResult = await db.query(
      `SELECT oi.*, 
              (SELECT image_url FROM product_images WHERE product_id = oi.product_id AND is_primary = TRUE LIMIT 1) as image
       FROM order_items oi
       WHERE oi.order_id = $1`,
      [req.params.id]
    );

    // Get shipment info
    const shipmentResult = await db.query(
      'SELECT * FROM shipments WHERE order_id = $1',
      [req.params.id]
    );

    res.json({
      order: {
        ...order,
        items: itemsResult.rows,
        shipment: shipmentResult.rows[0] || null
      }
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Failed to get order' });
  }
});

// Create Order (from Cart)
router.post('/', authenticateToken, async (req, res) => {
  const client = await db.pool.connect();
  
  try {
    await client.query('BEGIN');

    const { shippingAddressId, billingAddressId, paymentMethod, notes } = req.body;

    // Get cart items
    const cartResult = await client.query(
      `SELECT ci.*, p.name, p.sku, p.base_price, p.sale_price, p.stock_quantity
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.user_id = $1 AND p.is_active = TRUE`,
      [req.user.id]
    );

    if (cartResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cart is empty' });
    }

    // Get shipping address
    const shippingResult = await client.query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [shippingAddressId, req.user.id]
    );

    if (shippingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid shipping address' });
    }

    const shippingAddress = shippingResult.rows[0];

    // Get billing address
    const billingResult = await client.query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [billingAddressId || shippingAddressId, req.user.id]
    );

    const billingAddress = billingResult.rows[0];

    // Calculate totals
    let subtotal = 0;
    const items = cartResult.rows.map(item => {
      const price = item.sale_price || item.base_price;
      const total = price * item.quantity;
      subtotal += total;
      return { ...item, price, total };
    });

    // Check stock availability
    for (const item of items) {
      if (item.stock_quantity < item.quantity) {
        await client.query('ROLLBACK');
        return res.status(400).json({ 
          error: `Insufficient stock for ${item.name}` 
        });
      }
    }

    const tax = subtotal * 0.1; // 10% tax
    const shippingCost = subtotal > 50 ? 0 : 9.99; // Free shipping over $50
    const total = subtotal + tax + shippingCost;

    // Generate order number
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Create order
    const orderResult = await client.query(
      `INSERT INTO orders (
        order_number, user_id, status, subtotal, tax, shipping_cost, total,
        shipping_name, shipping_street, shipping_apartment, shipping_city, 
        shipping_state, shipping_postal_code, shipping_country, shipping_phone,
        billing_name, billing_street, billing_apartment, billing_city,
        billing_state, billing_postal_code, billing_country,
        payment_method, payment_status, notes
      ) VALUES (
        $1, $2, 'pending', $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12, $13, $14,
        $15, $16, $17, $18, $19, $20, $21,
        $22, 'pending', $23
      ) RETURNING *`,
      [
        orderNumber, req.user.id, subtotal, tax, shippingCost, total,
        shippingAddress.full_name, shippingAddress.street_address, shippingAddress.apartment,
        shippingAddress.city, shippingAddress.state, shippingAddress.postal_code,
        shippingAddress.country, shippingAddress.phone,
        billingAddress.full_name, billingAddress.street_address, billingAddress.apartment,
        billingAddress.city, billingAddress.state, billingAddress.postal_code, billingAddress.country,
        paymentMethod, notes
      ]
    );

    const order = orderResult.rows[0];

    // Create order items and update inventory
    for (const item of items) {
      await client.query(
        `INSERT INTO order_items (
          order_id, product_id, product_name, product_sku, quantity, 
          unit_price, total_price, customizations
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          order.id, item.product_id, item.name, item.sku, item.quantity,
          item.price, item.total, item.customizations
        ]
      );

      // Update product stock
      await client.query(
        'UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2',
        [item.quantity, item.product_id]
      );

      // Log inventory change
      await client.query(
        `INSERT INTO inventory_logs (product_id, quantity_change, quantity_after, reason, reference_id, created_by)
         VALUES ($1, $2, (SELECT stock_quantity FROM products WHERE id = $1), 'sale', $3, $4)`,
        [item.product_id, -item.quantity, order.id, req.user.id]
      );
    }

    // Clear cart
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Order created successfully',
      order: {
        ...order,
        items: items
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Failed to create order' });
  } finally {
    client.release();
  }
});

// Cancel Order
router.post('/:id/cancel', authenticateToken, async (req, res) => {
  const client = await db.pool.connect();
  
  try {
    await client.query('BEGIN');

    const orderResult = await client.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];

    if (!['pending', 'processing'].includes(order.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Order cannot be cancelled' });
    }

    // Restore inventory
    const itemsResult = await client.query(
      'SELECT * FROM order_items WHERE order_id = $1',
      [order.id]
    );

    for (const item of itemsResult.rows) {
      await client.query(
        'UPDATE products SET stock_quantity = stock_quantity + $1 WHERE id = $2',
        [item.quantity, item.product_id]
      );

      await client.query(
        `INSERT INTO inventory_logs (product_id, quantity_change, quantity_after, reason, reference_id, created_by)
         VALUES ($1, $2, (SELECT stock_quantity FROM products WHERE id = $1), 'cancelled', $3, $4)`,
        [item.product_id, item.quantity, order.id, req.user.id]
      );
    }

    // Update order status
    await client.query(
      'UPDATE orders SET status = $1 WHERE id = $2',
      ['cancelled', order.id]
    );

    await client.query('COMMIT');

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Failed to cancel order' });
  } finally {
    client.release();
  }
});

module.exports = router;