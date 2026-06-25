const mongoose = require('mongoose');

const customEmbroiderySchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    sessionId: {
        type: String,
        unique: true,
        required: true
    },
    step: {
        type: Number,
        default: 1,
        min: 1,
        max: 5
    },
    baseGarment: {
        type: {
            type: String,
            enum: ['womens-kurta', 'mens-kurta', 'blouse', 'dupatta', 'saree-border']
        },
        size: String,
        color: String,
        fabric: String,
        basePrice: Number
    },
    design: {
        type: {
            type: String,
            enum: ['upload', 'library', 'text']
        },
        uploadedFile: String,
        libraryDesignId: String,
        textContent: String,
        font: String,
        designPreview: String
    },
    placement: {
        area: {
            type: String,
            enum: ['front-center', 'front-left', 'front-right', 'back-center', 'sleeve', 'collar', 'border']
        },
        coordinates: {
            x: Number,
            y: Number
        },
        size: {
            width: Number,
            height: Number
        }
    },
    threadColors: [{
        color: String,
        colorCode: String,
        quantity: Number
    }],
    embroideryType: {
        type: String,
        enum: ['chikankari', 'zari', 'thread-work', 'mirror-work', 'beadwork'],
        default: 'thread-work'
    },
    pricing: {
        basePrice: Number,
        embroideryPrice: Number,
        rushOrderSurcharge: Number,
        total: Number
    },
    timeline: {
        estimatedDays: {
            type: Number,
            default: 14
        },
        isRushOrder: {
            type: Boolean,
            default: false
        },
        expectedDelivery: Date
    },
    status: {
        type: String,
        enum: ['draft', 'quote-requested', 'quoted', 'approved', 'in-production', 'completed', 'cancelled'],
        default: 'draft'
    },
    quote: {
        amount: Number,
        validUntil: Date,
        notes: String,
        quotedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        quotedAt: Date
    },
    production: {
        startedAt: Date,
        artisan: String,
        progressImages: [String],
        notes: String,
        completedAt: Date
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Generate session ID
customEmbroiderySchema.pre('save', async function(next) {
    if (!this.sessionId) {
        this.sessionId = `EMB${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
    }
    next();
});

module.exports = mongoose.model('CustomEmbroidery', customEmbroiderySchema);
