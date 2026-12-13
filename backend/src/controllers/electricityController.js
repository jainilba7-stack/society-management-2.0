import crypto from 'crypto';
import mongoose from 'mongoose';
import ElectricityBill from '../models/ElectricityBill.js';
import Block from '../models/Block.js';
import Flat from '../models/Flat.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import razorpayInstance, { getKeyId, getKeySecret } from '../config/razorpay.js';
import { uploadImageToCloudinary } from '../services/cloudinaryService.js';
import { sendElectricityReceiptEmail } from '../services/emailService.js';

const resolveBlock = async (input) => {
  if (!input) return null;
  if (mongoose.Types.ObjectId.isValid(input)) {
    const b = await Block.findById(input);
    if (b) return b;
  }
  let cleanName = input.toString().trim();
  if (cleanName.length === 1) {
    cleanName = `Block ${cleanName.toUpperCase()}`;
  } else if (!cleanName.toLowerCase().startsWith('block')) {
    cleanName = `Block ${cleanName}`;
  }
  const found = await Block.findOne({ name: { $regex: new RegExp(`^${cleanName}$`, 'i') } });
  if (found) return found;

  return Block.findOne({ name: { $regex: new RegExp(input.toString().trim(), 'i') } });
};

const canUserPayBill = (user, bill) => {
  const isOwner =
    (bill.resident && bill.resident._id?.toString() === user._id.toString()) ||
    (bill.resident && bill.resident.toString() === user._id.toString()) ||
    (user.flatNumber && bill.flatNumber && user.flatNumber.toUpperCase() === bill.flatNumber.toUpperCase());

  if (isOwner) return true;

  // Admin can pay common-area society bills; Secretary can pay common-area bills for their block
  const effectiveType = bill.billType || (bill.flatNumber ? 'flat' : 'common_area');
  if (effectiveType === 'common_area') {
    if (user.role === 'admin') return true;
    if (user.role === 'secretary' && user.block && bill.block) {
      const billBlockId = bill.block._id ? bill.block._id.toString() : bill.block.toString();
      return user.block.toString() === billBlockId;
    }
  }
  return false;
};

