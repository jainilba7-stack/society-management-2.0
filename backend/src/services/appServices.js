import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';
import cloudinary from '../config/cloudinary.js';

export const uploadToCloudinary = (fileBuffer, folder = 'society_app') => {
  return new Promise((resolve) => {
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      return resolve(`data:image/png;base64,${fileBuffer.toString('base64')}`);
    }
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'auto' },
      (error, result) => {
        if (error) {
          console.warn('[Cloudinary Warning]:', error.message);
          return resolve(`data:image/png;base64,${fileBuffer.toString('base64')}`);
        }
        resolve(result.secure_url);
      }
    );
    stream.end(fileBuffer);
  });
};

export const sendPaymentReceiptEmail = async (user, bill) => {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.log(`[Email Mock]: Receipt for ${user.email} (${bill.transactionId})`);
      return { success: true, mock: true };
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '465', 10),
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"SocietyOS" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: `Maintenance Receipt - ${bill.transactionId}`,
      html: `
        <div style="font-family:Arial,sans-serif;padding:20px;color:#0f172a;">
          <h2 style="color:#0284c7;">Society Maintenance Payment Receipt</h2>
          <p>Dear ${user.fullName},</p>
          <p>Your payment for <strong>${bill.title}</strong> is confirmed.</p>
          <p><strong>Flat:</strong> ${bill.blockName} - ${bill.flatNumber}</p>
          <p><strong>Total Paid:</strong> ₹${bill.totalPaid} (Late fee: ₹${bill.lateFeeApplied})</p>
          <p><strong>Method:</strong> ${bill.paymentMethod.toUpperCase()} | <strong>Txn ID:</strong> ${bill.transactionId}</p>
          <p><strong>Date:</strong> ${new Date(bill.paymentDate).toLocaleDateString()}</p>
        </div>
      `,
    });
    return { success: true };
  } catch (error) {
    console.error('[Email Error]:', error.message);
    return { success: false, error: error.message };
  }
};

export const generateAIResponse = async (input) => {
  const ai = new GoogleGenAI({ apiKey: process.env.AI_API_KEY || process.env.my_api_key });
  const response = await ai.interactions.create({
    model: 'gemini-3.1-flash-lite',
    input,
  });
  return response.output_text || '';
};

export const parseAIJson = (raw, fallback = null) => {
  try {
    const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    return JSON.parse(cleaned);
  } catch {
    return fallback;
  }
};
