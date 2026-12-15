# Student Portal Responsive & Accessibility Test Report

**Date:** December 15, 2026  
**Scope:** Responsive Layouts (`1280x800` Desktop, `768x1024` Tablet, `390x844` Mobile), Sidebar Navigation Drawer, and Floating AI Tutor Drawer Accessibility  
**Status:** Verified (Live Chromium + Automated Vitest)

---

## 1. Test Environment

- **Server:** Local TGL LMS backend + Vite production bundle served at `http://localhost:5000`
- **Browser Automation:** Headless Chromium across desktop (`1280x800`), tablet (`768x1024`), and mobile (`390x844`) viewports
- **Automated Responsive & A11y Suite:** `frontend/src/pages/e2e/ResponsiveAndA11yQA.test.tsx` (3 tests) & `frontend/src/pages/student/StudentPortalImprovements.test.tsx` (4 tests)

---

## 2. Live Viewport Measurements (Chromium)

Horizontal overflow was verified by comparing measured `boundingBox()` widths of `html`, `body`, `main`, and `maxMainChildRightEdge` against viewport width, paired with screenshot review.

| Route | Viewport | `html` Width | `body` Width | `main` Right Edge | Max Child Right Edge | Horizontal Overflow | Result |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/student/my-courses` | Desktop `1280x800` | 1265px | 1265px | 1265px | 1233px | None (`false`) | **PASS** |
| `/student/my-courses` | Tablet `768x1024` | 753px | 753px | 753px | 729px | None (`false`) | **PASS** |
| `/student/my-courses` | Mobile `390x844` | 375px | 375px | 375px | 359px | None (`false`) | **PASS** |
| `/student/dashboard` | Desktop `1280x800` | 1265px | 1265px | 1265px | 1233px | None (`false`) | **PASS** |
| `/student/dashboard` | Tablet `768x1024` | 753px | 753px | 753px | 729px | None (`false`) | **PASS** |
| `/student/dashboard` | Mobile `390x844` | 375px | 375px | 375px | 359px | None (`false`) | **PASS** |

---

## 3. Interactive Component & Accessibility Checks

- **Root Layout Shell (`DashboardLayout.tsx`):** Added `overflow-x-hidden` so wide grid/chart cards never introduce unintended horizontal scrollbars at tablet or mobile widths.
- **Mobile Navigation Drawer (`390x844`):**
  - Hamburger menu toggle button opens and closes the Student Portal navigation drawer (`Learning & Courses` and `Progress & Support` groups).
  - Keyboard Escape closes both the mobile navigation drawer (`DashboardLayout.tsx`) and the Floating AI Tutor drawer (`FloatingAiTutor.tsx`).
- **Floating AI Tutor Button & Drawer (`FloatingAiTutor.tsx`):**
  - Circular button uses `aria-label="Ask AI Tutor"`, focus-visible ring styles, keyboard accessibility, and hover/focus tooltip (`role="tooltip"`).
  - Input field includes `aria-label="Ask AI Tutor a question"` and submit button includes `aria-label="Send message to AI Tutor"`.
  - Mobile `390x844` open drawer rendered cleanly inside the viewport (`x: 12px`, `y: 192px`, `width: 351px`, `height: 640px`) using `left-3 right-3 bottom-3` responsive positioning (`sm:w-[430px]` on wider screens).
- **Automated `ResponsiveAndA11yQA.test.tsx` (3/3 passed):** Verified skip links (`Skip to main content` -> `#main-content`), ARIA navigation landmarks, `aria-expanded` toggle state, Escape close, notification bell labels, and responsive admin table scroll containers.

---

## 4. Minor Visual Observation

- At `768x1024` tablet width, the top header portal subtitle (`"TGL Employability LMS · S..."`) truncates with ellipsis alongside the unread notification badge (`26`). No overlapping controls or horizontal overflow occurred.
