const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    items: [{
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Product',
            required: true
        },
        quantity: {
            type: Number,
            required: true,
            min: 1,
            default: 1
        },
        size: String,
        color: String,
        customization: {
            embroidery: {
                design: String,
                placement: String,
                threadColors: [String],
                additionalCost: {
                    type: Number,
                    default: 0
                }
            },
            sizing: {
                measurements: {
                    chest: Number,
                    waist: Number,
                    hip: Number,
                    length: Number,
                    sleeve: Number
                },
                additionalCost: {
                    type: Number,
                    default: 0
                }
            }
        },
        addedAt: {
            type: Date,
            default: Date.now
        }
    }]
}, {
    timestamps: true
});

// Calculate total items in cart
cartSchema.virtual('totalItems').get(function() {
    return this.items.reduce((total, item) => total + item.quantity, 0);
});

// Calculate total price
cartSchema.virtual('totalPrice').get(function() {
    return this.items.reduce((total, item) => {
        const basePrice = item.product.discountedPrice || item.product.price;
        const customizationCost = (item.customization?.embroidery?.additionalCost || 0) + 
                                 (item.customization?.sizing?.additionalCost || 0);
        return total + ((basePrice + customizationCost) * item.quantity);
    }, 0);
});

cartSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Cart', cartSchema);
