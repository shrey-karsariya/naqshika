const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Newsletter = require('../models/Newsletter');
const CustomEmbroidery = require('../models/CustomEmbroidery');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Dashboard statistics
router.get('/dashboard', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [
            totalUsers,
            totalProducts,
            totalOrders,
            totalRevenue,
            pendingOrders,
            recentOrders,
            topProducts,
            newsletterSubscribers
        ] = await Promise.all([
            User.countDocuments({ role: 'customer' }),
            Product.countDocuments({ isActive: true }),
            Order.countDocuments(),
            Order.aggregate([
                { $match: { 'payment.status': 'completed' } },
                { $group: { _id: null, total: { $sum: '$pricing.total' } } }
            ]),
            Order.countDocuments({ status: { $in: ['pending', 'confirmed'] } }),
            Order.find().sort({ createdAt: -1 }).limit(5).populate('user', 'name email'),
            Product.find({ isActive: true }).sort({ 'rating.average': -1 }).limit(5),
            Newsletter.countDocuments({ isActive: true })
        ]);

        res.json({
            stats: {
                totalUsers,
                totalProducts,
                totalOrders,
                totalRevenue: totalRevenue[0]?.total || 0,
                pendingOrders,
                newsletterSubscribers
            },
            recentOrders,
            topProducts
        });
    } catch (error) {
        console.error('Dashboard stats error:', error);
        res.status(500).json({ message: 'Server error fetching dashboard data' });
    }
});

// Get sales analytics
router.get('/analytics/sales', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { period = '30d' } = req.query;
        
        let dateFilter = {};
        const now = new Date();
        
        switch (period) {
            case '7d':
                dateFilter = { createdAt: { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } };
                break;
            case '30d':
                dateFilter = { createdAt: { $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) } };
                break;
            case '90d':
                dateFilter = { createdAt: { $gte: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000) } };
                break;
            case '1y':
                dateFilter = { createdAt: { $gte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000) } };
                break;
        }

        const salesData = await Order.aggregate([
            { $match: { ...dateFilter, 'payment.status': 'completed' } },
            {
                $group: {
                    _id: {
                        year: { $year: '$createdAt' },
                        month: { $month: '$createdAt' },
                        day: { $dayOfMonth: '$createdAt' }
                    },
                    revenue: { $sum: '$pricing.total' },
                    orders: { $sum: 1 }
                }
            },
            { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
        ]);

        const categoryData = await Order.aggregate([
            { $match: { ...dateFilter, 'payment.status': 'completed' } },
            { $unwind: '$items' },
            {
                $lookup: {
                    from: 'products',
                    localField: 'items.product',
                    foreignField: '_id',
                    as: 'productInfo'
                }
            },
            { $unwind: '$productInfo' },
            {
                $group: {
                    _id: '$productInfo.category',
                    revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
                    quantity: { $sum: '$items.quantity' }
                }
            }
        ]);

        res.json({
            salesData,
            categoryData
        });
    } catch (error) {
        console.error('Sales analytics error:', error);
        res.status(500).json({ message: 'Server error fetching sales analytics' });
    }
});

// Manage users
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const users = await User.find({ role: 'customer' })
            .select('-password')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await User.countDocuments({ role: 'customer' });

        res.json({
            users,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalUsers: total
            }
        });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ message: 'Server error fetching users' });
    }
});

// Update user role
router.put('/users/:userId/role', authenticateToken, requireAdmin, [
    body('role').isIn(['customer', 'admin']).withMessage('Valid role required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const user = await User.findById(req.params.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.role = req.body.role;
        await user.save();

        res.json({
            message: 'User role updated successfully',
            user: user.toJSON()
        });
    } catch (error) {
        console.error('Update user role error:', error);
        res.status(500).json({ message: 'Server error updating user role' });
    }
});

// Inventory management
router.get('/inventory', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const products = await Product.find({ isActive: true })
            .select('name sku sizes category totalStock')
            .sort({ name: 1 });

        const lowStockProducts = products.filter(product => {
            const totalStock = product.sizes.reduce((total, size) => total + size.stock, 0);
            return totalStock < 10;
        });

        res.json({
            products,
            lowStockProducts,
            totalProducts: products.length
        });
    } catch (error) {
        console.error('Get inventory error:', error);
        res.status(500).json({ message: 'Server error fetching inventory' });
    }
});

// Update product stock
router.put('/inventory/:productId/stock', authenticateToken, requireAdmin, [
    body('updates').isArray().withMessage('Updates must be an array'),
    body('updates.*.size').notEmpty().withMessage('Size required'),
    body('updates.*.stock').isInt({ min: 0 }).withMessage('Valid stock quantity required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const product = await Product.findById(req.params.productId);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        const { updates } = req.body;

        updates.forEach(update => {
            const sizeIndex = product.sizes.findIndex(s => s.size === update.size);
            if (sizeIndex > -1) {
                product.sizes[sizeIndex].stock = update.stock;
            }
        });

        await product.save();

        res.json({
            message: 'Stock updated successfully',
            product
        });
    } catch (error) {
        console.error('Update stock error:', error);
        res.status(500).json({ message: 'Server error updating stock' });
    }
});

// Get custom embroidery requests for admin review
router.get('/embroidery-requests', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const filter = req.query.status ? { status: req.query.status } : {};

        const requests = await CustomEmbroidery.find(filter)
            .populate('user', 'name email phone')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await CustomEmbroidery.countDocuments(filter);

        res.json({
            requests,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalRequests: total
            }
        });
    } catch (error) {
        console.error('Get embroidery requests error:', error);
        res.status(500).json({ message: 'Server error fetching embroidery requests' });
    }
});

// Update embroidery production status
router.put('/embroidery/:sessionId/production', authenticateToken, requireAdmin, [
    body('status').isIn(['approved', 'in-production', 'completed']),
    body('artisan').optional().trim(),
    body('notes').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { status, artisan, notes, progressImages } = req.body;
        const session = await CustomEmbroidery.findOne({ sessionId: req.params.sessionId });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        session.status = status;

        if (status === 'in-production') {
            session.production.startedAt = new Date();
            session.production.artisan = artisan;
        }

        if (status === 'completed') {
            session.production.completedAt = new Date();
        }

        if (notes) session.production.notes = notes;
        if (progressImages) session.production.progressImages = progressImages;

        await session.save();

        res.json({
            message: 'Production status updated successfully',
            session
        });
    } catch (error) {
        console.error('Update production status error:', error);
        res.status(500).json({ message: 'Server error updating production status' });
    }
});

module.exports = router;
