const express = require('express');
const { body, validationResult } = require('express-validator');
const CustomEmbroidery = require('../models/CustomEmbroidery');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Start new custom embroidery session
router.post('/start', authenticateToken, async (req, res) => {
    try {
        // Check if user has an active session
        let session = await CustomEmbroidery.findOne({ 
            user: req.user._id, 
            status: 'draft',
            isActive: true 
        });

        if (!session) {
            session = new CustomEmbroidery({
                user: req.user._id,
                step: 1
            });
            await session.save();
        }

        res.json({
            message: 'Custom embroidery session started',
            session
        });
    } catch (error) {
        console.error('Start embroidery session error:', error);
        res.status(500).json({ message: 'Server error starting session' });
    }
});

// Update embroidery session - Step 1: Base Garment
router.put('/session/:sessionId/base-garment', authenticateToken, [
    body('type').isIn(['womens-kurta', 'mens-kurta', 'blouse', 'dupatta', 'saree-border']),
    body('size').notEmpty().withMessage('Size required'),
    body('color').notEmpty().withMessage('Color required'),
    body('fabric').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const session = await CustomEmbroidery.findOne({
            sessionId: req.params.sessionId,
            user: req.user._id,
            isActive: true
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        const { type, size, color, fabric } = req.body;
        
        // Base prices for different garments
        const basePrices = {
            'womens-kurta': 2499,
            'mens-kurta': 2999,
            'blouse': 1899,
            'dupatta': 1499,
            'saree-border': 899
        };

        session.baseGarment = {
            type,
            size,
            color,
            fabric,
            basePrice: basePrices[type]
        };
        session.step = Math.max(session.step, 2);

        await session.save();

        res.json({
            message: 'Base garment selected successfully',
            session
        });
    } catch (error) {
        console.error('Update base garment error:', error);
        res.status(500).json({ message: 'Server error updating base garment' });
    }
});

// Update embroidery session - Step 2: Design Upload
router.put('/session/:sessionId/design', authenticateToken, [
    body('type').isIn(['upload', 'library', 'text']),
    body('textContent').optional().trim(),
    body('font').optional().trim(),
    body('libraryDesignId').optional().isMongoId()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const session = await CustomEmbroidery.findOne({
            sessionId: req.params.sessionId,
            user: req.user._id,
            isActive: true
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        const { type, uploadedFile, libraryDesignId, textContent, font } = req.body;

        session.design = {
            type,
            uploadedFile,
            libraryDesignId,
            textContent,
            font
        };
        session.step = Math.max(session.step, 3);

        await session.save();

        res.json({
            message: 'Design updated successfully',
            session
        });
    } catch (error) {
        console.error('Update design error:', error);
        res.status(500).json({ message: 'Server error updating design' });
    }
});

// Update embroidery session - Step 3: Placement
router.put('/session/:sessionId/placement', authenticateToken, [
    body('area').isIn(['front-center', 'front-left', 'front-right', 'back-center', 'sleeve', 'collar', 'border']),
    body('coordinates.x').optional().isFloat(),
    body('coordinates.y').optional().isFloat(),
    body('size.width').optional().isFloat({ min: 1 }),
    body('size.height').optional().isFloat({ min: 1 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const session = await CustomEmbroidery.findOne({
            sessionId: req.params.sessionId,
            user: req.user._id,
            isActive: true
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        session.placement = req.body;
        session.step = Math.max(session.step, 4);

        await session.save();

        res.json({
            message: 'Placement updated successfully',
            session
        });
    } catch (error) {
        console.error('Update placement error:', error);
        res.status(500).json({ message: 'Server error updating placement' });
    }
});

// Update embroidery session - Step 4: Thread Colors
router.put('/session/:sessionId/threads', authenticateToken, [
    body('threadColors').isArray().withMessage('Thread colors must be an array'),
    body('embroideryType').isIn(['chikankari', 'zari', 'thread-work', 'mirror-work', 'beadwork'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const session = await CustomEmbroidery.findOne({
            sessionId: req.params.sessionId,
            user: req.user._id,
            isActive: true
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        const { threadColors, embroideryType, isRushOrder } = req.body;

        session.threadColors = threadColors;
        session.embroideryType = embroideryType;
        session.timeline.isRushOrder = isRushOrder || false;
        session.step = Math.max(session.step, 5);

        // Calculate pricing
        const basePrice = session.baseGarment?.basePrice || 0;
        const embroideryPrice = calculateEmbroideryPrice(embroideryType, threadColors.length, session.placement);
        const rushOrderSurcharge = isRushOrder ? embroideryPrice * 0.5 : 0;
        
        session.pricing = {
            basePrice,
            embroideryPrice,
            rushOrderSurcharge,
            total: basePrice + embroideryPrice + rushOrderSurcharge
        };

        // Set timeline
        session.timeline.estimatedDays = isRushOrder ? 7 : 14;
        const deliveryDate = new Date();
        deliveryDate.setDate(deliveryDate.getDate() + session.timeline.estimatedDays);
        session.timeline.expectedDelivery = deliveryDate;

        await session.save();

        res.json({
            message: 'Thread colors and embroidery type updated successfully',
            session
        });
    } catch (error) {
        console.error('Update threads error:', error);
        res.status(500).json({ message: 'Server error updating thread colors' });
    }
});

// Submit for quote
router.post('/session/:sessionId/quote', authenticateToken, async (req, res) => {
    try {
        const session = await CustomEmbroidery.findOne({
            sessionId: req.params.sessionId,
            user: req.user._id,
            isActive: true
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        if (session.step < 5) {
            return res.status(400).json({ message: 'Please complete all steps before requesting quote' });
        }

        session.status = 'quote-requested';
        await session.save();

        res.json({
            message: 'Quote requested successfully. Our team will review and provide a quote within 24 hours.',
            session
        });
    } catch (error) {
        console.error('Request quote error:', error);
        res.status(500).json({ message: 'Server error requesting quote' });
    }
});

// Get user's embroidery sessions
router.get('/my-sessions', authenticateToken, async (req, res) => {
    try {
        const sessions = await CustomEmbroidery.find({ 
            user: req.user._id,
            isActive: true 
        }).sort({ createdAt: -1 });

        res.json({ sessions });
    } catch (error) {
        console.error('Get sessions error:', error);
        res.status(500).json({ message: 'Server error fetching sessions' });
    }
});

// Get single session
router.get('/session/:sessionId', authenticateToken, async (req, res) => {
    try {
        const session = await CustomEmbroidery.findOne({
            sessionId: req.params.sessionId,
            user: req.user._id,
            isActive: true
        });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        res.json({ session });
    } catch (error) {
        console.error('Get session error:', error);
        res.status(500).json({ message: 'Server error fetching session' });
    }
});

// Admin routes
// Get all embroidery requests
router.get('/admin/requests', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        let filter = {};
        if (req.query.status) {
            filter.status = req.query.status;
        }

        const sessions = await CustomEmbroidery.find(filter)
            .populate('user', 'name email phone')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await CustomEmbroidery.countDocuments(filter);

        res.json({
            sessions,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalSessions: total
            }
        });
    } catch (error) {
        console.error('Get embroidery requests error:', error);
        res.status(500).json({ message: 'Server error fetching requests' });
    }
});

// Provide quote (admin)
router.put('/admin/session/:sessionId/quote', authenticateToken, requireAdmin, [
    body('amount').isFloat({ min: 0 }).withMessage('Valid quote amount required'),
    body('notes').optional().trim(),
    body('validDays').optional().isInt({ min: 1, max: 30 }).withMessage('Valid days must be between 1 and 30')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { amount, notes, validDays = 7 } = req.body;
        const session = await CustomEmbroidery.findOne({ sessionId: req.params.sessionId });

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        const validUntil = new Date();
        validUntil.setDate(validUntil.getDate() + validDays);

        session.quote = {
            amount,
            notes,
            validUntil,
            quotedBy: req.user._id,
            quotedAt: new Date()
        };
        session.status = 'quoted';

        await session.save();

        res.json({
            message: 'Quote provided successfully',
            session
        });
    } catch (error) {
        console.error('Provide quote error:', error);
        res.status(500).json({ message: 'Server error providing quote' });
    }
});

// Helper function to calculate embroidery pricing
function calculateEmbroideryPrice(embroideryType, colorCount, placement) {
    const basePrices = {
        'chikankari': 800,
        'zari': 1200,
        'thread-work': 600,
        'mirror-work': 900,
        'beadwork': 1000
    };

    const placementMultipliers = {
        'front-center': 1.0,
        'front-left': 0.8,
        'front-right': 0.8,
        'back-center': 1.2,
        'sleeve': 0.6,
        'collar': 0.5,
        'border': 1.5
    };

    const basePrice = basePrices[embroideryType] || 600;
    const colorMultiplier = 1 + (colorCount - 1) * 0.2; // 20% extra per additional color
    const placementMultiplier = placementMultipliers[placement?.area] || 1.0;

    return Math.round(basePrice * colorMultiplier * placementMultiplier);
}

module.exports = router;
