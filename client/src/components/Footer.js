import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-content">
          <div className="footer-section">
            <h3>Get to Know Us</h3>
            <ul>
              <li><Link to="/about">About Us</Link></li>
              <li><Link to="/careers">Careers</Link></li>
              <li><Link to="/press">Press Releases</Link></li>
            </ul>
          </div>

          <div className="footer-section">
            <h3>Make Money with Us</h3>
            <ul>
              <li><Link to="/sell">Sell on AmazonClone</Link></li>
              <li><Link to="/affiliate">Become an Affiliate</Link></li>
              <li><Link to="/advertise">Advertise Your Products</Link></li>
            </ul>
          </div>

          <div className="footer-section">
            <h3>Let Us Help You</h3>
            <ul>
              <li><Link to="/account">Your Account</Link></li>
              <li><Link to="/orders">Your Orders</Link></li>
              <li><Link to="/returns">Returns & Replacements</Link></li>
              <li><Link to="/help">Help</Link></li>
            </ul>
          </div>

          <div className="footer-section">
            <h3>Payment Methods</h3>
            <p>We accept all major credit cards, debit cards, and PayPal</p>
            <div className="payment-icons">
              💳 💰 🏦
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p>&copy; 2024 Amazon Clone. All rights reserved.</p>
          <p>Built with React, Node.js, PostgreSQL & Stripe</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;