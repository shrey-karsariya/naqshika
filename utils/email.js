const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
    return nodemailer.createTransporter({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT,
        secure: false,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });
};

// Send welcome email
const sendWelcomeEmail = async (userEmail, userName) => {
    try {
        const transporter = createTransporter();
        
        const mailOptions = {
            from: `"NAQSHIKA" <${process.env.EMAIL_USER}>`,
            to: userEmail,
            subject: 'Welcome to NAQSHIKA - Your Journey with Handcrafted Elegance Begins',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <div style="background-color: #A0522D; color: white; padding: 20px; text-align: center;">
                        <h1 style="margin: 0; font-size: 28px;">Welcome to NAQSHIKA</h1>
                    </div>
                    <div style="padding: 30px; background-color: #f9f9f9;">
                        <h2 style="color: #A0522D;">Hello ${userName}!</h2>
                        <p>Thank you for joining the NAQSHIKA family. We're thrilled to have you as part of our community that celebrates handcrafted elegance and traditional artistry.</p>
                        
                        <h3 style="color: #A0522D;">What makes NAQSHIKA special:</h3>
                        <ul>
                            <li>Hand-embroidered pieces crafted by skilled artisans</li>
                            <li>Custom embroidery services for personalized designs</li>
                            <li>Ethically sourced materials and fair trade practices</li>
                            <li>Heritage techniques passed down through generations</li>
                        </ul>
                        
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="${process.env.FRONTEND_URL}" style="background-color: #A0522D; color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; display: inline-block;">Start Shopping</a>
                        </div>
                        
                        <p style="font-size: 14px; color: #666;">If you have any questions, feel free to reach out to us at hello@naqshika.com</p>
                    </div>
                </div>
            `
        };

        await transporter.sendMail(mailOptions);
        console.log('Welcome email sent successfully');
    } catch (error) {
        console.error('Error sending welcome email:', error);
    }
};

// Send order confirmation email
const sendOrderConfirmationEmail = async (userEmail, userName, order) => {
    try {
        const transporter = createTransporter();
        
        const itemsHtml = order.items.map(item => `
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.name}</td>
                <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">₹${item.price}</td>
            </tr>
        `).join('');

        const mailOptions = {
            from: `"NAQSHIKA" <${process.env.EMAIL_USER}>`,
            to: userEmail,
            subject: `Order Confirmation - ${order.orderNumber}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <div style="background-color: #A0522D; color: white; padding: 20px; text-align: center;">
                        <h1 style="margin: 0;">Order Confirmed!</h1>
                        <p style="margin: 10px 0 0 0;">Order #${order.orderNumber}</p>
                    </div>
                    
                    <div style="padding: 30px; background-color: #f9f9f9;">
                        <h2 style="color: #A0522D;">Thank you, ${userName}!</h2>
                        <p>Your order has been confirmed and is being prepared with care by our artisans.</p>
                        
                        <h3 style="color: #A0522D;">Order Details:</h3>
                        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                            <thead>
                                <tr style="background-color: #D2B48C;">
                                    <th style="padding: 10px; text-align: left;">Item</th>
                                    <th style="padding: 10px; text-align: center;">Qty</th>
                                    <th style="padding: 10px; text-align: right;">Price</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${itemsHtml}
                            </tbody>
                        </table>
                        
                        <div style="text-align: right; margin-top: 20px;">
                            <p><strong>Subtotal: ₹${order.pricing.subtotal}</strong></p>
                            <p><strong>Shipping: ₹${order.pricing.shipping}</strong></p>
                            <p><strong>Tax: ₹${order.pricing.tax}</strong></p>
                            <p style="font-size: 18px; color: #A0522D;"><strong>Total: ₹${order.pricing.total}</strong></p>
                        </div>
                        
                        <p style="margin-top: 30px;">We'll send you tracking information once your order ships. Expected delivery: 7-14 business days.</p>
                    </div>
                </div>
            `
        };

        await transporter.sendMail(mailOptions);
        console.log('Order confirmation email sent successfully');
    } catch (error) {
        console.error('Error sending order confirmation email:', error);
    }
};

// Send newsletter email
const sendNewsletterEmail = async (subscribers, subject, content) => {
    try {
        const transporter = createTransporter();
        
        const emailPromises = subscribers.map(subscriber => {
            const mailOptions = {
                from: `"NAQSHIKA" <${process.env.EMAIL_USER}>`,
                to: subscriber.email,
                subject: subject,
                html: content
            };
            
            return transporter.sendMail(mailOptions);
        });

        await Promise.all(emailPromises);
        console.log(`Newsletter sent to ${subscribers.length} subscribers`);
    } catch (error) {
        console.error('Error sending newsletter:', error);
    }
};

module.exports = {
    sendWelcomeEmail,
    sendOrderConfirmationEmail,
    sendNewsletterEmail
};
