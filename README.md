# NAQSHIKA - Hand-Embroidered Ethnic Apparel Backend

A comprehensive Node.js backend for the NAQSHIKA clothing website, featuring user management, product catalog, shopping cart, order processing, and custom embroidery services.

## Features

- **User Authentication**: JWT-based authentication with role management
- **Product Management**: Complete CRUD operations for products with categories, variants, and inventory
- **Shopping Cart**: Persistent cart functionality with customization options
- **Order Processing**: Full order lifecycle management with status tracking
- **Custom Embroidery**: Multi-step workflow for personalized embroidery orders
- **Payment Integration**: Stripe integration for secure payments
- **File Uploads**: Image upload handling for products and custom designs
- **Newsletter**: Email subscription management with preferences
- **Admin Dashboard**: Comprehensive admin panel with analytics

## Quick Start

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Setup**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Start MongoDB**
   Make sure MongoDB is running on your system

4. **Seed Database**
   ```bash
   npm run seed
   ```

5. **Start Server**
   ```bash
   npm run dev
   ```

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - User registration
- `POST /login` - User login
- `GET /profile` - Get user profile
- `PUT /profile` - Update user profile
- `POST /addresses` - Add address
- `PUT /addresses/:id` - Update address
- `DELETE /addresses/:id` - Delete address

### Products (`/api/products`)
- `GET /` - Get products with filtering and pagination
- `GET /:id` - Get single product
- `GET /featured/list` - Get featured products
- `GET /new-arrivals/list` - Get new arrivals
- `GET /bestsellers/list` - Get bestsellers
- `POST /:id/reviews` - Add product review
- `POST /` - Create product (admin)
- `PUT /:id` - Update product (admin)
- `DELETE /:id` - Delete product (admin)

### Shopping Cart (`/api/cart`)
- `GET /` - Get user's cart
- `POST /add` - Add item to cart
- `PUT /items/:id` - Update cart item
- `DELETE /items/:id` - Remove cart item
- `DELETE /clear` - Clear cart

### Orders (`/api/orders`)
- `POST /create` - Create order from cart
- `GET /my-orders` - Get user's orders
- `GET /:id` - Get single order
- `PUT /:id/cancel` - Cancel order
- `GET /admin/all` - Get all orders (admin)
- `PUT /:id/status` - Update order status (admin)

### Custom Embroidery (`/api/custom-embroidery`)
- `POST /start` - Start embroidery session
- `PUT /session/:id/base-garment` - Select base garment
- `PUT /session/:id/design` - Upload/select design
- `PUT /session/:id/placement` - Set embroidery placement
- `PUT /session/:id/threads` - Choose thread colors
- `POST /session/:id/quote` - Request quote
- `GET /my-sessions` - Get user's sessions

### Newsletter (`/api/newsletter`)
- `POST /subscribe` - Subscribe to newsletter
- `POST /unsubscribe` - Unsubscribe from newsletter
- `PUT /preferences` - Update preferences

### File Upload (`/api/upload`)
- `POST /product-images` - Upload product images (admin)
- `POST /embroidery-design` - Upload embroidery design
- `POST /avatar` - Upload user avatar

### Admin (`/api/admin`)
- `GET /dashboard` - Dashboard statistics
- `GET /analytics/sales` - Sales analytics
- `GET /users` - Manage users
- `GET /inventory` - Inventory management
- `GET /embroidery-requests` - Custom embroidery requests

## Database Models

- **User**: Customer and admin user management
- **Product**: Product catalog with variants and customization options
- **Order**: Order management with status tracking
- **Cart**: Shopping cart functionality
- **CustomEmbroidery**: Custom embroidery workflow management
- **Newsletter**: Email subscription management

## Environment Variables

Required environment variables (see `.env.example`):

- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - JWT signing secret
- `EMAIL_*` - Email service configuration
- `CLOUDINARY_*` - Image hosting configuration
- `STRIPE_*` - Payment processing configuration

## Security Features

- JWT authentication
- Password hashing with bcrypt
- Rate limiting
- Input validation
- CORS configuration
- Helmet security headers
- File upload restrictions

## Default Admin Account

After running the seed script:
- Email: `admin@naqshika.com`
- Password: `admin123`

**Important**: Change the admin password after first login!

## Development

- Use `npm run dev` for development with nodemon
- Use `npm start` for production
- Use `npm run seed` to populate sample data

## Support

For questions or issues, contact the development team.
