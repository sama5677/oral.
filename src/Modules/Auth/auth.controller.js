import { Router } from "express";
import {  forgetPasswordService, refreshTokenService, resetPasswordService, signInService, signOutService, signUpService, verifyEmailService } from "./Services/auth.service.js";
import { errorHandler } from "../../Middleware/error-handler.middleware.js";
import { validationMiddleware } from "../../Middleware/validation.middleware.js";
import { forgetPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from "../../Validators/auth.schema.js";
import { requireDb } from "../../Middleware/db.middleware.js";
import upload from "../../config/multer.config.js";

const authController = Router()


// requireDb ensures DB is connected before hitting these handlers
// For multipart/form-data (e.g., license image upload), parse files before validation
const mapLicenseUploads = (req, res, next) => {
    try {
        let uploads = [];
        if (req.files && req.files.license && Array.isArray(req.files.license)) {
            uploads = req.files.license.map(f => `/uploads/${f.filename}`);
        } else if (req.file) {
            uploads = [`/uploads/${req.file.filename}`];
        }
        if (uploads.length) {
            req.body.licenseUploads = uploads;
        }
    } catch (e) {
        // proceed without license uploads if mapping fails; validation/service will handle
    }
    return next();
};

authController.post(
    '/signUp',
    requireDb,
    // accept one or more files under field name 'license'
    upload.fields([{ name: 'license', maxCount: 5 }]),
    mapLicenseUploads,
    errorHandler( validationMiddleware(signUpSchema) ),
    errorHandler( signUpService )
)

authController.post('/signIn', requireDb, errorHandler( validationMiddleware(signInSchema) ), errorHandler( signInService ))

authController.get('/verify/:emailToken', requireDb, errorHandler( verifyEmailService ))

authController.get('/refreshToken', requireDb, errorHandler( refreshTokenService ))

authController.get('/signOut', requireDb, errorHandler( signOutService ))

authController.patch('/forgetPassword', requireDb, errorHandler( validationMiddleware(forgetPasswordSchema) ), errorHandler( forgetPasswordService ))

authController.put('/resetPassword', requireDb, errorHandler( validationMiddleware(resetPasswordSchema) ), errorHandler( resetPasswordService ))


export default authController