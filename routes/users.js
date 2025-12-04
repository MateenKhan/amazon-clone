const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const db = require('../config/database');

// Get Current User Profile
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, email, first_name, last_name, phone, role, created_at 
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// Update User Profile
router.put('/me', authenticateToken, async (req, res) => {
  try {
    const { firstName, lastName, phone } = req.body;

    const result = await db.query(
      `UPDATE users 
       SET first_name = $1, last_name = $2, phone = $3 
       WHERE id = $4 
       RETURNING id, email, first_name, last_name, phone`,
      [firstName, lastName, phone, req.user.id]
    );

    res.json({ message: 'Profile updated', user: result.rows[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Get User Addresses
router.get('/addresses', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC',
      [req.user.id]
    );

    res.json({ addresses: result.rows });
  } catch (error) {
    console.error('Get addresses error:', error);
    res.status(500).json({ error: 'Failed to get addresses' });
  }
});

// Add Address
router.post('/addresses', authenticateToken, async (req, res) => {
  try {
    const {
      addressType, isDefault, fullName, streetAddress, apartment,
      city, state, postalCode, country, phone
    } = req.body;

    // If this is default, unset other defaults
    if (isDefault) {
      await db.query(
        'UPDATE addresses SET is_default = FALSE WHERE user_id = $1',
        [req.user.id]
      );
    }

    const result = await db.query(
      `INSERT INTO addresses 
       (user_id, address_type, is_default, full_name, street_address, apartment, 
        city, state, postal_code, country, phone)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [req.user.id, addressType, isDefault, fullName, streetAddress, apartment,
       city, state, postalCode, country, phone]
    );

    res.status(201).json({ message: 'Address added', address: result.rows[0] });
  } catch (error) {
    console.error('Add address error:', error);
    res.status(500).json({ error: 'Failed to add address' });
  }
});

// Delete Address
router.delete('/addresses/:id', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM addresses WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    res.json({ message: 'Address deleted' });
  } catch (error) {
    console.error('Delete address error:', error);
    res.status(500).json({ error: 'Failed to delete address' });
  }
});

module.exports = router;