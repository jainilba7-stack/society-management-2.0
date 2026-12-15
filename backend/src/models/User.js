import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['admin', 'resident'], default: 'resident' },
    blockName: { type: String, default: 'Block A', trim: true },
    flatNumber: { type: String, default: '', uppercase: true, trim: true },
  },
  { timestamps: true }
);

userSchema.index(
  { blockName: 1, flatNumber: 1 },
  { unique: true, partialFilterExpression: { flatNumber: { $gt: '' } } }
);

export default mongoose.model('User', userSchema);
