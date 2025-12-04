# Amazon Clone - Full-Stack E-commerce Platform

A complete, production-ready e-commerce platform similar to Amazon with all essential features including product customization, reviews, wishlists, order tracking, and Stripe payments.

## 🚀 Features

### Customer Features
- ✅ User authentication (Register/Login/Logout)
- ✅ Product browsing with search and filters
- ✅ **Product customization** (colors, sizes, options)
- ✅ Shopping cart management
- ✅ Wishlist functionality
- ✅ Product reviews and ratings
- ✅ Secure checkout with Stripe
- ✅ Order history and tracking
- ✅ User profile management
- ✅ Multiple shipping addresses

### Admin Features
- ✅ Admin dashboard with statistics
- ✅ Product management (CRUD operations)
- ✅ Category management
- ✅ Order management
- ✅ Inventory tracking
- ✅ User management
- ✅ Shipment tracking

### Technical Features
- ✅ RESTful API architecture
- ✅ JWT authentication
- ✅ PostgreSQL database
- ✅ Stripe payment integration
- ✅ Real-time inventory management
- ✅ Responsive design
- ✅ Product image management
- ✅ Review system with verified purchases
- ✅ Order logistics and tracking

## 🛠️ Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **PostgreSQL** - Database
- **JWT** - Authentication
- **Stripe** - Payment processing
- **Bcrypt** - Password hashing

### Frontend
- **React** - UI library
- **React Router** - Navigation
- **Axios** - HTTP client
- **React Icons** - Icon library
- **React Toastify** - Notifications
- **Stripe React** - Payment UI

## 📋 Prerequisites

- Node.js (v14 or higher)
- PostgreSQL (v12 or higher)
- Stripe account (for payment processing)
- npm or yarn

## 🔧 Installation & Setup

### 1. Clone or Navigate to Project
```bash
cd /home/user/amazon-clone
```

### 2. Install Backend Dependencies
```bash
npm install
```

### 3. Install Frontend Dependencies
```bash
cd client
npm install
cd ..
```

### 4. Setup PostgreSQL Database

Make sure PostgreSQL is running, then create a database:
```bash
# Login to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE amazon_clone;

# Exit
\q
```

### 5. Configure Environment Variables

Copy the example environment file:
```bash
cp .env.example .env
```

Edit `.env` file with your settings:
```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=amazon_clone
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Secret (change this!)
JWT_SECRET=your_super_secret_jwt_key_here_change_in_production
JWT_EXPIRE=7d

# Stripe Configuration
# Get your keys from: https://dashboard.stripe.com/test/apikeys
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Email (Optional)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password

# Frontend URL
CLIENT_URL=http://localhost:3000
```

### 6. Setup Database Schema
```bash
npm run setup-db
```

### 7. Seed Sample Data (Optional)
```bash
npm run seed-db
```

This creates:
- Admin user: `admin@amazon-clone.com` / `admin123`
- Customer user: `customer@example.com` / `customer123`
- Sample categories and products
- Sample reviews

### 8. Start the Application

**Option 1: Start Backend and Frontend Separately**
```bash
# Terminal 1 - Backend
npm run dev

# Terminal 2 - Frontend
cd client
npm start
```

**Option 2: Start Both Concurrently**
```bash
npm run dev:all
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 🔐 Getting Stripe Keys

1. Go to https://stripe.com and create an account
2. Navigate to https://dashboard.stripe.com/test/apikeys
3. Copy your **Publishable key** (starts with `pk_test_`)
4. Copy your **Secret key** (starts with `sk_test_`)
5. Add both keys to your `.env` file

**Testing Card Numbers:**
- Success: `4242 4242 4242 4242`
- Decline: `4000 0000 0000 0002`
- Any future expiry date (e.g., 12/34)
- Any 3-digit CVC

## 📁 Project Structure

```
amazon-clone/
├── server.js                 # Express server entry point
├── package.json             # Backend dependencies
├── .env                     # Environment variables
├── config/
│   └── database.js          # PostgreSQL connection
├── database/
│   └── schema.sql           # Database schema
├── middleware/
│   └── auth.js              # Authentication middleware
├── routes/
│   ├── auth.js              # Authentication routes
│   ├── users.js             # User routes
│   ├── products.js          # Product routes
│   ├── categories.js        # Category routes
│   ├── cart.js              # Shopping cart routes
│   ├── orders.js            # Order routes
│   ├── payments.js          # Stripe payment routes
│   ├── reviews.js           # Review routes
│   ├── wishlist.js          # Wishlist routes
│   ├── shipments.js         # Logistics/tracking routes
│   └── admin.js             # Admin routes
├── scripts/
│   ├── setup-database.js    # Database setup script
│   └── seed-data.js         # Sample data seeding
└── client/                  # React frontend
    ├── package.json         # Frontend dependencies
    ├── public/
    └── src/
        ├── components/      # Reusable components
        ├── context/         # React Context providers
        ├── pages/           # Page components
        └── App.js           # Main app component
