import { Router } from 'express';
import { authenticationMiddleware } from '../../Middleware/authentication.middleware.js';
import { checkRole } from '../../Middleware/rbac.middleware.js';
import { 
  createSlotController,
  getAvailableSlotsController,
  getDoctorSlotsController,
  bookSlotController,
  cancelBookingController,
  getPatientBookingsController 
} from './booking.controller.js';
import { errorHandler } from '../../Middleware/error-handler.middleware.js';

const router = Router();

// Doctor: Create Slot
router.post('/slots', 
  authenticationMiddleware(), 
  checkRole(['doctor']), 
  errorHandler(createSlotController)
);

// Doctor: View All Their Slots
router.get('/my-slots', 
  authenticationMiddleware(), 
  checkRole(['doctor']), 
  errorHandler(getDoctorSlotsController)
);

// Public: Get Available Slots for Specific Doctor
router.get('/slots/available/:doctorId', 
  errorHandler(getAvailableSlotsController)
);

// Patient: Book Slot (FIRST-COME-FIRST-SERVED)
router.post('/book', 
  authenticationMiddleware(), 
  checkRole(['patient']), 
  errorHandler(bookSlotController)
);

// Patient: Cancel Booking
router.delete('/cancel/:slotId', 
  authenticationMiddleware(), 
  checkRole(['patient']), 
  errorHandler(cancelBookingController)
);

// Patient: Get My Bookings
router.get('/my-bookings', 
  authenticationMiddleware(), 
  checkRole(['patient']), 
  errorHandler(getPatientBookingsController)
);

export default router;
