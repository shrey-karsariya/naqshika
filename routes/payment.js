const express = require('express');
const { body, validationResult } = require('express-validator');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Order = require('../models/Order');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Create payment intent for Stripe
router.post('/create-intent', authenticateToken, [
    body('orderId').isMongoId().withMessage('Valid order ID required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { orderId } = req.body;
        
        const order = await Order.findOne({ 
            _id: orderId, 
            user: req.user._id 
        });

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        if (order.payment.status !== 'pending') {
            return res.status(400).json({ message: 'Payment already processed' });
        }

        // Create payment intent
        const paymentIntent = await stripe.paymentIntents.create({
            amount: Math.round(order.pricing.total * 100), // Convert to paise
            currency: 'inr',
            metadata: {
                orderId: order._id.toString(),
                orderNumber: order.orderNumber
            }
        });

        res.json({
            clientSecret: paymentIntent.client_secret,
            amount: order.pricing.total
        });
    } catch (error) {
        console.error('Create payment intent error:', error);
        res.status(500).json({ message: 'Server error creating payment intent' });
    }
});

// Confirm payment
router.post('/confirm', authenticateToken, [
    body('orderId').isMongoId().withMessage('Valid order ID required'),
    body('paymentIntentId').notEmpty().withMessage('Payment intent ID required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { orderId, paymentIntentId } = req.body;

        // Verify payment with Stripe
        const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
        
        if (paymentIntent.status !== 'succeeded') {
            return res.status(400).json({ message: 'Payment not successful' });
        }

        // Update order
        const order = await Order.findOne({ 
            _id: orderId, 
            user: req.user._id 
        });

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        order.payment.status = 'completed';
        order.payment.transactionId = paymentIntentId;
        order.payment.paidAt = new Date();
        order.status = 'confirmed';

        await order.save();

        res.json({
            message: 'Payment confirmed successfully',
            order
        });
    } catch (error) {
        console.error('Confirm payment error:', error);
        res.status(500).json({ message: 'Server error confirming payment' });
    }
});

// Handle Stripe webhooks
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    try {
        const sig = req.headers['stripe-signature'];
        let event;

        try {
            event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
        } catch (err) {
            console.error('Webhook signature verification failed:', err.message);
            return res.status(400).send(`Webhook Error: ${err.message}`);
        }

        // Handle the event
        switch (event.type) {
            case 'payment_intent.succeeded':
                const paymentIntent = event.data.object;
                const orderId = paymentIntent.metadata.orderId;
                
                // Update order status
                await Order.findByIdAndUpdate(orderId, {
                    'payment.status': 'completed',
                    'payment.transactionId': paymentIntent.id,
                    'payment.paidAt': new Date(),
                    status: 'confirmed'
                });
                break;

            case 'payment_intent.payment_failed':
                const failedPayment = event.data.object;
                const failedOrderId = failedPayment.metadata.orderId;
                
                await Order.findByIdAndUpdate(failedOrderId, {
                    'payment.status': 'failed'
                });
                break;

            default:
                console.log(`Unhandled event type ${event.type}`);
        }

        res.json({ received: true });
    } catch (error) {
        console.error('Webhook error:', error);
        res.status(500).json({ message: 'Webhook error' });
    }
});

// Get payment methods
router.get('/methods', (req, res) => {
    res.json({
        methods: [
            {
                id: 'card',
                name: 'Credit/Debit Card',
                description: 'Visa, Mastercard, RuPay',
                icon: 'fas fa-credit-card'
            },
            {
                id: 'upi',
                name: 'UPI',
                description: 'Google Pay, PhonePe, Paytm',
                icon: 'fas fa-mobile-alt'
            },
            {
                id: 'netbanking',
                name: 'Net Banking',
                description: 'All major banks',
                icon: 'fas fa-university'
            },
            {
                id: 'cod',
                name: 'Cash on Delivery',
                description: 'Pay when you receive',
                icon: 'fas fa-money-bill-wave'
            }
        ]
    });
});

module.exports = router;
