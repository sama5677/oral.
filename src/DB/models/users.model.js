import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      trim: true,
      maxLength: [100, "Full name must be at most 100 characters long"],
    },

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

    licenseUploads: [
      {
        type: String,
      },
    ],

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

    consultationFee: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    otp: String,
  },
  {
    timestamps: true,
  }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;