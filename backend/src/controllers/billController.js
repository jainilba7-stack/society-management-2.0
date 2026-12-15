import crypto from 'crypto';
import Bill from '../models/Bill.js';
import User from '../models/User.js';
import { getRazorpay, getKeyId, getKeySecret } from '../config/razorpay.js';
import { sendPaymentReceiptEmail } from '../services/appServices.js';

export const createBill = async (req, res, next) => {
  try {
    const { title, amount, lateFee = 100, dueDate, targetUserId = 'ALL' } = req.body;
    if (!title || !amount || !dueDate) {
      return res.status(400).json({ success: false, message: 'Title, amount, and dueDate are required' });
    }

    const filter = targetUserId === 'ALL' ? { flatNumber: { $ne: '' } } : { _id: targetUserId, flatNumber: { $ne: '' } };
    const targets = await User.find(filter);

    if (targets.length === 0) {
      return res.status(404).json({ success: false, message: 'No active flat owners found for billing' });
    }

    const bills = await Bill.insertMany(
      targets.map((u) => ({
        title: title.trim(),
        amount: Number(amount),
        lateFee: Number(lateFee),
        dueDate: new Date(dueDate),
        resident: u._id,
        flatNumber: u.flatNumber,
        blockName: u.blockName,
        status: 'pending',
      }))
    );

    res.status(201).json({ success: true, message: `Issued ${bills.length} maintenance bill(s)`, bills });
  } catch (err) {
    next(err);
  }
};

export const getBills = async (req, res, next) => {
  try {
    const query = req.user.role === 'admin' ? {} : { resident: req.user._id };
    const bills = await Bill.find(query).populate('resident', 'fullName email').sort('-createdAt');
    res.status(200).json({ success: true, bills });
  } catch (err) {
    next(err);
  }
};

export const createRazorpayOrder = async (req, res, next) => {
  try {
    const bill = await Bill.findById(req.body.billId);
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });
    if (bill.status === 'paid') return res.status(400).json({ success: false, message: 'Bill is already paid' });

    if (req.user.role !== 'admin' && bill.resident.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to pay this bill' });
    }

    const appliedLateFee = new Date() > new Date(bill.dueDate) ? bill.lateFee : 0;
    const finalAmount = bill.amount + appliedLateFee;

    const order = await getRazorpay().orders.create({
      amount: Math.round(finalAmount * 100),
      currency: 'INR',
      receipt: `bill_${bill._id.toString().slice(-8)}_${Date.now()}`,
    });

    bill.razorpayOrderId = order.id;
    await bill.save();

    res.status(200).json({
      success: true,
      order,
      key: getKeyId(),
      appliedLateFee,
      finalAmount,
    });
  } catch (err) {
    next(err);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    const { billId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    const bill = await Bill.findById(billId).populate('resident', 'fullName email');
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });
    if (bill.status === 'paid') return res.status(400).json({ success: false, message: 'Bill is already paid' });

    const expected = crypto
      .createHmac('sha256', getKeySecret())
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || expected !== razorpaySignature) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature' });
    }

    const lateFeeApplied = new Date() > new Date(bill.dueDate) ? bill.lateFee : 0;
    bill.status = 'paid';
    bill.lateFeeApplied = lateFeeApplied;
    bill.totalPaid = bill.amount + lateFeeApplied;
    bill.paymentMethod = 'razorpay';
    bill.transactionId = razorpayPaymentId;
    bill.paymentDate = new Date();
    await bill.save();

    if (bill.resident) sendPaymentReceiptEmail(bill.resident, bill);

    res.status(200).json({ success: true, message: 'Payment verified & receipt sent', bill });
  } catch (err) {
    next(err);
  }
};

export const markPaidOffline = async (req, res, next) => {
  try {
    const { method = 'cash' } = req.body;
    const bill = await Bill.findById(req.params.id).populate('resident', 'fullName email');
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });
    if (bill.status === 'paid') return res.status(400).json({ success: false, message: 'Bill is already paid' });

    const lateFeeApplied = new Date() > new Date(bill.dueDate) ? bill.lateFee : 0;
    bill.status = 'paid';
    bill.lateFeeApplied = lateFeeApplied;
    bill.totalPaid = bill.amount + lateFeeApplied;
    bill.paymentMethod = ['cash', 'upi'].includes(method) ? method : 'cash';
    bill.transactionId = `OFFLINE_${Date.now()}`;
    bill.paymentDate = new Date();
    await bill.save();

    if (bill.resident) sendPaymentReceiptEmail(bill.resident, bill);

    res.status(200).json({ success: true, message: 'Marked paid offline & receipt sent', bill });
  } catch (err) {
    next(err);
  }
};
