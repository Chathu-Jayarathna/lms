import { Router } from 'express';
import { notificationController } from '../controllers/notificationController.js';
import { authenticateUser } from '../middlewares/auth.js';

export const notificationRouter = Router();

// Universal Notification Endpoints for all authenticated roles (Student, Instructor, Admin)
notificationRouter.get('/email-status', authenticateUser, notificationController.getEmailStatus);
notificationRouter.get('/preferences', authenticateUser, notificationController.getPreferences);
notificationRouter.patch('/preferences', authenticateUser, notificationController.updatePreferences);
notificationRouter.get('/', authenticateUser, notificationController.getNotifications);
notificationRouter.patch('/:id/read', authenticateUser, notificationController.markAsRead);
notificationRouter.patch('/:id/unread', authenticateUser, notificationController.markAsUnread);
notificationRouter.post('/read-all', authenticateUser, notificationController.markAllAsRead);
notificationRouter.delete('/:id', authenticateUser, notificationController.deleteNotification);

