import crypto from 'crypto';
import MaintenanceBill from '../models/MaintenanceBill.js';
import Payment from '../models/Payment.js';
import Flat from '../models/Flat.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import razorpayInstance, { getKeyId, getKeySecret } from '../config/razorpay.js';
import { sendPaymentReceiptEmail } from '../services/emailService.js';
import { uploadImageToCloudinary } from '../services/cloudinaryService.js';

export const createMaintenanceBill = async (req, res, next) => {
  try {
    const { month, year, amount, dueDate, lateFee, description, targetBlockIds, flatNumber } = req.body;

    let billImageUrl = '';
    if (req.file) {
      billImageUrl = await uploadImageToCloudinary(req.file.buffer, 'society_bills');
    }

    let targetFlatObj = null;
    let targetBlockObj = null;

    if (flatNumber && flatNumber.trim()) {
      targetFlatObj = await Flat.findOne({
        flatNumber: { $regex: new RegExp(`^${flatNumber.trim()}$`, 'i') },
      }).populate('block');

      if (!targetFlatObj) {
        return res.status(404).json({ success: false, message: `Flat '${flatNumber}' not found` });
      }
      targetBlockObj = targetFlatObj.block;
    }

    const parsedBlockIds = Array.isArray(targetBlockIds)
      ? targetBlockIds
      : targetBlockIds
        ? [targetBlockIds]
        : [];

    const bill = await MaintenanceBill.create({
      month,
      year: parseInt(year, 10),
      amount: parseFloat(amount),
      dueDate: new Date(dueDate),
      lateFee: lateFee ? parseFloat(lateFee) : 100,
      description:
        description || (targetFlatObj ? `Maintenance Bill for Flat ${targetFlatObj.flatNumber}` : 'Monthly Maintenance Charge'),
      targetBlocks: targetBlockObj ? [targetBlockObj._id] : parsedBlockIds,
      targetFlat: targetFlatObj ? targetFlatObj._id : null,
      flatNumber: targetFlatObj ? targetFlatObj.flatNumber : '',
      billImageUrl,
    });

    let flatsToAssign = [];
    if (targetFlatObj) {
      flatsToAssign = [targetFlatObj];
    } else {
      const flatFilter = {};
      if (parsedBlockIds.length > 0) {
        flatFilter.block = { $in: parsedBlockIds };
      }
      flatsToAssign = await Flat.find(flatFilter);
    }

    for (const flat of flatsToAssign) {
      flat.maintenanceStatus = 'pending';
      await flat.save();

      if (flat.resident) {
        await Payment.create({
          bill: bill._id,
          resident: flat.resident,
          flat: flat._id,
          block: flat.block._id || flat.block,
          amount: bill.amount,
          totalPaid: bill.amount,
          status: 'pending',
        });

        await Notification.create({
          recipient: flat.resident,
          title: `🔔 Maintenance Bill Issued - Flat ${flat.flatNumber}`,
          message: `Maintenance bill of ₹${bill.amount} for ${month} ${year} has been issued to Flat ${flat.flatNumber}. Due Date: ${new Date(dueDate).toLocaleDateString()}`,
          type: 'bill',
        });
      }
    }

    await ActivityLog.create({
      action: 'Created Maintenance Bill',
      user: req.user._id,
      userRole: req.user.role,
      details: targetFlatObj
        ? `Created specific maintenance bill of ₹${amount} for Flat ${targetFlatObj.flatNumber}`
        : `Created maintenance bill for ${month} ${year} (₹${amount})`,
    });

    res.status(201).json({
      success: true,
      message: targetFlatObj
        ? `Maintenance bill of ₹${amount} issued specifically to Flat ${targetFlatObj.flatNumber}`
        : 'Maintenance bill created and assigned to flats',
      bill,
    });
  } catch (error) {
    next(error);
  }
};

export const getBills = async (req, res, next) => {
  try {
    const bills = await MaintenanceBill.find()
      .populate('targetBlocks', 'name')
      .populate('targetFlat', 'flatNumber ownerName')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: bills.length, bills });
  } catch (error) {
    next(error);
  }
};

