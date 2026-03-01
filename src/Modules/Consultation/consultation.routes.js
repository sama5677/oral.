import { Router } from 'express';
import express from 'express';
import { authenticationMiddleware } from '../../Middleware/authentication.middleware.js';
import { checkRole } from '../../Middleware/rbac.middleware.js';
import { errorHandler } from '../../Middleware/error-handler.middleware.js';
import {
  setConsultationFeeController,
  initiateConsultationController,
  getPatientConsultationsController,
  getDoctorConsultationsController,
  getActiveConsultationController,
} from './consultation.controller.js';
import { consultationWebhookController } from './webhook.controller.js';

const router = Router();

// Stripe Webhook (must be before express.json() middleware)
// This route needs raw body for signature verification
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  consultationWebhookController
);

// Doctor: Set/Update consultation fee
router.put(
  '/fee',
  authenticationMiddleware(),
  checkRole(['doctor']),
  errorHandler(setConsultationFeeController)
);

// Patient: Initiate paid chat consultation
router.post(
  '/initiate',
  authenticationMiddleware(),
  checkRole(['patient']),
  errorHandler(initiateConsultationController)
);

// Patient: Get my consultations
router.get(
  '/my-consultations',
  authenticationMiddleware(),
  checkRole(['patient']),
  errorHandler(getPatientConsultationsController)
);

// Doctor: Get my consultations
router.get(
  '/doctor-consultations',
  authenticationMiddleware(),
  checkRole(['doctor']),
  errorHandler(getDoctorConsultationsController)
);

// Patient: Get active consultation with specific doctor
router.get(
  '/active/:doctorId',
  authenticationMiddleware(),
  checkRole(['patient']),
  errorHandler(getActiveConsultationController)
);

export default router;

