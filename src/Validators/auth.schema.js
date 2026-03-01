import Joi from "joi";

// Password regex
const passwordRegex = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

// =======================

export const signUpSchema = {
  body: Joi.object({
    fullName: Joi.string().min(3).max(100),

    email: Joi.string().email({
      tlds: {
        allow: ['com', 'net'],
      },
      maxDomainSegments: 2,
    }),

    password: Joi.string()
      .pattern(passwordRegex)
      .messages({
        'string.pattern.base':
          'Password must be minimum eight characters, include at least one uppercase letter and one number',
      }),

    confirmPassword: Joi.any()
      .valid(Joi.ref('password'))
      .messages({
        'any.only': 'Confirm password must match password',
      }),

    role: Joi.string().valid('patient', 'doctor'),

    licenseUploads: Joi.when('role', {
      is: 'doctor',
      then: Joi.array().items(Joi.string()).min(1).required(),
      otherwise: Joi.forbidden(),
    }),
  })
    .options({ presence: 'optional' }) // make keys optional by default
    .fork(['email', 'password', 'confirmPassword', 'role'], (schema) =>
      schema.required()
    ),
};

// =======================

export const signInSchema = {
  body: Joi.object({
    email: Joi.string().email({
      tlds: {
        allow: ['com', 'net'],
      },
      maxDomainSegments: 2,
    }),
    password: Joi.string()
      .pattern(passwordRegex)
      .messages({
        'string.pattern.base':
          'Password must be minimum eight characters, include at least one uppercase letter and one number',
      }),
  }).options({ presence: 'required' }),
};

// =======================

export const forgetPasswordSchema = {
  body: Joi.object({
    email: Joi.string().email({
      tlds: {
        allow: ['com', 'net'],
      },
      maxDomainSegments: 2,
    }),
  }).options({ presence: 'required' }),
};

// =======================

export const resetPasswordSchema = {
  body: Joi.object({
    email: Joi.string().email({
      tlds: {
        allow: ['com', 'net'],
      },
      maxDomainSegments: 2,
    }),
    password: Joi.string()
      .pattern(passwordRegex)
      .messages({
        'string.pattern.base':
          'Password must be minimum eight characters, include at least one uppercase letter and one number',
      }),
    confirmPassword: Joi.any()
      .valid(Joi.ref('password'))
      .messages({
        'any.only': 'Confirm password must match password',
      }),
    otp: Joi.number(),
  }).options({ presence: 'required' }),
};