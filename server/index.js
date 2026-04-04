import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Gmail configuration
const emailUser = process.env.VITE_EMAIL_USER || 'akshithpola36@gmail.com';
const emailPass = process.env.VITE_EMAIL_PASS || '';

// Razorpay configuration
const RAZORPAY_KEY_ID = process.env.VITE_RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.VITE_RAZORPAY_KEY_SECRET || '';
const RAZORPAY_ORDERS_API = 'https://api.razorpay.com/v1/orders';

// Create Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: emailUser,
    pass: emailPass
  }
});

// Generate OTP
function generateOTP(length = 6) {
  return Math.floor(Math.pow(10, length - 1) + Math.random() * 9 * Math.pow(10, length - 1))
    .toString()
    .substring(0, length);
}

async function createRazorpayOrder({ amount, currency = 'INR', receipt, notes = {} }) {
  const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');

  const response = await fetch(RAZORPAY_ORDERS_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`
    },
    body: JSON.stringify({
      amount,
      currency,
      receipt,
      notes
    })
  });

  const data = await response.json();

  if (!response.ok) {
    const apiError = data?.error?.description || data?.error?.reason || data?.error?.code;
    throw new Error(apiError || 'Failed to create Razorpay order');
  }

  return data;
}

// Send OTP Email Endpoint
app.post('/api/send-otp-email', async (req, res) => {
  try {
    const { email } = req.body;

    // Validate email
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required'
      });
    }

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email format'
      });
    }

    // Generate OTP
    const otp = generateOTP(6);

    // Email HTML template
    const htmlTemplate = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background-color: #f5f5f5; }
          .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 10px; }
          .header { text-align: center; margin-bottom: 30px; }
          .logo { font-size: 24px; font-weight: bold; color: #0ea5e9; }
          .content { text-align: center; }
          .otp-box { background-color: #f0f9ff; border: 2px solid #0ea5e9; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .otp { font-size: 32px; font-weight: bold; color: #0ea5e9; letter-spacing: 5px; }
          .footer { text-align: center; color: #666; font-size: 12px; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">🛡️ GigShield</div>
          </div>
          
          <div class="content">
            <h2>Email Verification</h2>
            <p>Your One-Time Password (OTP) for GigShield registration is:</p>
            
            <div class="otp-box">
              <div class="otp">${otp}</div>
            </div>
            
            <p><strong>This OTP will expire in 5 minutes.</strong></p>
            <p>If you did not request this code, please ignore this email.</p>
            
            <div class="footer">
              <p>© 2024 GigShield. All rights reserved.</p>
              <p>This is an automated email. Please do not reply.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    // Send email
    await transporter.sendMail({
      from: emailUser,
      to: email,
      subject: 'GigShield - Email Verification OTP',
      html: htmlTemplate,
      text: `Your OTP is: ${otp}. This OTP will expire in 5 minutes.`
    });

    return res.json({
      success: true,
      message: `OTP sent to ${email}`,
      otp: otp,
      expiresIn: 300 // 5 minutes in seconds
    });

  } catch (error) {
    console.error('Email sending error:', error);
    return res.status(500).json({
      success: false,
      message: `Failed to send OTP: ${error.message}`
    });
  }
});

// Create Razorpay Order Endpoint
app.post('/api/create-razorpay-order', async (req, res) => {
  try {
    const { amount, planName, userEmail, userPhone, userName } = req.body;

    // Validate inputs
    if (!amount || !planName) {
      return res.status(400).json({
        success: false,
        message: 'Amount and plan name are required'
      });
    }

    const amountInPaise = Number(amount);

    if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid amount'
      });
    }

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Razorpay credentials are missing on server'
      });
    }

    const receipt = `gs_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const razorpayOrder = await createRazorpayOrder({
      amount: amountInPaise,
      currency: 'INR',
      receipt,
      notes: {
        planName: String(planName || ''),
        userEmail: String(userEmail || ''),
        userPhone: String(userPhone || ''),
        userName: String(userName || '')
      }
    });

    // Store order details in memory (in production, use a database)
    if (!global.orders) {
      global.orders = [];
    }

    const orderData = {
      orderId: razorpayOrder.id,
      amount: amountInPaise,
      planName,
      userEmail,
      userPhone,
      userName,
      receipt,
      createdAt: new Date().toISOString(),
      status: 'created'
    };

    global.orders.push(orderData);

    return res.json({
      success: true,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      message: 'Order created successfully'
    });

  } catch (error) {
    console.error('Order creation error:', error);
    return res.status(500).json({
      success: false,
      message: `Failed to create order: ${error.message}`
    });
  }
});

// Verify Razorpay Payment Endpoint
app.post('/api/verify-razorpay-payment', async (req, res) => {
  try {
    const { order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!RAZORPAY_KEY_SECRET) {
      return res.status(500).json({
        success: false,
        verified: false,
        message: 'Razorpay secret is missing on server'
      });
    }

    // Validate inputs
    if (!order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: 'Missing payment verification details'
      });
    }

    // Create the signature for verification
    const body = order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    // Verify the signature
    const isSignatureValid = expectedSignature === razorpay_signature;

    if (!isSignatureValid) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: 'Payment signature verification failed'
      });
    }

    // Update order status in memory
    if (global.orders) {
      const order = global.orders.find((o) => o.orderId === order_id);
      if (order) {
        order.status = 'verified';
        order.razorpay_payment_id = razorpay_payment_id;
        order.verifiedAt = new Date().toISOString();
      }
    }

    return res.json({
      success: true,
      verified: true,
      message: 'Payment verified successfully',
      orderId: order_id,
      paymentId: razorpay_payment_id
    });

  } catch (error) {
    console.error('Payment verification error:', error);
    return res.status(500).json({
      success: false,
      verified: false,
      message: `Payment verification failed: ${error.message}`
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'GigShield Email Server is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════╗
  ║   GigShield Email Server             ║
  ║   Running on http://localhost:${PORT}     ║
  ║                                      ║
  ║   Email: ${emailUser}         ║
  ║   Status: Ready for Payments & OTPs  ║
  ║   Razorpay: ${RAZORPAY_KEY_ID ? 'Configured' : 'Not Configured'}            ║
  ╚══════════════════════════════════════╝
  `);
});
