const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');


// Create Payment Intent
router.post('/create-payment-intent', authenticateToken, async (req, res) => {
  try {
    const { orderId } = req.body;

    // Get order
    const orderResult = await db.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [orderId, req.user.id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];

    if (order.payment_status === 'completed') {
      return res.status(400).json({ error: 'Order already paid' });
    }

    const razorpayClient = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });

    const rzpOrder = await razorpayClient.orders.create({
      amount: Math.round(Number(order.total) * 100),
      currency: 'INR',
      receipt: order.order_number,
      notes: {
        orderId: order.id,
        userId: req.user.id
      }
    });

    await db.query(
      'UPDATE orders SET stripe_payment_intent_id = $1 WHERE id = $2',
      [rzpOrder.id, order.id]
    );

    res.json({
      orderId: rzpOrder.id,
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error('Create payment intent error:', error);
    res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// Webhook for Stripe Events
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];

  try {
    if (process.env.RAZORPAY_WEBHOOK_SECRET) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(req.body)
        .digest('hex');

      if (expected !== signature) {
        return res.status(400).send('Invalid signature');
      }
    }

    const event = JSON.parse(req.body.toString());

    if (event.event === 'payment.captured') {
      const payment = event.payload.payment.entity;
      await db.query(
        `UPDATE orders 
         SET payment_status = 'completed', status = 'processing' 
         WHERE stripe_payment_intent_id = $1`,
        [payment.order_id]
      );
    } else if (event.event === 'payment.failed') {
      const payment = event.payload.payment.entity;
      await db.query(
        'UPDATE orders SET payment_status = $1 WHERE stripe_payment_intent_id = $2',
        ['failed', payment.order_id]
      );
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).send(`Webhook Error: ${error.message}`);
  }
});

// Confirm Payment (manual confirmation for testing)
router.post('/confirm-payment', authenticateToken, async (req, res) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    const orderResult = await db.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [orderId, req.user.id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const digest = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (digest !== razorpaySignature) {
      await db.query(
        'UPDATE orders SET payment_status = $1 WHERE id = $2',
        ['failed', orderId]
      );
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    await db.query(
      `UPDATE orders 
       SET payment_status = 'completed', status = 'processing' 
       WHERE id = $1`,
      [orderId]
    );

    await db.query(
      `INSERT INTO shipments (order_id, status)
       VALUES ($1, 'preparing')`,
      [orderId]
    );

    const orderItems = await db.query(
      'SELECT product_name, product_sku, quantity, unit_price FROM order_items WHERE order_id = $1',
      [orderId]
    );

    if (process.env.ITHINK_ACCESS_TOKEN && process.env.ITHINK_SECRET_KEY) {
      const payload = {
        data: {
          shipments: [
            {
              waybill: '',
              order: orderResult.rows[0].order_number,
              sub_order: '',
              order_date: new Date(orderResult.rows[0].created_at).toLocaleDateString('en-GB'),
              total_amount: String(orderResult.rows[0].total),
              name: orderResult.rows[0].shipping_name,
              company_name: '',
              add: orderResult.rows[0].shipping_street || '',
              add2: orderResult.rows[0].shipping_apartment || '',
              add3: '',
              pin: orderResult.rows[0].shipping_postal_code || '',
              city: orderResult.rows[0].shipping_city || '',
              state: orderResult.rows[0].shipping_state || '',
              country: orderResult.rows[0].shipping_country || 'India',
              phone: orderResult.rows[0].shipping_phone || '',
              alt_phone: '',
              email: '',
              is_billing_same_as_shipping: 'yes',
              products: orderItems.rows.map(i => ({
                product_name: i.product_name,
                product_sku: i.product_sku || '',
                product_quantity: String(i.quantity),
                product_price: String(i.unit_price),
                product_tax_rate: '0',
                product_hsn_code: '',
                product_discount: '0'
              })),
              shipment_length: '0',
              shipment_width: '0',
              shipment_height: '0',
              weight: '0',
              shipping_charges: '0',
              giftwrap_charges: '0',
              transaction_charges: '0',
              total_discount: '0',
              first_attemp_discount: '0',
              cod_amount: '0',
              payment_mode: 'Pre-paid'
            }
          ],
          pickup_address_id: process.env.ITHINK_PICKUP_ADDRESS_ID || '',
          access_token: process.env.ITHINK_ACCESS_TOKEN,
          secret_key: process.env.ITHINK_SECRET_KEY,
          logistics: '',
          s_type: 'ground',
          order_type: ''
        }
      };

      try {
        const resp = await fetch((process.env.ITHINK_API_BASE || 'https://pre-alpha.ithinklogistics.com') + '/api_v3/order/add.json', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        const awb = data?.data ? Object.values(data.data)[0]?.awb_no || data.data?.awb_no : undefined;
        if (awb) {
          await db.query(
            `UPDATE shipments SET tracking_number = $1, carrier = $2 WHERE order_id = $3`,
            [String(awb), 'iThink Logistics', orderId]
          );
        }
      } catch (e) {
        await db.query(
          `UPDATE shipments SET notes = $1 WHERE order_id = $2`,
          ['iThink create error', orderId]
        );
      }
    }

    res.json({ message: 'Payment confirmed successfully' });
  } catch (error) {
    console.error('Confirm payment error:', error);
    res.status(500).json({ error: 'Failed to confirm payment' });
  }
});

// Get Payment Config (publishable key for frontend)
router.get('/config', (req, res) => {
  res.json({
    keyId: process.env.RAZORPAY_KEY_ID
  });
});

module.exports = router;
