import User from "../models/userModel.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import mongoose from "mongoose";
import validator from "validator";

export const userRegistration = async (req, res) => {
  const { name, email, password, password_confirmation, tc } = req.body;

  if (!(name && email && password && password_confirmation && tc)) {
    return res
      .status(400)
      .send({ status: "failed", message: "All fields are required!" });
  }

  if (!validator.isEmail(email)) {
    return res
      .status(400)
      .send({ status: "failed", message: "Please enter a valid email!" });
  }

  if (password !== password_confirmation) {
    return res.status(400).send({
      status: "failed",
      message: "Password & Confirm Password doesn't match!",
    });
  }

  try {
    const user = await User.findOne({ email: email });
    if (user) {
      return res
        .status(409)
        .send({ status: "failed", message: "Email already exists!" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashPassword = await bcrypt.hash(password, salt);
    const doc = new User({
      name: name,
      email: email,
      password: hashPassword,
      tc: tc,
    });
    const saved_user = await doc.save();

    // generate jwt token
    const token = jwt.sign(
      { userID: saved_user._id },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "5d" }
    );
    return res.status(201).send({
      status: "success",
      message: "Registration successful!",
      token: token,
    });
  } catch (err) {
    return res
      .status(500)
      .send({ status: "failed", message: "Unable to register!" });
  }
};

export const userLogin = async (req, res) => {
  const { email, password } = req.body;

  if (!(email && password)) {
    return res
      .status(400)
      .send({ status: "failed", message: "All fields are required!" });
  }

  try {
    const user = await User.findOne({ email: email });
    if (!user) {
      return res
        .status(404)
        .send({ status: "failed", message: "You are not a registered user!" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .send({ status: "failed", message: "Email or Password is not valid!" });
    }

    // generate jwt token
    const token = jwt.sign({ userID: user._id }, process.env.JWT_SECRET_KEY, {
      expiresIn: "5d",
    });
    return res.send({
      status: "success",
      message: "Login successful!",
      token: token,
    });
  } catch (err) {
    return res
      .status(500)
      .send({ status: "failed", message: "Unable to login!" });
  }
};

export const changeUserPassword = async (req, res) => {
  const { password, password_confirmation } = req.body;

  if (!(password && password_confirmation)) {
    return res
      .status(400)
      .send({ status: "failed", message: "All fields are required!" });
  }

  if (password !== password_confirmation) {
    return res.status(400).send({
      status: "failed",
      message: "New Password & New Confirm Password doesn't match!",
    });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const newHashPassword = await bcrypt.hash(password, salt);
    await User.findByIdAndUpdate(req.user._id, {
      $set: { password: newHashPassword },
    });
    return res.send({
      status: "success",
      message: "Password changed successfully!",
    });
  } catch (err) {
    return res
      .status(500)
      .send({ status: "failed", message: "Unable to change password!" });
  }
};

export const loggedUser = async (req, res) => {
  res.send({ user: req.user });
};

export const sendUserPasswordResetEmail = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res
      .status(400)
      .send({ status: "failed", message: "Email field is required!" });
  }

  if (!validator.isEmail(email)) {
    return res
      .status(400)
      .send({ status: "failed", message: "Please enter a valid email!" });
  }

  try {
    const user = await User.findOne({ email: email });
    if (!user) {
      return res
        .status(404)
        .send({ status: "failed", message: "Email doesn't exist!" });
    }

    const secret = user._id + process.env.JWT_SECRET_KEY;
    const token = jwt.sign({ userID: user._id }, secret, {
      expiresIn: "15m",
    });
    const link = `http://localhost:3000/api/user/reset/${user._id}/${token}`; // /api/user/reset/:id/:token (in frontend)
    const msg = {
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: "Password Reset Link",
      html: `<div><h2>Click on the link below to reset your password.</h2><div>${link}</div><br/><div>This link is valid for 15 minutes only.</div></div>`,
    };

    await nodemailer
      .createTransport({
        service: "gmail",
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
        port: process.env.EMAIL_PORT,
        host: process.env.EMAIL_HOST,
      })
      .sendMail(msg);

    return res.send({
      status: "success",
      message:
        "Email with Password Reset Link sent successfully! Please check your Email!",
    });
  } catch (err) {
    return res.status(500).send({
      status: "failed",
      message:
        "Error occurred while sending you an Email. Please try again later!",
    });
  }
};

export const userPasswordReset = async (req, res) => {
  const { password, password_confirmation } = req.body;
  const { id, token } = req.params;

  // Reject malformed user IDs before querying the database
  if (!mongoose.isValidObjectId(id)) {
    return res
      .status(400)
      .send({ status: "failed", message: "Invalid password reset link!" });
  }

  try {
    const user = await User.findById(id);
    if (!user) {
      return res
        .status(404)
        .send({ status: "failed", message: "Invalid password reset link!" });
    }

    const new_secret = user._id + process.env.JWT_SECRET_KEY;
    try {
      jwt.verify(token, new_secret);
    } catch (err) {
      return res
        .status(401)
        .send({ status: "failed", message: "Invalid or expired token!" });
    }

    if (!(password && password_confirmation)) {
      return res
        .status(400)
        .send({ status: "failed", message: "All fields are required!" });
    }

    if (password !== password_confirmation) {
      return res.status(400).send({
        status: "failed",
        message: "Password & Confirm Password doesn't match!",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const newHashPassword = await bcrypt.hash(password, salt);
    await User.findByIdAndUpdate(user._id, {
      $set: { password: newHashPassword },
    });
    return res.send({
      status: "success",
      message: "Password reset successfully!",
    });
  } catch (err) {
    return res
      .status(500)
      .send({ status: "failed", message: "Unable to reset password!" });
  }
};
