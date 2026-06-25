const express = require('express');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Create order from cart
router.post('/create', authenticateToken, [
    body('shippingAddress').notEmpty().withMessage('Shipping address required'),
    body('paymentMethod').isIn(['card', 'upi', 'netbanking', 'cod']).withMessage('Valid payment method required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { shippingAddress, billingAddress, paymentMethod } = req.body;

        // Get user's cart
        const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
        if (!cart || cart.items.length === 0) {
            return res.status(400).json({ message: 'Cart is empty' });
        }

        // Verify stock availability and calculate pricing
        let subtotal = 0;
        const orderItems = [];

        for (const item of cart.items) {
            const product = item.product;
            
            // Check if product is still active
            if (!product.isActive) {
                return res.status(400).json({ 
                    message: `Product ${product.name} is no longer available` 
                });
            }

            // Check stock
            if (item.size) {
                const sizeInfo = product.sizes.find(s => s.size === item.size);
                if (!sizeInfo || sizeInfo.stock < item.quantity) {
                    return res.status(400).json({ 
                        message: `Insufficient stock for ${product.name} in size ${item.size}` 
                    });
                }
            }

            const itemPrice = product.discountedPrice || product.price;
            const customizationCost = (item.customization?.embroidery?.additionalCost || 0) + 
                                   (item.customization?.sizing?.additionalCost || 0);
            const totalItemPrice = (itemPrice + customizationCost) * item.quantity;

            subtotal += totalItemPrice;

            orderItems.push({
                product: product._id,
                name: product.name,
                image: product.images[0]?.url,
                price: itemPrice,
                quantity: item.quantity,
                size: item.size,
                color: item.color,
                customization: item.customization
            });
        }

        // Calculate shipping and tax
        const shipping = subtotal > 2000 ? 0 : 150; // Free shipping above ₹2000
        const tax = subtotal * 0.18; // 18% GST
        const total = subtotal + shipping + tax;

        // Create order
        const order = new Order({
            user: req.user._id,
            items: orderItems,
            shippingAddress,
            billingAddress: billingAddress || shippingAddress,
            pricing: {
                subtotal,
                shipping,
                tax,
                discount: 0,
                total
            },
            payment: {
                method: paymentMethod,
                status: paymentMethod === 'cod' ? 'pending' : 'pending'
            }
        });

        await order.save();

        // Update product stock
        for (const item of cart.items) {
            if (item.size) {
                await Product.updateOne(
                    { _id: item.product._id, 'sizes.size': item.size },
                    { $inc: { 'sizes.$.stock': -item.quantity } }
                );
            }
        }

        // Clear cart
        cart.items = [];
        await cart.save();

        res.status(201).json({
            message: 'Order created successfully',
            order
        });
    } catch (error) {
        console.error('Create order error:', error);
        res.status(500).json({ message: 'Server error creating order' });
    }
});

// Get user's orders
router.get('/my-orders', authenticateToken, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const orders = await Order.find({ user: req.user._id })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('items.product', 'name images');

        const total = await Order.countDocuments({ user: req.user._id });

        res.json({
            orders,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalOrders: total
            }
        });
    } catch (error) {
        console.error('Get orders error:', error);
        res.status(500).json({ message: 'Server error fetching orders' });
    }
});

// Get single order
router.get('/:orderId', authenticateToken, async (req, res) => {
    try {
        const order = await Order.findOne({ 
            _id: req.params.orderId,
            user: req.user._id 
        }).populate('items.product', 'name images');

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        res.json({ order });
    } catch (error) {
        console.error('Get order error:', error);
        res.status(500).json({ message: 'Server error fetching order' });
    }
});

// Cancel order
router.put('/:orderId/cancel', authenticateToken, [
    body('reason').optional().trim().isLength({ max: 200 })
], async (req, res) => {
    try {
        const order = await Order.findOne({ 
            _id: req.params.orderId,
            user: req.user._id 
        });

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        if (!['pending', 'confirmed'].includes(order.status)) {
            return res.status(400).json({ 
                message: 'Order cannot be cancelled at this stage' 
            });
        }

        order.status = 'cancelled';
        order.cancelledAt = new Date();
        order.cancellationReason = req.body.reason;

        // Restore stock
        for (const item of order.items) {
            if (item.size) {
                await Product.updateOne(
                    { _id: item.product, 'sizes.size': item.size },
                    { $inc: { 'sizes.$.stock': item.quantity } }
                );
            }
        }

        await order.save();

        res.json({
            message: 'Order cancelled successfully',
            order
        });
    } catch (error) {
        console.error('Cancel order error:', error);
        res.status(500).json({ message: 'Server error cancelling order' });
    }
});

// Admin routes
// Get all orders (admin)
router.get('/admin/all', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        let filter = {};
        if (req.query.status) {
            filter.status = req.query.status;
        }

        const orders = await Order.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('user', 'name email')
            .populate('items.product', 'name');

        const total = await Order.countDocuments(filter);

        res.json({
            orders,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalOrders: total
            }
        });
    } catch (error) {
        console.error('Get all orders error:', error);
        res.status(500).json({ message: 'Server error fetching orders' });
    }
});

// Update order status (admin)
router.put('/:orderId/status', authenticateToken, requireAdmin, [
    body('status').isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
    body('note').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { status, note, trackingNumber, carrier } = req.body;
        const order = await Order.findById(req.params.orderId);

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        order.status = status;
        
        if (status === 'shipped' && trackingNumber) {
            order.tracking.trackingNumber = trackingNumber;
            order.tracking.carrier = carrier;
        }
        
        if (status === 'delivered') {
            order.deliveredAt = new Date();
        }

        if (note) {
            order.statusHistory.push({
                status,
                note,
                timestamp: new Date()
            });
        }

        await order.save();

        res.json({
            message: 'Order status updated successfully',
            order
        });
    } catch (error) {
        console.error('Update order status error:', error);
        res.status(500).json({ message: 'Server error updating order status' });
    }
});

module.exports = router;
