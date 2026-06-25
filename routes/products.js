const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Product = require('../models/Product');
const { authenticateToken, requireAdmin, optionalAuth } = require('../middleware/auth');
const router = express.Router();

// Get all products with filtering, sorting, and pagination
router.get('/', [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
    query('category').optional().isIn(['kurtas', 'kurtis', 'sarees', 'blouses', 'mens-kurtas', 'accessories', 'dupattas']),
    query('minPrice').optional().isFloat({ min: 0 }),
    query('maxPrice').optional().isFloat({ min: 0 }),
    query('sort').optional().isIn(['price-asc', 'price-desc', 'rating', 'newest', 'popular'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 12;
        const skip = (page - 1) * limit;

        // Build filter query
        let filter = { isActive: true };
        
        if (req.query.category) {
            filter.category = req.query.category;
        }
        
        if (req.query.minPrice || req.query.maxPrice) {
            filter.price = {};
            if (req.query.minPrice) filter.price.$gte = parseFloat(req.query.minPrice);
            if (req.query.maxPrice) filter.price.$lte = parseFloat(req.query.maxPrice);
        }
        
        if (req.query.search) {
            filter.$text = { $search: req.query.search };
        }
        
        if (req.query.embroideryType) {
            filter.embroideryType = req.query.embroideryType;
        }
        
        if (req.query.isNewArrival === 'true') {
            filter.isNewArrival = true;
        }
        
        if (req.query.isBestseller === 'true') {
            filter.isBestseller = true;
        }

        // Build sort query
        let sort = {};
        switch (req.query.sort) {
            case 'price-asc':
                sort.price = 1;
                break;
            case 'price-desc':
                sort.price = -1;
                break;
            case 'rating':
                sort['rating.average'] = -1;
                break;
            case 'newest':
                sort.createdAt = -1;
                break;
            case 'popular':
                sort['rating.count'] = -1;
                break;
            default:
                sort.createdAt = -1;
        }

        const products = await Product.find(filter)
            .sort(sort)
            .skip(skip)
            .limit(limit)
            .select('-reviews');

        const total = await Product.countDocuments(filter);
        const totalPages = Math.ceil(total / limit);

        res.json({
            products,
            pagination: {
                currentPage: page,
                totalPages,
                totalProducts: total,
                hasNext: page < totalPages,
                hasPrev: page > 1
            }
        });
    } catch (error) {
        console.error('Get products error:', error);
        res.status(500).json({ message: 'Server error fetching products' });
    }
});

// Get single product by ID
router.get('/:id', optionalAuth, async (req, res) => {
    try {
        const product = await Product.findOne({ _id: req.params.id, isActive: true })
            .populate('reviews.user', 'name');

        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        res.json({ product });
    } catch (error) {
        console.error('Get product error:', error);
        res.status(500).json({ message: 'Server error fetching product' });
    }
});

// Get featured products
router.get('/featured/list', async (req, res) => {
    try {
        const products = await Product.find({ 
            isActive: true, 
            isFeatured: true 
        })
        .limit(8)
        .select('-reviews');

        res.json({ products });
    } catch (error) {
        console.error('Get featured products error:', error);
        res.status(500).json({ message: 'Server error fetching featured products' });
    }
});

// Get new arrivals
router.get('/new-arrivals/list', async (req, res) => {
    try {
        const products = await Product.find({ 
            isActive: true, 
            isNewArrival: true 
        })
        .sort({ createdAt: -1 })
        .limit(8)
        .select('-reviews');

        res.json({ products });
    } catch (error) {
        console.error('Get new arrivals error:', error);
        res.status(500).json({ message: 'Server error fetching new arrivals' });
    }
});

// Get bestsellers
router.get('/bestsellers/list', async (req, res) => {
    try {
        const products = await Product.find({ 
            isActive: true, 
            isBestseller: true 
        })
        .sort({ 'rating.average': -1 })
        .limit(8)
        .select('-reviews');

        res.json({ products });
    } catch (error) {
        console.error('Get bestsellers error:', error);
        res.status(500).json({ message: 'Server error fetching bestsellers' });
    }
});

// Add product review
router.post('/:id/reviews', authenticateToken, [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('comment').optional().trim().isLength({ max: 500 }).withMessage('Comment must be less than 500 characters')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        // Check if user already reviewed this product
        const existingReview = product.reviews.find(
            review => review.user.toString() === req.user._id.toString()
        );

        if (existingReview) {
            return res.status(400).json({ message: 'You have already reviewed this product' });
        }

        const { rating, comment, images } = req.body;

        // Add review
        product.reviews.push({
            user: req.user._id,
            rating,
            comment,
            images: images || []
        });

        // Update product rating
        const totalRating = product.reviews.reduce((sum, review) => sum + review.rating, 0);
        product.rating.average = totalRating / product.reviews.length;
        product.rating.count = product.reviews.length;

        await product.save();

        res.status(201).json({ 
            message: 'Review added successfully',
            rating: product.rating
        });
    } catch (error) {
        console.error('Add review error:', error);
        res.status(500).json({ message: 'Server error adding review' });
    }
});

// Admin routes for product management
router.post('/', authenticateToken, requireAdmin, [
    body('name').trim().notEmpty().withMessage('Product name required'),
    body('description').trim().notEmpty().withMessage('Product description required'),
    body('category').isIn(['kurtas', 'kurtis', 'sarees', 'blouses', 'mens-kurtas', 'accessories', 'dupattas']),
    body('price').isFloat({ min: 0 }).withMessage('Valid price required'),
    body('sku').trim().notEmpty().withMessage('SKU required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        // Check if SKU already exists
        const existingProduct = await Product.findOne({ sku: req.body.sku });
        if (existingProduct) {
            return res.status(400).json({ message: 'Product with this SKU already exists' });
        }

        const product = new Product(req.body);
        await product.save();

        res.status(201).json({
            message: 'Product created successfully',
            product
        });
    } catch (error) {
        console.error('Create product error:', error);
        res.status(500).json({ message: 'Server error creating product' });
    }
});

// Update product
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        // Check SKU uniqueness if being updated
        if (req.body.sku && req.body.sku !== product.sku) {
            const existingProduct = await Product.findOne({ sku: req.body.sku });
            if (existingProduct) {
                return res.status(400).json({ message: 'Product with this SKU already exists' });
            }
        }

        Object.assign(product, req.body);
        await product.save();

        res.json({
            message: 'Product updated successfully',
            product
        });
    } catch (error) {
        console.error('Update product error:', error);
        res.status(500).json({ message: 'Server error updating product' });
    }
});

// Delete product (soft delete)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        product.isActive = false;
        await product.save();

        res.json({ message: 'Product deleted successfully' });
    } catch (error) {
        console.error('Delete product error:', error);
        res.status(500).json({ message: 'Server error deleting product' });
    }
});

module.exports = router;
