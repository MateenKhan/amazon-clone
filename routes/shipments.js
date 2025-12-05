const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Get Shipment Tracking
router.get('/track/:orderId', authenticateToken, async (req, res) => {
  try {
    const { orderId } = req.params;

    // Verify order belongs to user
    const orderResult = await db.query(
      'SELECT id FROM orders WHERE id = $1 AND user_id = $2',
      [orderId, req.user.id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const shipmentResult = await db.query(
      'SELECT * FROM shipments WHERE order_id = $1',
      [orderId]
    );

    if (shipmentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    const shipment = shipmentResult.rows[0];

    let events = [];
    if (
      shipment.tracking_number &&
      shipment.carrier && shipment.carrier.toLowerCase().includes('ithink') &&
      process.env.ITHINK_ACCESS_TOKEN && process.env.ITHINK_SECRET_KEY
    ) {
      try {
        const trackPayload = {
          data: {
            awb_number_list: shipment.tracking_number,
            access_token: process.env.ITHINK_ACCESS_TOKEN,
            secret_key: process.env.ITHINK_SECRET_KEY
          }
        };
        const resp = await fetch((process.env.ITHINK_API_BASE || 'https://pre-alpha.ithinklogistics.com') + '/api/order/track.json', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(trackPayload)
        });
        const data = await resp.json();
        const shipmentData = data?.data?.ShipmentData?.[0]?.Shipment;
        if (shipmentData?.Status) {
          const statusText = shipmentData.Status.Status;
          const location = shipmentData.Status.StatusLocation;
          const time = shipmentData.Status.StatusDateTime;
          await db.query(
            `INSERT INTO tracking_events (shipment_id, status, location, description)
             VALUES ($1, $2, $3, $4)`,
            [shipment.id, statusText || 'Update', location || '', time || '']
          );
        }
        const eventsResult = await db.query(
          'SELECT * FROM tracking_events WHERE shipment_id = $1 ORDER BY event_time DESC',
          [shipment.id]
        );
        events = eventsResult.rows;
      } catch (e) {
        const eventsResult = await db.query(
          'SELECT * FROM tracking_events WHERE shipment_id = $1 ORDER BY event_time DESC',
          [shipment.id]
        );
        events = eventsResult.rows;
      }
    } else {
      const eventsResult = await db.query(
        'SELECT * FROM tracking_events WHERE shipment_id = $1 ORDER BY event_time DESC',
        [shipment.id]
      );
      events = eventsResult.rows;
    }

    res.json({ shipment: { ...shipment, events } });
  } catch (error) {
    console.error('Get tracking error:', error);
    res.status(500).json({ error: 'Failed to get tracking info' });
  }
});

// Update Shipment (Admin Only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { trackingNumber, carrier, status, estimatedDelivery, notes } = req.body;

    const result = await db.query(
      `UPDATE shipments 
       SET tracking_number = $1, carrier = $2, status = $3, 
           estimated_delivery = $4, notes = $5,
           shipped_at = CASE WHEN status = 'shipped' AND shipped_at IS NULL THEN CURRENT_TIMESTAMP ELSE shipped_at END,
           delivered_at = CASE WHEN status = 'delivered' AND delivered_at IS NULL THEN CURRENT_TIMESTAMP ELSE delivered_at END
       WHERE id = $6
       RETURNING *`,
      [trackingNumber, carrier, status, estimatedDelivery, notes, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Shipment not found' });
    }

    // Update order status if delivered
    if (status === 'delivered') {
      await db.query(
        'UPDATE orders SET status = $1 WHERE id = $2',
        ['delivered', result.rows[0].order_id]
      );
    } else if (status === 'shipped') {
      await db.query(
        'UPDATE orders SET status = $1 WHERE id = $2',
        ['shipped', result.rows[0].order_id]
      );
    }

    res.json({ message: 'Shipment updated', shipment: result.rows[0] });
  } catch (error) {
    console.error('Update shipment error:', error);
    res.status(500).json({ error: 'Failed to update shipment' });
  }
});

// Add Tracking Event (Admin Only)
router.post('/:id/events', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, location, description } = req.body;

    const result = await db.query(
      `INSERT INTO tracking_events (shipment_id, status, location, description)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.params.id, status, location, description]
    );

    res.status(201).json({ message: 'Event added', event: result.rows[0] });
  } catch (error) {
    console.error('Add tracking event error:', error);
    res.status(500).json({ error: 'Failed to add event' });
  }
});

// Get All Shipments (Admin Only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT s.*, o.order_number, o.shipping_name
      FROM shipments s
      JOIN orders o ON s.order_id = o.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      params.push(status);
      query += ` AND s.status = $${params.length}`;
    }

    query += ` ORDER BY s.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    res.json({ shipments: result.rows });
  } catch (error) {
    console.error('Get shipments error:', error);
    res.status(500).json({ error: 'Failed to get shipments' });
  }
});

module.exports = router;
