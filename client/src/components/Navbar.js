import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiShoppingCart, FiHeart, FiUser, FiSearch, FiMenu, FiLogOut } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import './Navbar.css';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showMenu, setShowMenu] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${searchQuery}`);
      setSearchQuery('');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-top">
        <div className="container navbar-container">
          <Link to="/" className="logo">
            <h2>🛒 AmazonClone</h2>
          </Link>

          <form className="search-bar" onSubmit={handleSearch}>
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit">
              <FiSearch size={20} />
            </button>
          </form>

          <div className="navbar-actions">
            {isAuthenticated ? (
              <>
                <Link to="/wishlist" className="nav-link">
                  <FiHeart size={24} />
                  <span>Wishlist</span>
                </Link>

                <Link to="/cart" className="nav-link cart-link">
                  <FiShoppingCart size={24} />
                  {cart.summary.itemCount > 0 && (
                    <span className="cart-badge">{cart.summary.itemCount}</span>
                  )}
                  <span>Cart</span>
                </Link>

                <div className="user-menu">
                  <button className="nav-link" onClick={() => setShowMenu(!showMenu)}>
                    <FiUser size={24} />
                    <span>{user?.firstName}</span>
                  </button>
                  {showMenu && (
                    <div className="dropdown-menu">
                      <Link to="/profile" onClick={() => setShowMenu(false)}>Profile</Link>
                      <Link to="/orders" onClick={() => setShowMenu(false)}>My Orders</Link>
                      {isAdmin && (
                        <Link to="/admin" onClick={() => setShowMenu(false)}>Admin Dashboard</Link>
                      )}
                      <button onClick={handleLogout}>
                        <FiLogOut /> Logout
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="nav-link">
                  <FiUser size={24} />
                  <span>Sign In</span>
                </Link>
                <Link to="/cart" className="nav-link cart-link">
                  <FiShoppingCart size={24} />
                  <span>Cart</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="navbar-bottom">
        <div className="container">
          <div className="nav-links">
            <Link to="/products">All Products</Link>
            <Link to="/products?category=electronics">Electronics</Link>
            <Link to="/products?category=clothing">Clothing</Link>
            <Link to="/products?category=books">Books</Link>
            <Link to="/products?category=home-kitchen">Home & Kitchen</Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;