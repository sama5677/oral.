import Joi from "joi";

// Report ID validation (MongoDB ObjectId)
export const reportIdSchema = {
  params: Joi.object({
    reportId: Joi.string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .required()
      .messages({
        'string.pattern.base': 'Report ID must be a valid MongoDB ObjectId',
        'any.required': 'Report ID is required',
      }),
  }),
};

// Report generation schema (for future use)
export const generateReportSchema = {
  body: Joi.object({
    scanId: Joi.string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .required()
      .messages({
        'string.pattern.base': 'Scan ID must be a valid MongoDB ObjectId',
        'any.required': 'Scan ID is required',
      }),
    reportType: Joi.string()
      .valid('scan', 'consultation', 'comprehensive')
      .default('scan'),
    includeImages: Joi.boolean().default(true),
    includeRecommendations: Joi.boolean().default(true),
  }),
};