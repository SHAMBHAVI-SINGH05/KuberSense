const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,      // creates a unique index: two users can't share an email
      lowercase: true,   // "Ann@X.com" and "ann@x.com" are the same account
      trim: true,
      maxlength: 254,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    // Only the bcrypt hash is stored, never the password itself.
    // select: false → normal queries never load it; login asks for it explicitly.
    passwordHash: { type: String, required: true, select: false },

    // The user's own choices. Anything not set here falls back to config/ (see settingsService).
    settings: {
      thresholds: {
        minReplicas: Number,
        maxCpuRequestCores: Number,
        maxMemoryRequestGiB: Number,
        maxTotalCpuCores: Number,
        maxTotalMemoryGiB: Number,
      },
      disabledRules: { type: [String], default: undefined },
      gate: { minScore: Number, blockCritical: Boolean, blockHigh: Boolean, maxMonthlyCost: Number },
      pricing: { cpuPerCoreHour: Number, memoryPerGiBHour: Number },
    },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Controls what a user looks like when sent as JSON to the browser.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.settings;     // has its own endpoint: /api/settings
    delete ret.passwordHash; // extra safety in case it was loaded
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
