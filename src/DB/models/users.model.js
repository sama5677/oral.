import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    // ===== Basic Info =====
    fullName: {
      type: String,
      trim: true,
      maxLength: [100, "Full name must be at most 100 characters long"],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: [true, "Email is already taken"],
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: [true, "Password is required"],
    },

    phone: {
      type: String,
      default: null,
    },

    // ===== Doctor Info =====
    role: {
      type: String,
      enum: ["patient", "doctor"],
      default: "patient",
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    specialization: {
      type: String,
      default: null,
    },

    medicalLicenseNumber: {
      type: String,
      default: null,
      immutable: true, // read only – لا يتعدل
    },

    hospital: {
      type: String,
      default: null,
    },

    yearsOfExperience: {
      type: Number,
      min: 0,
      default: null,
    },

    bio: {
      type: String,
      maxLength: 500,
      default: null,
    },

    consultationFee: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },

    licenseUploads: [
      {
        type: String,
      },
    ],

    // ===== System Flags =====
    isDeleted: {
      type: Boolean,
      default: false,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    otp: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;