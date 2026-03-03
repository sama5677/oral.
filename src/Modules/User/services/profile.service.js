import { compareSync, hashSync } from "bcryptjs";
import BlackListTokens from "../../../DB/models/black-list-tokens.model.js";
import User from "../../../DB/models/users.model.js";
import { decryption, encryption } from "../../../utils/encryption.utils.js";
import jwt from "jsonwebtoken";
import { emitter } from "../../../Services/send-email.service.js";

/* =========================
   Get Profile
========================= */
export const profileService = async (req, res) => {
  const { _id } = req.authUser;

  const user = await User.findById(_id).select("-password -__v");
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (user.phone) {
    user.phone = await decryption({
      cipher: user.phone,
      secretKey: process.env.ENCRYPTED_KEY,
    });
  }

  return res.status(200).json({
    message: "User found successfully",
    user,
  });
};

/* =========================
   Update Password
========================= */
export const updatePasswordService = async (req, res) => {
  const { _id } = req.authUser;
  const { oldPassword, newPassword, confirmNewPassword } = req.body;

  if (newPassword !== confirmNewPassword) {
    return res.status(409).json({
      message: "New password and confirm new password does not match",
    });
  }

  const user = await User.findById(_id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const isPasswordMatch = compareSync(oldPassword, user.password);
  if (!isPasswordMatch) {
    return res.status(400).json({ message: "Invalid password" });
  }

  const hashedPassword = hashSync(newPassword, +process.env.SALT);
  user.password = hashedPassword;
  await user.save();

  // revoke tokens
  await BlackListTokens.insertMany([
    req.authUser.token,
    req.refreshtoken,
  ]);

  return res.status(200).json({
    message: "Password updated successfully",
  });
};

/* =========================
   Update Profile
========================= */
export const updateProfileService = async (req, res) => {
  const { _id } = req.authUser;
  const {
    fullName,
    phone,
    specialization,
    medicalLicenseNumber,
    hospital,
    yearsOfExperience,
    bio,
    consultationFee,
    email,
  } = req.body;

  const user = await User.findById(_id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (fullName) user.fullName = fullName;
  if (specialization) user.specialization = specialization;
  if (medicalLicenseNumber) user.medicalLicenseNumber = medicalLicenseNumber;
  if (hospital) user.hospital = hospital;
  if (yearsOfExperience !== undefined)
    user.yearsOfExperience = yearsOfExperience;
  if (bio) user.bio = bio;
  if (consultationFee !== undefined)
    user.consultationFee = consultationFee;

  if (phone) {
    user.phone = await encryption({
      value: phone,
      secretKey: process.env.ENCRYPTED_KEY,
    });
  }

  if (email) {
    const isEmailExists = await User.findOne({ email });
    if (isEmailExists && isEmailExists._id.toString() !== _id.toString()) {
      return res.status(409).json({ message: "Email already exists" });
    }

    const token = jwt.sign(
      { email, userId: _id },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const encodedToken = encodeURIComponent(token);
    const confirmationLink = `${req.protocol}://${req.headers.host}/auth/verify/${encodedToken}`;

    console.info("[Profile] Email verification link:", confirmationLink);

    emitter.emit("sendEmail", {
      to: email,
      subject: "Verify your email",
      html: `<a href="${confirmationLink}">Click here to verify your email</a>`,
    });

    user.tempEmail = email;
    user.isEmailVerified = false;
  }

  await user.save();

  return res.status(200).json({
    message: "User profile updated successfully",
  });
};

/* =========================
   List Users
========================= */
export const listUsersService = async (req, res) => {
  const users = await User.find().select("-password -__v");

  if (!users.length) {
    return res.status(404).json({ message: "No users found" });
  }

  return res.status(200).json({
    message: "Users found successfully",
    users,
  });
};