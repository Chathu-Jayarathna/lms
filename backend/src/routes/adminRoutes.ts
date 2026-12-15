import { Router, Request, Response } from 'express';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { Role } from '@prisma/client';
import { ApiResponse } from '../utils/apiResponse.js';
import { dashboardController } from '../controllers/dashboardController.js';
import { reportController } from '../controllers/reportController.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { adminUserController } from '../controllers/adminUserController.js';
import { adminOrganizationController } from '../controllers/adminOrganizationController.js';
import { competencyController } from '../controllers/competencyController.js';
import { programmeEnrollmentController } from '../controllers/programmeEnrollmentController.js';
import { adminRejectProgrammeEnrollmentSchema } from '../validations/programmeValidation.js';
import { validate } from '../middlewares/validate.js';
import { createCompetencySchema, updateCompetencySchema } from '../validations/competencyValidation.js';
import { analyticsQueryFilterSchema } from '../validations/reportValidation.js';
import {
  adminUserFilterSchema,
  adminCreateUserSchema,
  adminUpdateStatusSchema,
  adminUpdateRoleSchema,
  adminTrainerApprovalSchema,
  adminAssignDepartmentSchema,
  adminBulkUserActionSchema,
  adminUpdateEnrollmentStatusSchema,
  adminResetPasswordSchema,
  adminRenameCourseCategorySchema,
} from '../validations/adminUserValidation.js';
import {
  updateOrganizationSchema,
  createDepartmentSchema,
  updateDepartmentSchema,
  createCohortSchema,
  updateCohortSchema,
  cohortMembersAssignSchema,
  programmeTrainerAssignSchema,
} from '../validations/organizationValidation.js';

export const adminRouter = Router();

// Protect all admin routes with authentication and server-side role check
adminRouter.use(authenticateUser);
adminRouter.use(requireRole(Role.ADMIN));

adminRouter.get('/overview', (req: Request, res: Response) => {
  ApiResponse.success(res, {
    message: 'Welcome to the Administrator Management Portal',
    adminId: req.user?.id,
    role: req.user?.role,
  });
});

// Administrator global aggregate dashboard
adminRouter.get('/dashboard', dashboardController.getAdminDashboard);

// -------------------------------------------------------------
// User Management & Access Governance
// -------------------------------------------------------------

// Paginated User Directory with search and filtering
adminRouter.get('/users', validate({ query: adminUserFilterSchema }), adminUserController.getUsers);

// Direct User Creation by Administrator
adminRouter.post('/users', validate(adminCreateUserSchema), adminUserController.createUser);

// Bulk User Operations (Activate, Suspend, Deactivate, Approve Trainers, Assign Department/Cohort)
adminRouter.post('/users/bulk', validate(adminBulkUserActionSchema), adminUserController.bulkUserAction);

// User Profile Details and Activity History
adminRouter.get('/users/:id', adminUserController.getUserById);

// Account Status Management (ACTIVE, SUSPENDED, INACTIVE)
adminRouter.patch(
  '/users/:id/status',
  validate(adminUpdateStatusSchema),
  adminUserController.updateUserStatus
);

// Role Assignment (STUDENT, INSTRUCTOR, ADMIN)
adminRouter.patch(
  '/users/:id/role',
  validate(adminUpdateRoleSchema),
  adminUserController.updateUserRole
);

// Trainer Approval Workflow (PENDING, APPROVED, REJECTED)
adminRouter.patch(
  '/users/:id/trainer-approval',
  validate(adminTrainerApprovalSchema),
  adminUserController.updateTrainerApproval
);

// Department Assignment
adminRouter.patch(
  '/users/:id/department',
  validate(adminAssignDepartmentSchema),
  adminUserController.assignUserDepartment
);

// Administrator-assisted Password Reset
adminRouter.post(
  '/users/:id/reset-password',
  validate(adminResetPasswordSchema),
  adminUserController.resetUserPassword
);

// Administrative Student Enrollment Status Management
adminRouter.patch(
  '/enrollments/:enrollmentId/status',
  validate(adminUpdateEnrollmentStatusSchema),
  adminUserController.updateEnrollmentStatus
);