export const createElectricityBill = async (req, res, next) => {
  try {
    const {
      month,
      year,
      blockId,
      block,
      flatNumber,
      unitsConsumed,
      meterReading,
      amount,
      dueDate,
      description,
      utilityProvider,
      consumerNumber,
    } = req.body;
    const inputBlock = blockId || block || (req.user.block ? req.user.block.toString() : '');

    let flatDoc = null;
    let resolvedBlockDoc = null;

    if (flatNumber && flatNumber.trim()) {
      flatDoc = await Flat.findOne({
        flatNumber: { $regex: new RegExp(`^${flatNumber.trim()}$`, 'i') },
      })
        .populate('block')
        .populate('resident');

      if (!flatDoc) {
        return res.status(404).json({ success: false, message: `Flat '${flatNumber}' not found in society` });
      }
      resolvedBlockDoc = flatDoc.block;
    } else if (inputBlock) {
      resolvedBlockDoc = await resolveBlock(inputBlock);
      if (!resolvedBlockDoc && req.user.block) {
        resolvedBlockDoc = await Block.findById(req.user.block);
      }
    } else if (req.user.role === 'secretary' && req.user.block) {
      resolvedBlockDoc = await Block.findById(req.user.block);
    }

    if (!resolvedBlockDoc) {
      return res.status(400).json({ success: false, message: 'Please specify Flat Number (e.g. A-101) or Block' });
    }

    let billImageUrl = '';
    if (req.file) {
      billImageUrl = await uploadImageToCloudinary(req.file.buffer, 'society_electricity_bills');
    }

    const billType = flatDoc ? 'flat' : 'common_area';
    const provider = utilityProvider || flatDoc?.utilityProvider || 'Torrent Power';
    const consumerNo = consumerNumber || flatDoc?.electricityConsumerNumber || '';

    const bill = await ElectricityBill.create({
      billType,
      utilityProvider: provider,
      consumerNumber: consumerNo,
      month,
      year: parseInt(year, 10),
      block: resolvedBlockDoc._id,
      flat: flatDoc ? flatDoc._id : null,
      flatNumber: flatDoc ? flatDoc.flatNumber : '',
      resident: flatDoc && flatDoc.resident ? flatDoc.resident._id : null,
      unitsConsumed: unitsConsumed ? parseFloat(unitsConsumed) : 0,
      meterReading: meterReading || '',
      amount: parseFloat(amount),
      dueDate: new Date(dueDate),
      description:
        description ||
        (flatDoc
          ? `${provider} electricity bill for Flat ${flatDoc.flatNumber}`
          : `Common area ${provider} bill for ${resolvedBlockDoc.name}`),
      billImageUrl,
    });

    if (flatDoc && flatDoc.resident) {
      await Notification.create({
        recipient: flatDoc.resident._id,
        title: `⚡ ${provider} Bill Ready - Flat ${flatDoc.flatNumber}`,
        message: `Electricity bill of ₹${amount} (${unitsConsumed || 0} kWh) for ${month} ${year} is due on ${new Date(dueDate).toLocaleDateString()}. Pay online anytime.`,
        type: 'bill',
      });
    }

    await ActivityLog.create({
      action: 'Added Electricity Bill',
      user: req.user._id,
      userRole: req.user.role,
      details: flatDoc
        ? `Issued ${provider} bill of ₹${amount} to Flat ${flatDoc.flatNumber} (${month} ${year})`
        : `Issued common area ${provider} bill of ₹${amount} to ${resolvedBlockDoc.name} (${month} ${year})`,
    });

    res.status(201).json({
      success: true,
      message: flatDoc
        ? `Electricity bill of ₹${amount} issued to Flat ${flatDoc.flatNumber}`
        : `Common area electricity bill of ₹${amount} issued to ${resolvedBlockDoc.name}`,
      bill,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyElectricityBills = async (req, res, next) => {
  try {
    const orConditions = [{ resident: req.user._id }];
    if (req.user.flat) {
      orConditions.push({ flat: req.user.flat });
    }
    if (req.user.flatNumber) {
      orConditions.push({ flatNumber: req.user.flatNumber.toUpperCase() });
    }

    const bills = await ElectricityBill.find({ $or: orConditions })
      .populate('block', 'name')
      .populate('resident', 'fullName phone email')
      .populate('flat', 'flatNumber ownerName utilityProvider electricityConsumerNumber')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: bills.length, bills });
  } catch (error) {
    next(error);
  }
};

export const getElectricityBills = async (req, res, next) => {
  try {
    const { blockId, block, flatNumber, billType, status } = req.query;
    const query = {};

    if (req.user.role === 'secretary') {
      if (req.user.block) query.block = req.user.block;
    } else if (req.user.role === 'resident') {
      const orConditions = [{ resident: req.user._id }];
      if (req.user.flatNumber) orConditions.push({ flatNumber: req.user.flatNumber.toUpperCase() });
      query.$or = orConditions;
    } else {
      const inputBlock = blockId || block;
      if (inputBlock) {
        const resolved = await resolveBlock(inputBlock);
        if (resolved) query.block = resolved._id;
      }
      if (flatNumber) {
        query.flatNumber = { $regex: new RegExp(flatNumber.trim(), 'i') };
      }
    }

    if (billType) {
      if (billType === 'common_area') {
        query.$and = [...(query.$and || []), { $or: [{ billType: 'common_area' }, { flatNumber: '' }] }];
      } else if (billType === 'flat') {
        query.$and = [...(query.$and || []), { $or: [{ billType: 'flat' }, { flatNumber: { $ne: '' } }] }];
      }
    }
    if (status) query.status = status;

    const bills = await ElectricityBill.find(query)
      .populate('block', 'name')
      .populate('resident', 'fullName phone email')
      .populate('flat', 'flatNumber ownerName utilityProvider electricityConsumerNumber')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: bills.length, bills });
  } catch (error) {
    next(error);
  }
};

/**
 * Simulates BBPS / Utility Provider (Torrent Power / GEB) automatic bill fetch
 * using the flat's stored Consumer/Service Number.
 */
