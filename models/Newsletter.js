const mongoose = require('mongoose');

const newsletterSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    name: {
        type: String,
        trim: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    preferences: {
        newArrivals: {
            type: Boolean,
            default: true
        },
        sales: {
            type: Boolean,
            default: true
        },
        customEmbroidery: {
            type: Boolean,
            default: true
        },
        artisanStories: {
            type: Boolean,
            default: false
        }
    },
    source: {
        type: String,
        enum: ['website', 'social', 'referral', 'event'],
        default: 'website'
    },
    unsubscribedAt: Date,
    unsubscribeReason: String
}, {
    timestamps: true
});

module.exports = mongoose.model('Newsletter', newsletterSchema);