// Programme Enrollment Request Review & Approval Workflow
adminRouter.get('/programme-enrollments', programmeEnrollmentController.adminListProgrammeEnrollments);
adminRouter.get('/programme-enrollments/:requestId', programmeEnrollmentController.adminGetProgrammeEnrollmentById);
adminRouter.post(
  '/programme-enrollments/:requestId/approve',
  programmeEnrollmentController.adminApproveProgrammeEnrollment
);
adminRouter.post(
  '/programme-enrollments/:requestId/reject',
  validate(adminRejectProgrammeEnrollmentSchema),
  programmeEnrollmentController.adminRejectProgrammeEnrollment
);

// -------------------------------------------------------------
// Organization Profile, Departments, Cohorts & Trainer Assignments
// -------------------------------------------------------------

adminRouter.get('/organization', adminOrganizationController.getOrganization);
adminRouter.patch(
  '/organization',
  validate(updateOrganizationSchema),
  adminOrganizationController.updateOrganization
);

adminRouter.get('/departments', adminOrganizationController.listDepartments);
adminRouter.post(
  '/departments',
  validate(createDepartmentSchema),
  adminOrganizationController.createDepartment
);
adminRouter.patch(
  '/departments/:id',
  validate(updateDepartmentSchema),
  adminOrganizationController.updateDepartment
);
adminRouter.delete('/departments/:id', adminOrganizationController.deleteDepartment);

adminRouter.get('/cohorts', adminOrganizationController.listCohorts);
adminRouter.get('/cohorts/:id', adminOrganizationController.getCohortById);
adminRouter.post('/cohorts', validate(createCohortSchema), adminOrganizationController.createCohort);
adminRouter.patch('/cohorts/:id', validate(updateCohortSchema), adminOrganizationController.updateCohort);
adminRouter.delete('/cohorts/:id', adminOrganizationController.deleteCohort);
adminRouter.post(
  '/cohorts/:id/members',
  validate(cohortMembersAssignSchema),
  adminOrganizationController.assignCohortMembers
);
adminRouter.delete('/cohorts/:id/members/:userId', adminOrganizationController.removeCohortMember);

adminRouter.get('/programmes/:programmeId/trainers', adminOrganizationController.listProgrammeTrainers);
adminRouter.post(
  '/programmes/:programmeId/trainers',
  validate(programmeTrainerAssignSchema),
  adminOrganizationController.assignProgrammeTrainer
);
adminRouter.delete(
  '/programmes/:programmeId/trainers/:trainerId',
  adminOrganizationController.removeProgrammeTrainer
);

// -------------------------------------------------------------
// Administrative Reports (Enrollments, Completions, Assessments)
// -------------------------------------------------------------

// Administrative report: Enrollments (filterable by Course, Programme, Status, Date)
adminRouter.get('/reports/enrollments', reportController.getEnrollmentReport);
adminRouter.get('/reports/enrollments/export', reportController.getEnrollmentReport);

// Administrative report: Completions (filterable by Course, Programme, Date)
adminRouter.get('/reports/completions', reportController.getCompletionReport);
adminRouter.get('/reports/completions/export', reportController.getCompletionReport);

// Administrative report: Assessments (filterable by Course, Quiz, Status, Date)
adminRouter.get('/reports/assessments', reportController.getAssessmentReport);
adminRouter.get('/reports/assessments/export', reportController.getAssessmentReport);

// Real-time Platform Analytics (Course, Programme, Date filters + CSV export)
adminRouter.get('/analytics', validate({ query: analyticsQueryFilterSchema }), analyticsController.getAdminAnalytics);
adminRouter.get('/analytics/export', validate({ query: analyticsQueryFilterSchema }), analyticsController.getAdminAnalytics);

// -------------------------------------------------------------
// Employability Competency Framework & Attainment Reports
// -------------------------------------------------------------
adminRouter.get('/competencies/report', competencyController.getOrganizationReport);
adminRouter.post('/competencies', validate(createCompetencySchema), competencyController.createCompetency);
adminRouter.patch('/competencies/:id', validate(updateCompetencySchema), competencyController.updateCompetency);

// -------------------------------------------------------------
// Security Audit Logs & System Telemetry (Sanitized)
// -------------------------------------------------------------

// Security Audit Logs
adminRouter.get('/audit-logs', adminUserController.getAuditLogs);

// Administrative Course Category Rename / Cleanup
adminRouter.patch(
  '/courses/categories',
  validate(adminRenameCourseCategorySchema),
  adminUserController.renameCourseCategory
);

// System Health and Infrastructure Status
adminRouter.get('/system/status', adminUserController.getSystemHealthAndConfig);
adminRouter.get('/system-health', adminUserController.getSystemHealthAndConfig);
