import User from "../../../DB/models/users.model.js";
import bcrypt, { compareSync, hashSync } from "bcryptjs";
import {
  emitter,
} from "../../../Services/send-email.service.js";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import BlackListTokens from "../../../DB/models/black-list-tokens.model.js";
import { emailTemplate } from "../../../utils/emailtemplate.utils.js";

/* ========================= SIGN UP ========================= */
export const signUpService = async (req, res) => {
  const {
    email,
    password,
    confirmPassword,
    fullName,
    role,
    licenseUploads,
  } = req.body;

  // Prevent admin registration
  if (role === "admin") {
    return res.status(403).json({
      message:
        "Admin registration is not allowed. Admin accounts are configured separately.",
    });
  }

  if (password !== confirmPassword) {
    return res.status(409).json({ message: "Passwords do not match" });
  }

  const isEmailExists = await User.findOne({ email });
  if (isEmailExists) {
    return res.status(409).json({ message: "Email already exists" });
  }

  // Doctor must upload license
  if (role === "doctor" && (!licenseUploads || licenseUploads.length === 0)) {
    return res.status(400).json({
      message: "Doctors must provide at least one license upload",
    });
  }

  const hashedPassword = hashSync(password, +process.env.SALT);

  /* ================= EMAIL VERIFICATION ================= */
  const emailToken = jwt.sign({ email }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });

  const confirmEmailLink = `${req.protocol}://${req.headers.host}/auth/verify/${encodeURIComponent(
    emailToken
  )}`;

  const emailBody = emailTemplate({
    subject: "Verify your email",
    confirmEmailLink,
    message: "Please verify your email to activate your account.",
  });

  emitter.emit("sendEmail", {
    to: email,
    subject: "Verify your email",
    html: emailBody,
  });

  /* ================= CREATE USER ================= */
  const userPayload = {
    email,
    password: hashedPassword,
    role,
  };

  if (fullName) userPayload.fullName = fullName;
  if (role === "doctor") {
    userPayload.licenseUploads = licenseUploads;
  }

  const user = await User.create(userPayload);

  return res.status(201).json({
    message: "User created successfully",
    user,
  });
};

/* ========================= VERIFY EMAIL ========================= */
export const verifyEmailService = async (req, res) => {
  const { emailToken } = req.params;

  let decodedData;
  try {
    decodedData = jwt.verify(
      decodeURIComponent(emailToken),
      process.env.JWT_SECRET
    );
  } catch (err) {
    return res.status(401).json({
      message: "Invalid or expired verification token",
    });
  }

  const user = await User.findOneAndUpdate(
    { email: decodedData.email },
    { isEmailVerified: true },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.status(200).json({ message: "User verified", user });
};

/* ========================= SIGN IN ========================= */
export const signInService = async (req, res) => {
  const { email, password } = req.body;

  // Admin login
  if (
    email === process.env.ADMIN_EMAIL &&
    password === process.env.ADMIN_PASSWORD
  ) {
    const accessToken = jwt.sign(
      { role: "admin", email },
      process.env.JWT_SECRET_LOGIN,
      { expiresIn: "1h", jwtid: uuidv4() }
    );

    const refreshToken = jwt.sign(
      { role: "admin", email },
      process.env.JWT_SECRET_REFRESH,
      { expiresIn: "2d", jwtid: uuidv4() }
    );

    return res.status(200).json({
      message: "Admin logged in successfully",
      accessToken,
      refreshToken,
      role: "admin",
    });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ message: "Invalid email or password" });
  }

  const isPasswordMatch = compareSync(password, user.password);
  if (!isPasswordMatch) {
    return res.status(404).json({ message: "Invalid email or password" });
  }

  if (user.role === "doctor") {
    if (user.status === "pending") {
      return res.status(403).json({
        message: "Doctor account is pending approval",
      });
    }
    if (user.status === "rejected") {
      return res.status(403).json({
        message: "Doctor account has been rejected",
      });
    }
  }

  const accessToken = jwt.sign(
    { _id: user._id, email: user.email },
    process.env.JWT_SECRET_LOGIN,
    { expiresIn: "1h", jwtid: uuidv4() }
  );

  const refreshToken = jwt.sign(
    { _id: user._id, email: user.email },
    process.env.JWT_SECRET_REFRESH,
    { expiresIn: "2d", jwtid: uuidv4() }
  );

  return res.status(200).json({
    message: "User logged in successfully",
    accessToken,
    refreshToken,
  });
};

/* ========================= REFRESH TOKEN ========================= */
export const refreshTokenService = async (req, res) => {
  const { refreshtoken } = req.headers;

  const decodedData = jwt.verify(
    refreshtoken,
    process.env.JWT_SECRET_REFRESH
  );

  const isBlacklisted = await BlackListTokens.findOne({
    tokenId: decodedData.jti,
  });

  if (isBlacklisted) {
    return res.status(401).json({ message: "Token is blacklisted" });
  }

  const accessToken = jwt.sign(
    { _id: decodedData._id, email: decodedData.email },
    process.env.JWT_SECRET_LOGIN,
    { expiresIn: "1h", jwtid: uuidv4() }
  );

  return res.status(200).json({
    message: "Token refreshed successfully",
    accessToken,
  });
};

/* ========================= SIGN OUT ========================= */
export const signOutService = async (req, res) => {
  const { accesstoken, refreshtoken } = req.headers;

  const decodedAccess = jwt.verify(
    accesstoken,
    process.env.JWT_SECRET_LOGIN
  );

  const decodedRefresh = jwt.verify(
    refreshtoken,
    process.env.JWT_SECRET_REFRESH
  );

  await BlackListTokens.insertMany([
    { tokenId: decodedAccess.jti, expiryDate: decodedAccess.exp },
    { tokenId: decodedRefresh.jti, expiryDate: decodedRefresh.exp },
  ]);

  return res.status(200).json({ message: "User signed out successfully" });
};

/* ========================= FORGET PASSWORD ========================= */
export const forgetPasswordService = async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ message: "This email is not registered" });
  }

  const otp = Math.floor(Math.random() * 10000);

  emitter.emit("sendEmail", {
    to: user.email,
    subject: "Reset your password",
    html: `<p>Use this OTP ${otp} to reset your password</p>`,
  });

  const hashedOtp = hashSync(otp.toString(), +process.env.SALT);
  user.otp = hashedOtp;
  await user.save();

  return res.status(200).json({ message: "OTP sent successfully" });
};

/* ========================= RESET PASSWORD ========================= */
export const resetPasswordService = async (req, res) => {
  const { email, otp, password, confirmPassword } = req.body;

  if (password !== confirmPassword) {
    return res
      .status(409)
      .json({ message: "Password and confirm password does not match" });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ message: "This email is not registered" });
  }

  const isOtpMatch = compareSync(otp, user.otp);
  if (!isOtpMatch) {
    return res.status(401).json({ message: "Invalid OTP" });
  }

  const hashedPassword = hashSync(password, +process.env.SALT);

  await User.updateOne(
    { email },
    { password: hashedPassword, $unset: { otp: "" } }
  );

  return res.status(200).json({ message: "Password reset successfully" });
};