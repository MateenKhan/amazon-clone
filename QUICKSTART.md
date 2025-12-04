# Quick Start Guide - Amazon Clone

Get the e-commerce platform running in under 5 minutes!

## 🚀 Quick Start with Docker (Easiest)

### Prerequisites
- Docker Desktop installed
- Stripe account (free test keys)

### Steps

1. **Get Stripe Keys**
   - Go to https://dashboard.stripe.com/test/apikeys
   - Copy your test keys (pk_test_... and sk_test_...)

2. **Create .env file**
```bash
cat > .env << EOF
STRIPE_SECRET_KEY=sk_test_your_key_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_key_here
EOF
```

3. **Start Everything**
```bash
docker-compose up -d
```

Wait ~30 seconds for initialization, then access:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **Test Login**: customer@example.com / customer123
- **Admin Login**: admin@amazon-clone.com / admin123

That's it! 🎉

---

## 🔧 Manual Setup (Without Docker)

### Prerequisites
- Node.js 14+
- PostgreSQL 12+

### Steps

1. **Install Dependencies**
```bash
npm install
cd client && npm install && cd ..
```

2. **Setup Database**
```bash
# Make sure PostgreSQL is running
createdb amazon_clone

# Configure .env
cp .env.example .env
# Edit .env with your database credentials and Stripe keys
```

3. **Initialize Database**
```bash
npm run setup-db
npm run seed-db
```

4. **Start Application**
```bash
# Terminal 1 - Backend
npm run dev

# Terminal 2 - Frontend
cd client && npm start
```

Access at http://localhost:3000

---

## 🧪 Test Credentials

### Users
- **Admin**: admin@amazon-clone.com / admin123
- **Customer**: customer@example.com / customer123

### Stripe Test Cards
- **Success**: 4242 4242 4242 4242
- **Decline**: 4000 0000 0000 0002
- **Auth Required**: 4000 0025 0000 3155
- **Expiry**: Any future date (12/34)
- **CVC**: Any 3 digits (123)

---

## 📋 What's Included

✅ 5 Sample Products (with customizations)
✅ 4 Categories
✅ 2 Test Users (Admin & Customer)
✅ Sample Reviews
✅ Sample Address

---

## 🎯 Quick Tour

### As Customer:
1. Browse products on homepage
2. Click product → Select customizations → Add to cart
3. Go to cart → Proceed to checkout
4. Enter test card: 4242 4242 4242 4242
5. Complete purchase
6. View order in "My Orders"

### As Admin:
1. Login as admin
2. Go to Admin Dashboard
3. View statistics
4. Manage products, orders, users
5. Track inventory

---

## 🐛 Troubleshooting

### Database Connection Error
```bash
# Check PostgreSQL is running
pg_isready

# Reset database
dropdb amazon_clone
createdb amazon_clone
npm run setup-db
npm run seed-db
```

### Port Already in Use
```bash
# Change PORT in .env (backend)
# Change port in client/package.json (frontend)
```

### Stripe Payment Fails
- Verify STRIPE_SECRET_KEY in .env
- Check you're using test mode keys (sk_test_...)
- Ensure test card: 4242 4242 4242 4242

---

## 📚 Next Steps

- Read full README.md for detailed documentation
- Explore API endpoints documentation
- Customize product catalog
- Configure email notifications
- Deploy to production

---

## 🆘 Need Help?

Check the main README.md for:
- Full API documentation
- Database schema details
- Deployment guides
- Security best practices

Happy coding! 🚀