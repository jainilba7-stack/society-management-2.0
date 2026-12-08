import mongoose from 'mongoose';

const maintenanceBillSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
    },
    year: {
      type: Number,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    lateFee: {
      type: Number,
      default: 100,
    },
    description: {
      type: String,
      default: 'Monthly Maintenance Charge',
    },
    targetBlocks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Block',
      },
    ],
    targetFlat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Flat',
      default: null,
    },
    flatNumber: {
      type: String,
      default: '',
    },
    billImageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
    },
  },
  { timestamps: true }
);

export default mongoose.model('MaintenanceBill', maintenanceBillSchema);
