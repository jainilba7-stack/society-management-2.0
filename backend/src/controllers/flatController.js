import mongoose from 'mongoose';
import Flat from '../models/Flat.js';
import Block from '../models/Block.js';
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';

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

export const getAllFlats = async (req, res, next) => {
  try {
    const { blockId, block, occupancyStatus, search } = req.query;
    const query = {};
    const inputBlock = blockId || block;

    if ((req.user.role === 'secretary' || req.user.role === 'resident') && req.user.block) {
      query.block = req.user.block;
    } else if (inputBlock) {
      const resolved = await resolveBlock(inputBlock);
      if (resolved) query.block = resolved._id;
    }

    if (occupancyStatus) {
      query.occupancyStatus = occupancyStatus;
    }

    if (search) {
      query.$or = [
        { flatNumber: { $regex: search, $options: 'i' } },
        { ownerName: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { electricityConsumerNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const flats = await Flat.find(query)
      .populate('block', 'name')
      .populate('resident', 'fullName email phone')
      .sort('flatNumber');

    res.status(200).json({ success: true, count: flats.length, flats });
  } catch (error) {
    next(error);
  }
};

export const createFlat = async (req, res, next) => {
  try {
    const {
      flatNumber,
      blockId,
      block,
      ownerName,
      phone,
      email,
      familyMembers,
      occupancyStatus,
      utilityProvider,
      electricityConsumerNumber,
    } = req.body;
    const inputBlock = blockId || block || (req.user.role === 'secretary' ? req.user.block?.toString() : '');

    if (!inputBlock) {
      return res.status(400).json({ success: false, message: 'Please specify the block (e.g. A or Block A)' });
    }

    const resolvedBlock = await resolveBlock(inputBlock);
    if (!resolvedBlock) {
      return res.status(404).json({ success: false, message: `Block '${inputBlock}' not found in society` });
    }

    if (req.user.role === 'secretary' && req.user.block && req.user.block.toString() !== resolvedBlock._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: Cannot create flat in another block' });
    }

    const existing = await Flat.findOne({
      flatNumber: { $regex: new RegExp(`^${flatNumber.trim()}$`, 'i') },
      block: resolvedBlock._id,
    });
    if (existing) {
      return res.status(400).json({ success: false, message: `Flat ${flatNumber} already exists in ${resolvedBlock.name}` });
    }

    const flat = await Flat.create({
      flatNumber: flatNumber.toUpperCase().trim(),
      block: resolvedBlock._id,
      ownerName: ownerName || '',
      phone: phone || '',
      email: email || '',
      familyMembers: familyMembers || 1,
      occupancyStatus: occupancyStatus || 'occupied',
      utilityProvider: utilityProvider || 'Torrent Power',
      electricityConsumerNumber: electricityConsumerNumber ? electricityConsumerNumber.trim() : '',
    });

    await ActivityLog.create({
      action: 'Created Flat',
      user: req.user._id,
      userRole: req.user.role,
      details: `Created flat ${flatNumber} in ${resolvedBlock.name}`,
    });

    res.status(201).json({ success: true, message: 'Flat created successfully', flat });
  } catch (error) {
    next(error);
  }
};

export const updateFlat = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      ownerName,
      phone,
      email,
      familyMembers,
      occupancyStatus,
      maintenanceStatus,
      residentId,
      utilityProvider,
      electricityConsumerNumber,
    } = req.body;

    const flat = await Flat.findById(id).populate('block');
    if (!flat) {
      return res.status(404).json({ success: false, message: 'Flat not found' });
    }

    if (req.user.role === 'secretary' && req.user.block && req.user.block.toString() !== flat.block._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: Cannot edit flat in another block' });
    }

    if (ownerName !== undefined) flat.ownerName = ownerName;
    if (phone !== undefined) flat.phone = phone;
    if (email !== undefined) flat.email = email;
    if (familyMembers !== undefined) flat.familyMembers = familyMembers;
    if (occupancyStatus !== undefined) flat.occupancyStatus = occupancyStatus;
    if (maintenanceStatus !== undefined) flat.maintenanceStatus = maintenanceStatus;
    if (utilityProvider !== undefined) flat.utilityProvider = utilityProvider;
    if (electricityConsumerNumber !== undefined) flat.electricityConsumerNumber = electricityConsumerNumber.trim();

    if (residentId) {
      const user = await User.findById(residentId);
      if (user) {
        flat.resident = user._id;
        user.flat = flat._id;
        user.flatNumber = flat.flatNumber;
        user.block = flat.block._id;
        await user.save();
      }
    }

    await flat.save();
    res.status(200).json({ success: true, message: 'Flat updated successfully', flat });
  } catch (error) {
    next(error);
  }
};

export const updateMyUtility = async (req, res, next) => {
  try {
    const { utilityProvider, electricityConsumerNumber } = req.body;

    let flat = null;
    if (req.user.flat) {
      flat = await Flat.findById(req.user.flat);
    } else if (req.user.flatNumber) {
      flat = await Flat.findOne({ flatNumber: req.user.flatNumber.toUpperCase() });
    }

    if (!flat) {
      return res.status(404).json({ success: false, message: 'No flat is currently linked to your account' });
    }

    if (utilityProvider) flat.utilityProvider = utilityProvider;
    if (electricityConsumerNumber !== undefined) flat.electricityConsumerNumber = electricityConsumerNumber.trim();
    await flat.save();

    res.status(200).json({
      success: true,
      message: `Updated utility details for Flat ${flat.flatNumber}`,
      flat,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteFlat = async (req, res, next) => {
  try {
    const { id } = req.params;
    const flat = await Flat.findById(id);
    if (!flat) {
      return res.status(404).json({ success: false, message: 'Flat not found' });
    }

    await Flat.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: 'Flat removed successfully' });
  } catch (error) {
    next(error);
  }
};

export const vacateFlat = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    let flatDoc = null;

    if (user.flat) {
      flatDoc = await Flat.findById(user.flat);
    } else if (user.flatNumber) {
      flatDoc = await Flat.findOne({ flatNumber: user.flatNumber.toUpperCase() });
    }

    const oldFlatNumber = user.flatNumber || (flatDoc ? flatDoc.flatNumber : '');

    if (flatDoc) {
      flatDoc.resident = null;
      flatDoc.ownerName = '';
      flatDoc.phone = '';
      flatDoc.email = '';
      flatDoc.occupancyStatus = 'vacant';
      await flatDoc.save();
    }

    user.flat = null;
    user.flatNumber = '';
    await user.save();

    await ActivityLog.create({
      action: 'Vacated / Sold Flat',
      user: user._id,
      userRole: user.role,
      details: `${user.fullName} vacated/sold Flat ${oldFlatNumber || 'N/A'}. Flat is now available for new owner registration.`,
    });

    res.status(200).json({
      success: true,
      message: `Flat ${oldFlatNumber || ''} has been successfully released and marked as vacant.`,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        block: user.block,
        flatNumber: '',
      },
    });
  } catch (error) {
    next(error);
  }
};
