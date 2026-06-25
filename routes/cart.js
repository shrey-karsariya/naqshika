const express = require('express');
const { body, validationResult } = require('express-validator');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Get user's cart
router.get('/', authenticateToken, async (req, res) => {
    try {
        const cart = await Cart.findOne({ user: req.user._id })
            .populate('items.product', 'name price images category discountedPrice');

        if (!cart) {
            return res.json({ 
                cart: { items: [], totalItems: 0, totalPrice: 0 }
            });
        }

        res.json({ cart });
    } catch (error) {
        console.error('Get cart error:', error);
        res.status(500).json({ message: 'Server error fetching cart' });
    }
});

// Add item to cart
router.post('/add', authenticateToken, [
    body('productId').isMongoId().withMessage('Valid product ID required'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
    body('size').optional().trim(),
    body('color').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { productId, quantity, size, color, customization } = req.body;

        // Verify product exists and is active
        const product = await Product.findOne({ _id: productId, isActive: true });
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        // Check stock availability
        if (size) {
            const sizeInfo = product.sizes.find(s => s.size === size);
            if (!sizeInfo || sizeInfo.stock < quantity) {
                return res.status(400).json({ message: 'Insufficient stock for selected size' });
            }
        }

        // Find or create cart
        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            cart = new Cart({ user: req.user._id, items: [] });
        }

        // Check if item already exists in cart
        const existingItemIndex = cart.items.findIndex(item => 
            item.product.toString() === productId && 
            item.size === size && 
            item.color === color
        );

        if (existingItemIndex > -1) {
            // Update quantity
            cart.items[existingItemIndex].quantity += quantity;
        } else {
            // Add new item
            cart.items.push({
                product: productId,
                quantity,
                size,
                color,
                customization
            });
        }

        await cart.save();
        await cart.populate('items.product', 'name price images category discountedPrice');

        res.json({
            message: 'Item added to cart successfully',
            cart
        });
    } catch (error) {
        console.error('Add to cart error:', error);
        res.status(500).json({ message: 'Server error adding item to cart' });
    }
});

// Update cart item
router.put('/items/:itemId', authenticateToken, [
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { quantity } = req.body;
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({ message: 'Cart not found' });
        }

        const item = cart.items.id(req.params.itemId);
        if (!item) {
            return res.status(404).json({ message: 'Item not found in cart' });
        }

        // Check stock availability
        const product = await Product.findById(item.product);
        if (item.size) {
            const sizeInfo = product.sizes.find(s => s.size === item.size);
            if (!sizeInfo || sizeInfo.stock < quantity) {
                return res.status(400).json({ message: 'Insufficient stock' });
            }
        }

        item.quantity = quantity;
        await cart.save();
        await cart.populate('items.product', 'name price images category discountedPrice');

        res.json({
            message: 'Cart item updated successfully',
            cart
        });
    } catch (error) {
        console.error('Update cart item error:', error);
        res.status(500).json({ message: 'Server error updating cart item' });
    }
});

// Remove item from cart
router.delete('/items/:itemId', authenticateToken, async (req, res) => {
    try {
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({ message: 'Cart not found' });
        }

        cart.items.id(req.params.itemId).remove();
        await cart.save();
        await cart.populate('items.product', 'name price images category discountedPrice');

        res.json({
            message: 'Item removed from cart successfully',
            cart
        });
    } catch (error) {
        console.error('Remove cart item error:', error);
        res.status(500).json({ message: 'Server error removing cart item' });
    }
});

// Clear cart
router.delete('/clear', authenticateToken, async (req, res) => {
    try {
        await Cart.findOneAndUpdate(
            { user: req.user._id },
            { items: [] },
            { new: true }
        );

        res.json({ message: 'Cart cleared successfully' });
    } catch (error) {
        console.error('Clear cart error:', error);
        res.status(500).json({ message: 'Server error clearing cart' });
    }
});

module.exports = router;
