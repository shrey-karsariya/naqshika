const express = require('express');
const { body, validationResult } = require('express-validator');
const Newsletter = require('../models/Newsletter');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Subscribe to newsletter
router.post('/subscribe', [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('name').optional().trim(),
    body('preferences').optional().isObject()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { email, name, preferences, source } = req.body;

        // Check if email already exists
        let subscription = await Newsletter.findOne({ email });
        
        if (subscription) {
            if (subscription.isActive) {
                return res.status(400).json({ message: 'Email already subscribed' });
            } else {
                // Reactivate subscription
                subscription.isActive = true;
                subscription.unsubscribedAt = undefined;
                subscription.unsubscribeReason = undefined;
                if (name) subscription.name = name;
                if (preferences) subscription.preferences = { ...subscription.preferences, ...preferences };
                await subscription.save();
                
                return res.json({ message: 'Successfully resubscribed to newsletter' });
            }
        }

        // Create new subscription
        subscription = new Newsletter({
            email,
            name,
            preferences: preferences || {},
            source: source || 'website'
        });

        await subscription.save();

        res.status(201).json({ message: 'Successfully subscribed to newsletter' });
    } catch (error) {
        console.error('Newsletter subscription error:', error);
        res.status(500).json({ message: 'Server error during subscription' });
    }
});

// Unsubscribe from newsletter
router.post('/unsubscribe', [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('reason').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { email, reason } = req.body;

        const subscription = await Newsletter.findOne({ email, isActive: true });
        if (!subscription) {
            return res.status(404).json({ message: 'Subscription not found' });
        }

        subscription.isActive = false;
        subscription.unsubscribedAt = new Date();
        subscription.unsubscribeReason = reason;

        await subscription.save();

        res.json({ message: 'Successfully unsubscribed from newsletter' });
    } catch (error) {
        console.error('Newsletter unsubscribe error:', error);
        res.status(500).json({ message: 'Server error during unsubscription' });
    }
});

// Update preferences
router.put('/preferences', [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('preferences').isObject().withMessage('Preferences object required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { email, preferences } = req.body;

        const subscription = await Newsletter.findOne({ email, isActive: true });
        if (!subscription) {
            return res.status(404).json({ message: 'Subscription not found' });
        }

        subscription.preferences = { ...subscription.preferences, ...preferences };
        await subscription.save();

        res.json({ 
            message: 'Preferences updated successfully',
            preferences: subscription.preferences
        });
    } catch (error) {
        console.error('Update preferences error:', error);
        res.status(500).json({ message: 'Server error updating preferences' });
    }
});

// Admin routes
// Get all subscribers
router.get('/admin/subscribers', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const skip = (page - 1) * limit;

        const filter = req.query.active === 'false' ? { isActive: false } : { isActive: true };

        const subscribers = await Newsletter.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Newsletter.countDocuments(filter);

        res.json({
            subscribers,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalSubscribers: total
            }
        });
    } catch (error) {
        console.error('Get subscribers error:', error);
        res.status(500).json({ message: 'Server error fetching subscribers' });
    }
});

// Get newsletter statistics
router.get('/admin/stats', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const totalSubscribers = await Newsletter.countDocuments({ isActive: true });
        const totalUnsubscribed = await Newsletter.countDocuments({ isActive: false });
        
        const preferenceStats = await Newsletter.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id: null,
                    newArrivals: { $sum: { $cond: ['$preferences.newArrivals', 1, 0] } },
                    sales: { $sum: { $cond: ['$preferences.sales', 1, 0] } },
                    customEmbroidery: { $sum: { $cond: ['$preferences.customEmbroidery', 1, 0] } },
                    artisanStories: { $sum: { $cond: ['$preferences.artisanStories', 1, 0] } }
                }
            }
        ]);

        const sourceStats = await Newsletter.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id: '$source',
                    count: { $sum: 1 }
                }
            }
        ]);

        res.json({
            totalSubscribers,
            totalUnsubscribed,
            preferences: preferenceStats[0] || {},
            sources: sourceStats
        });
    } catch (error) {
        console.error('Get newsletter stats error:', error);
        res.status(500).json({ message: 'Server error fetching newsletter statistics' });
    }
});

module.exports = router;
