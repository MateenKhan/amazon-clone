import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './Home.css';

const Home = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [productsRes, categoriesRes] = await Promise.all([
        axios.get('/api/products?featured=true&limit=8'),
        axios.get('/api/categories')
      ]);

      setFeaturedProducts(productsRes.data.products);
      setCategories(categoriesRes.data.categories.slice(0, 6));
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="home">
      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <h1>Welcome to Amazon Clone</h1>
          <p>Shop millions of products with fast shipping and great prices</p>
          <Link to="/products" className="btn btn-primary btn-large">
            Start Shopping
          </Link>
        </div>
      </section>

      {/* Categories Section */}
      <section className="categories-section">
        <div className="container">
          <h2>Shop by Category</h2>
          <div className="categories-grid">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/products?category=${category.slug}`}
                className="category-card"
              >
                <div
                  className="category-image"
                  style={{
                    backgroundImage: `url(${category.image_url || 'https://via.placeholder.com/300'})`
                  }}
                />
                <h3>{category.name}</h3>
                <p>{category.product_count} products</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="featured-section">
        <div className="container">
          <h2>Featured Products</h2>
          <div className="products-grid">
            {featuredProducts.map((product) => (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                className="product-card"
              >
                <div
                  className="product-image"
                  style={{
                    backgroundImage: `url(${product.primary_image || 'https://via.placeholder.com/300'})`
                  }}
                />
                <div className="product-info">
                  <h3>{product.name}</h3>
                  <div className="product-rating">
                    ⭐ {product.avg_rating ? Number(product.avg_rating).toFixed(1) : 'New'}
                    {product.review_count > 0 && (
                      <span> ({product.review_count})</span>
                    )}
                  </div>
                  <div className="product-price">
                    {product.sale_price ? (
                      <>
                        <span className="sale-price">${product.sale_price}</span>
                        <span className="original-price">${product.base_price}</span>
                      </>
                    ) : (
                      <span className="price">${product.base_price}</span>
                    )}
                  </div>
                  {product.is_customizable && (
                    <span className="customizable-badge">Customizable</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="container">
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">🚚</div>
              <h3>Free Shipping</h3>
              <p>On orders over $50</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">↩️</div>
              <h3>Easy Returns</h3>
              <p>30-day return policy</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">🔒</div>
              <h3>Secure Payment</h3>
              <p>Protected by Stripe</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">💬</div>
              <h3>24/7 Support</h3>
              <p>Always here to help</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;