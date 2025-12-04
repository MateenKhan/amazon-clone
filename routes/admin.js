const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Dashboard Statistics
router.get('/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // Total Revenue
    const revenueResult = await db.query(
      `SELECT SUM(total) as total_revenue, COUNT(*) as total_orders
       FROM orders WHERE payment_status = 'completed'`
    );

    // Recent Orders
    const ordersResult = await db.query(
      `SELECT COUNT(*) as count, status
       FROM orders
       WHERE created_at > NOW() - INTERVAL '30 days'
       GROUP BY status`
    );

    // Total Products
    const productsResult = await db.query(
      'SELECT COUNT(*) as total, SUM(stock_quantity) as total_stock FROM products WHERE is_active = TRUE'
    );

    // Total Users
    const usersResult = await db.query(
      `SELECT COUNT(*) as total_users, 
              COUNT(CASE WHEN created_at > NOW() - INTERVAL '30 days' THEN 1 END) as new_users
       FROM users WHERE role = 'customer'`
    );

    // Low Stock Products
    const lowStockResult = await db.query(
      `SELECT id, name, sku, stock_quantity
       FROM products
       WHERE stock_quantity < 10 AND is_active = TRUE
       ORDER BY stock_quantity
       LIMIT 10`
    );

    // Top Selling Products
    const topProductsResult = await db.query(
      `SELECT p.id, p.name, SUM(oi.quantity) as total_sold, SUM(oi.total_price) as revenue
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       JOIN orders o ON oi.order_id = o.id
       WHERE o.payment_status = 'completed' AND o.created_at > NOW() - INTERVAL '30 days'
       GROUP BY p.id, p.name
       ORDER BY total_sold DESC
       LIMIT 10`
    );

    // Revenue by Day (last 7 days)
    const dailyRevenueResult = await db.query(
      `SELECT DATE(created_at) as date, SUM(total) as revenue, COUNT(*) as orders
       FROM orders
       WHERE payment_status = 'completed' AND created_at > NOW() - INTERVAL '7 days'
       GROUP BY DATE(created_at)
       ORDER BY date DESC`
    );

    res.json({
      revenue: revenueResult.rows[0],
      ordersByStatus: ordersResult.rows,
      products: productsResult.rows[0],
      users: usersResult.rows[0],
      lowStock: lowStockResult.rows,
      topProducts: topProductsResult.rows,
      dailyRevenue: dailyRevenueResult.rows
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to get dashboard data' });
  }
});

// Get All Orders (Admin)
router.get('/orders', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT o.*, u.email, u.first_name, u.last_name,
             (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      params.push(status);
      query += ` AND o.status = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (o.order_number ILIKE $${params.length} OR u.email ILIKE $${params.length})`;
    }

    query += ` ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE 1=1';
    const countParams = [];

    if (status) {
      countParams.push(status);
      countQuery += ` AND o.status = $${countParams.length}`;
    }

    if (search) {
      countParams.push(`%${search}%`);
      countQuery += ` AND (o.order_number ILIKE $${countParams.length} OR u.email ILIKE $${countParams.length})`;
    }

    const countResult = await db.query(countQuery, countParams);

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

// Update Order Status (Admin)
router.put('/orders/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    const result = await db.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ message: 'Order status updated', order: result.rows[0] });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Get All Users (Admin)
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { role, page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT id, email, first_name, last_name, phone, role, is_verified, created_at
      FROM users
      WHERE 1=1
    `;
    const params = [];

    if (role) {
      params.push(role);
      query += ` AND role = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (email ILIKE $${params.length} OR first_name ILIKE $${params.length} OR last_name ILIKE $${params.length})`;
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    res.json({ users: result.rows });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// Update User Role (Admin)
router.put('/users/:id/role', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;

    if (!['customer', 'seller', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const result = await db.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role',
      [role, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User role updated', user: result.rows[0] });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ error: 'Failed to update user role' });
  }
});

// Inventory Management
router.get('/inventory', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { lowStock, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT p.*, c.name as category_name,
             (SELECT SUM(quantity) FROM order_items WHERE product_id = p.id) as total_sold
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (lowStock === 'true') {
      query += ' AND p.stock_quantity < 10';
    }

    query += ` ORDER BY p.stock_quantity LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    res.json({ products: result.rows });
  } catch (error) {
    console.error('Get inventory error:', error);
    res.status(500).json({ error: 'Failed to get inventory' });
  }
});

// Update Product Stock (Admin)
router.put('/inventory/:id/stock', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { quantity, reason = 'adjustment', notes } = req.body;

    // Get current stock
    const productResult = await db.query(
      'SELECT stock_quantity FROM products WHERE id = $1',
      [req.params.id]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const currentStock = productResult.rows[0].stock_quantity;
    const newStock = currentStock + quantity;

    // Update stock
    await db.query(
      'UPDATE products SET stock_quantity = $1 WHERE id = $2',
      [newStock, req.params.id]
    );

    // Log change
    await db.query(
      `INSERT INTO inventory_logs (product_id, quantity_change, quantity_after, reason, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [req.params.id, quantity, newStock, reason, notes, req.user.id]
    );

    res.json({ message: 'Stock updated', newStock });
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({ error: 'Failed to update stock' });
  }
});

module.exports = router;