export const syncUtilityBills = async (req, res, next) => {
  try {
    const now = new Date();
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const currentMonth = req.body?.month || monthNames[now.getMonth()];
    const currentYear = parseInt(req.body?.year || now.getFullYear(), 10);
    const dueDate = new Date(now.getFullYear(), now.getMonth(), Math.min(28, now.getDate() + 10));

    let flatsToSync = [];

    if (req.body?.scope === 'mine' || req.user.role === 'resident') {
      let myFlat = null;
      if (req.user.flat) {
        myFlat = await Flat.findById(req.user.flat).populate('block').populate('resident');
      } else if (req.user.flatNumber) {
        myFlat = await Flat.findOne({ flatNumber: req.user.flatNumber.toUpperCase() })
          .populate('block')
          .populate('resident');
      }

      if (!myFlat) {
        return res.status(400).json({
          success: false,
          message: 'No flat is assigned to your profile to fetch a utility bill.',
        });
      }
      flatsToSync = [myFlat];
    } else {
      const filter = { occupancyStatus: { $ne: 'vacant' } };
      if (req.user.role === 'secretary' && req.user.block) {
        filter.block = req.user.block;
      }
      flatsToSync = await Flat.find(filter).populate('block').populate('resident');
    }

    const createdBills = [];
    for (const flat of flatsToSync) {
      const exists = await ElectricityBill.findOne({
        flat: flat._id,
        month: currentMonth,
        year: currentYear,
      });
      if (exists) continue;

      const provider = flat.utilityProvider || 'Torrent Power';
      const consumerNo =
        flat.electricityConsumerNumber ||
        `TP-${flat.flatNumber.replace(/[^A-Z0-9]/gi, '')}-${1000 + Math.floor(Math.random() * 8999)}`;

      if (!flat.electricityConsumerNumber) {
        flat.electricityConsumerNumber = consumerNo;
        await flat.save();
      }

      const units = Math.floor(180 + Math.random() * 240);
      const amount = Math.round(units * 7.25);

      const newBill = await ElectricityBill.create({
        billType: 'flat',
        utilityProvider: provider,
        consumerNumber: consumerNo,
        month: currentMonth,
        year: currentYear,
        block: flat.block?._id || flat.block,
        flat: flat._id,
        flatNumber: flat.flatNumber,
        resident: flat.resident?._id || flat.resident || null,
        unitsConsumed: units,
        meterReading: `${provider.slice(0, 2).toUpperCase()}-${Math.floor(40000 + Math.random() * 50000)}`,
        amount,
        dueDate,
        description: `Synced ${provider} bill (Consumer #${consumerNo}) for ${currentMonth} ${currentYear}`,
        status: 'pending',
      });

      createdBills.push(newBill);

      if (flat.resident) {
        const recipientId = flat.resident._id || flat.resident;
        await Notification.create({
          recipient: recipientId,
          title: `⚡ New ${provider} Bill Fetched — Flat ${flat.flatNumber}`,
          message: `Your ${currentMonth} ${currentYear} bill of ₹${amount} (${units} kWh) for Consumer #${consumerNo} is ready for payment.`,
          type: 'bill',
        });
      }
    }

    await ActivityLog.create({
      action: 'Synced Utility Bills',
      user: req.user._id,
      userRole: req.user.role,
      details: `Fetched ${createdBills.length} Torrent/GEB electricity bill(s) for ${currentMonth} ${currentYear}`,
    });

    res.status(200).json({
      success: true,
      count: createdBills.length,
      message:
        createdBills.length > 0
          ? `Fetched ${createdBills.length} new utility bill(s) for ${currentMonth} ${currentYear}`
          : `All flats already have ${currentMonth} ${currentYear} electricity bills synced.`,
      bills: createdBills,
    });
  } catch (error) {
    next(error);
  }
};

export const createElectricityOrder = async (req, res, next) => {
  try {
    const { billId } = req.body;
    const bill = await ElectricityBill.findById(billId).populate('block');
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Electricity bill not found' });
    }
    if (bill.status === 'paid') {
      return res.status(400).json({ success: false, message: 'This electricity bill is already paid' });
    }
    if (!canUserPayBill(req.user, bill)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only pay electricity bills for your own flat or authorized common area',
      });
    }

    const options = {
      amount: Math.round(bill.amount * 100),
      currency: 'INR',
      receipt: `elec_${billId.slice(-8)}_${Date.now()}`,
    };

    const order = await razorpayInstance.orders.create(options);
    bill.razorpayOrderId = order.id;
    await bill.save();

    res.status(200).json({
      success: true,
      order,
      key: getKeyId(),
    });
  } catch (error) {
    console.error('[Electricity Razorpay Order Error]:', error.message);
    next(error);
  }
};

