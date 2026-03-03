import Joi from "joi";

/* =========================
   Password Regex
========================= */
const passwordRegex = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

/* =========================
   Update Password Schema
========================= */
export const updatePasswordSchema = {
  body: Joi.object({
    oldPassword: Joi.string()
      .pattern(passwordRegex)
      .messages({
        "string.pattern.base":
          "Password must be at least 8 characters long, contain at least one uppercase letter and one number",
      }),

    newPassword: Joi.string()
      .pattern(passwordRegex)
      .messages({
        "string.pattern.base":
          "Password must be at least 8 characters long, contain at least one uppercase letter and one number",
      }),

    confirmNewPassword: Joi.string()
      .valid(Joi.ref("newPassword"))
      .messages({
        "any.only": "Confirm password must match new password",
      }),
  }).options({ presence: "required" }),
};

/* =========================
   Update Profile Schema
========================= */
export const updateProfileSchema = {
  body: Joi.object({
    fullName: Joi.string().max(100).messages({
      "string.max": "Full name must be at most 100 characters long",
    }),

    phone: Joi.string(),

    specialization: Joi.string(),

    medicalLicenseNumber: Joi.string(),

    hospital: Joi.string(),

    yearsOfExperience: Joi.number().min(0).messages({
      "number.min": "Years of experience must be a positive number",
    }),

    bio: Joi.string().max(500).messages({
      "string.max": "Bio must be at most 500 characters long",
    }),

    consultationFee: Joi.number().min(0),

    email: Joi.string().email({
      tlds: { allow: ["com", "net"] },
      maxDomainSegments: 2,
    }),
  }).options({ presence: "optional" }),
};