```

## 🌟 Key Features Explained

### Product Customization
Products can have multiple customization options:
- **Select options**: Color, Size, Storage, RAM, etc.
- **Text input**: Engraving, custom messages
- **Price modifiers**: Options can add/subtract from base price
- **Stock tracking**: Per customization value

### Order Flow
1. User adds items to cart with customizations
2. Proceeds to checkout
3. Selects shipping address
4. Pays with Stripe
5. Order created with "pending" status
6. Payment confirmed → status changes to "processing"
7. Admin creates shipment with tracking
8. Order shipped → status "shipped"
9. Order delivered → status "delivered"

### Admin Dashboard
- Revenue statistics
- Order status breakdown
- Top selling products
- Low stock alerts
- Daily revenue charts
- User management
- Inventory management

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Products
- `GET /api/products` - Get all products (with filters)
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product (admin)
- `PUT /api/products/:id` - Update product (admin)
- `DELETE /api/products/:id` - Delete product (admin)

### Cart
- `GET /api/cart` - Get user cart
- `POST /api/cart` - Add to cart
- `PUT /api/cart/:id` - Update cart item
- `DELETE /api/cart/:id` - Remove from cart

### Orders
- `GET /api/orders` - Get user orders
- `GET /api/orders/:id` - Get single order
- `POST /api/orders` - Create order
- `POST /api/orders/:id/cancel` - Cancel order

### Payments
- `POST /api/payments/create-payment-intent` - Create Stripe payment
- `POST /api/payments/confirm-payment` - Confirm payment

### Reviews
- `GET /api/reviews/product/:productId` - Get product reviews
- `POST /api/reviews` - Create review
- `PUT /api/reviews/:id` - Update review
- `DELETE /api/reviews/:id` - Delete review

### Admin
- `GET /api/admin/dashboard` - Dashboard statistics
- `GET /api/admin/orders` - All orders
- `GET /api/admin/users` - All users
- `GET /api/admin/inventory` - Inventory management

## 🧪 Testing

### Test Users
After seeding, you can use:

**Admin:**
- Email: admin@amazon-clone.com
- Password: admin123

**Customer:**
- Email: customer@example.com
- Password: customer123

### Test Payments
Use Stripe test cards:
- **Success**: 4242 4242 4242 4242
- **Decline**: 4000 0000 0000 0002
- **Requires Auth**: 4000 0025 0000 3155

## 📦 Database Schema Highlights

- **users** - User accounts with roles
- **products** - Product catalog
- **customization_options** - Product customization types
- **customization_values** - Available customization values
- **cart_items** - Shopping cart
- **orders** - Order records
- **order_items** - Order line items
- **shipments** - Logistics tracking
- **tracking_events** - Shipment status updates
- **reviews** - Product reviews
- **wishlists** - User wishlists
- **inventory_logs** - Stock change history

## 🚀 Deployment

### Backend Deployment (Heroku/Railway/Render)
1. Set environment variables on hosting platform
2. Ensure PostgreSQL addon is installed
3. Run database migrations
4. Deploy application

### Frontend Deployment (Vercel/Netlify)
1. Build: `cd client && npm run build`
2. Deploy `client/build` folder
3. Set API base URL environment variable

## 🔒 Security Features

- Password hashing with bcrypt
- JWT token authentication
- SQL injection prevention (parameterized queries)
- Rate limiting
- CORS configuration
- Helmet.js security headers
- Input validation
- XSS protection

## 📝 License

MIT License - feel free to use this project for learning or commercial purposes.

## 🤝 Contributing

This is a learning project. Feel free to fork and modify as needed.

## 📞 Support

For issues or questions, please refer to the documentation or create an issue in the repository.

## 🎉 Acknowledgments

Built with modern web technologies for educational purposes. Inspired by Amazon's e-commerce platform.