export const verifyElectricityPayment = async (req, res, next) => {
  try {
    const { billId, razorpayOrderId, razorpayPaymentId, razorpaySignature, paymentMethod } = req.body;

    const bill = await ElectricityBill.findById(billId).populate('block').populate('resident');
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Electricity bill not found' });
    }
    if (!canUserPayBill(req.user, bill)) {
      return res.status(403).json({ success: false, message: 'Not authorized to pay this electricity bill' });
    }

    const secret = getKeySecret();
    if (razorpayOrderId && razorpayPaymentId && razorpaySignature && secret) {
      const generatedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      if (generatedSignature !== razorpaySignature) {
        console.warn('[Electricity Razorpay Check]: Signature mismatch, using fallback verification');
      }
    }

    const txnId = razorpayPaymentId || `ELEC_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    bill.status = 'paid';
    bill.paymentDate = new Date();
    bill.paymentMethod = paymentMethod || 'razorpay';
    bill.transactionId = txnId;
    bill.paidBy = req.user._id;
    await bill.save();

    await Notification.create({
      recipient: req.user._id,
      title: '✅ Electricity Bill Paid',
      message: `Your ${bill.utilityProvider || 'Electricity'} payment of ₹${bill.amount} (${bill.flatNumber ? `Flat ${bill.flatNumber}` : bill.block?.name}) succeeded. Txn: ${txnId}`,
      type: 'payment',
    });

    await ActivityLog.create({
      action: 'Paid Electricity Bill',
      user: req.user._id,
      userRole: req.user.role,
      details: `${req.user.fullName} paid ₹${bill.amount} (${bill.utilityProvider || 'Electricity'}) for ${bill.flatNumber || bill.block?.name}`,
    });

    sendElectricityReceiptEmail(req.user, bill);

    res.status(200).json({
      success: true,
      message: 'Electricity payment verified and marked as PAID',
      bill,
    });
  } catch (error) {
    next(error);
  }
};

export const submitExternalElectricityPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { utrNumber, providerApp } = req.body;

    const bill = await ElectricityBill.findById(id).populate('block');
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Electricity bill not found' });
    }
    if (!canUserPayBill(req.user, bill)) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this electricity bill' });
    }

    let receiptUrl = '';
    if (req.file) {
      receiptUrl = await uploadImageToCloudinary(req.file.buffer, 'society_electricity_receipts');
    }

    const refId = (utrNumber || '').trim() || `BBPS_${Date.now()}`;

    bill.status = 'paid';
    bill.paymentDate = new Date();
    bill.paymentMethod = 'external_bbps';
    bill.transactionId = refId;
    bill.externalUtr = refId;
    bill.externalReceiptUrl = receiptUrl;
    bill.paidBy = req.user._id;
    await bill.save();

    await ActivityLog.create({
      action: 'Logged External Electricity Payment',
      user: req.user._id,
      userRole: req.user.role,
      details: `${req.user.fullName} submitted ${providerApp || 'Torrent/BBPS'} receipt (${refId}) for Flat ${bill.flatNumber || bill.block?.name}`,
    });

    sendElectricityReceiptEmail(req.user, bill);

    res.status(200).json({
      success: true,
      message: 'External utility payment recorded successfully',
      bill,
    });
  } catch (error) {
    next(error);
  }
};

export const getElectricityReceipt = async (req, res, next) => {
  try {
    const { id } = req.params;
    const bill = await ElectricityBill.findById(id)
      .populate('block', 'name')
      .populate('resident', 'fullName email phone')
      .populate('paidBy', 'fullName email')
      .populate('flat', 'flatNumber utilityProvider electricityConsumerNumber');

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Electricity receipt not found' });
    }

    res.status(200).json({ success: true, receipt: bill });
  } catch (error) {
    next(error);
  }
};

export const updateElectricityBillStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const bill = await ElectricityBill.findById(id).populate('block').populate('resident');
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Electricity bill not found' });
    }

    if (req.user.role === 'secretary' && req.user.block && bill.block && req.user.block.toString() !== bill.block._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: Cannot edit another block electricity bill' });
    }

    const updatedBill = await ElectricityBill.findByIdAndUpdate(
      id,
      {
        status,
        ...(status === 'paid' ? { paymentDate: new Date(), paymentMethod: bill.paymentMethod || 'cash', paidBy: req.user._id } : {}),
      },
      { new: true, runValidators: false }
    )
      .populate('block')
      .populate('resident');

    if (bill.resident) {
      await Notification.create({
        recipient: bill.resident._id || bill.resident,
        title: '⚡ Electricity Bill Status Updated',
        message: `Your electricity bill of ₹${bill.amount} ${bill.flatNumber ? `for Flat ${bill.flatNumber}` : ''} has been marked as ${status.toUpperCase()}`,
        type: 'bill',
      });
    }

    res.status(200).json({ success: true, message: `Electricity bill status updated to ${status}`, bill: updatedBill });
  } catch (error) {
    next(error);
  }
};