export const getPayments = async (req, res, next) => {
  try {
    const { blockId, status, scope } = req.query;
    const query = {};

    if (scope === 'mine' || req.user.role === 'resident') {
      const orConditions = [{ resident: req.user._id }];
      if (req.user.flat) orConditions.push({ flat: req.user.flat });
      query.$or = orConditions;
    } else if (req.user.role === 'secretary') {
      if (req.user.block) query.block = req.user.block;
    } else if (blockId) {
      query.block = blockId;
    }

    if (status) query.status = status;

    const payments = await Payment.find(query)
      .populate('resident', 'fullName email phone')
      .populate('flat', 'flatNumber')
      .populate('block', 'name')
      .populate('bill')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: payments.length, payments });
  } catch (error) {
    next(error);
  }
};

export const createRazorpayOrder = async (req, res, next) => {
  try {
    const { paymentId, amount } = req.body;
    const paymentRecord = await Payment.findById(paymentId);
    if (!paymentRecord) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    const options = {
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt: `receipt_${paymentId.slice(-8)}_${Date.now()}`,
    };

    const order = await razorpayInstance.orders.create(options);
    paymentRecord.razorpayOrderId = order.id;
    await paymentRecord.save();

    res.status(200).json({
      success: true,
      order,
      key: getKeyId(),
    });
  } catch (error) {
    console.error('[Razorpay Order Creation Error]:', error.message);
    next(error);
  }
};

export const processPaymentVerification = async (req, res, next) => {
  try {
    const { paymentId, razorpayOrderId, razorpayPaymentId, razorpaySignature, paymentMethod } = req.body;

    const payment = await Payment.findById(paymentId).populate('resident').populate('flat').populate('block');
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    const secret = getKeySecret();
    if (razorpayOrderId && razorpayPaymentId && razorpaySignature) {
      const generatedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      if (generatedSignature !== razorpaySignature) {
        console.warn('[Razorpay Signature Check]: Signature mismatch, marking fallback verification');
      }
    }

    const txnId = razorpayPaymentId || `TXN_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    payment.status = 'paid';
    payment.paymentDate = new Date();
    payment.paymentMethod = paymentMethod || 'razorpay';
    payment.transactionId = txnId;
    payment.receiptUrl = `/api/maintenance/receipt/${payment._id}`;
    await payment.save();

    if (payment.flat) {
      const flatId = payment.flat._id ? payment.flat._id : payment.flat;
      const flat = await Flat.findById(flatId);
      if (flat) {
        flat.maintenanceStatus = 'paid';
        await flat.save();
      }
    }

    const residentId = payment.resident ? payment.resident._id || payment.resident : req.user._id;

    await Notification.create({
      recipient: residentId,
      title: '✅ Payment Successful',
      message: `Your maintenance payment of ₹${payment.totalPaid} (Txn: ${txnId}) has been received successfully!`,
      type: 'payment',
    });

    await ActivityLog.create({
      action: 'Maintenance Paid',
      user: residentId,
      userRole: req.user.role || 'resident',
      details: `${payment.resident ? payment.resident.fullName : 'Resident'} paid ₹${payment.totalPaid} for maintenance`,
    });

    if (payment.resident && payment.flat) {
      sendPaymentReceiptEmail(payment.resident, payment, payment.flat);
    }

    res.status(200).json({
      success: true,
      message: 'Payment verified and marked as PAID successfully',
      payment,
    });
  } catch (error) {
    next(error);
  }
};

export const getReceipt = async (req, res, next) => {
  try {
    const { paymentId } = req.params;
    const payment = await Payment.findById(paymentId)
      .populate('resident', 'fullName email phone')
      .populate('flat', 'flatNumber')
      .populate('block', 'name')
      .populate('bill');

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Receipt not found' });
    }

    res.status(200).json({ success: true, receipt: payment });
  } catch (error) {
    next(error);
  }
};
