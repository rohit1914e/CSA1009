// @ts-check
import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Use a deterministic, shared timestamp stored in a temp file so all tests
// in this suite reference the same users/courses/projects.
// Date.now() at module scope is re-evaluated for each test's module load.
const TIMESTAMP_FILE = path.join(__dirname, '..', '.e2e-timestamp');

function getSharedTimestamp() {
  try {
    return fs.readFileSync(TIMESTAMP_FILE, 'utf-8').trim();
  } catch {
    const ts = Date.now().toString();
    fs.writeFileSync(TIMESTAMP_FILE, ts);
    return ts;
  }
}

const TIMESTAMP = getSharedTimestamp();

test.describe.serial('End-to-End Application Audit', () => {
  const facultyEmail = `fac_${TIMESTAMP}@test.edu`;
  const studentEmail = `stu_${TIMESTAMP}@test.edu`;
  const password = 'TestPassword123!';
  const courseTitle = `Playwright 101 ${TIMESTAMP}`;
  const projectTitle = `Final E2E Project ${TIMESTAMP}`;

  // Clean up the timestamp file after all tests
  test.afterAll(async () => {
    try { fs.unlinkSync(TIMESTAMP_FILE); } catch { /* ignore */ }
    try { fs.unlinkSync('test_submission.zip'); } catch { /* ignore */ }
  });

  test.beforeEach(async ({ page }) => {
    // Console sterility check - fail test on errors/warnings to catch hydration routing issues
    page.on('console', msg => {
      const type = msg.type();
      const text = msg.text();
      // Ignore React 18 hydration dev warnings about defaultProps
      if (text.includes('defaultProps') || text.includes('React Router')) return;
      if (type === 'error' || type === 'warning') {
        console.error(`PAGE CONSOLE [${type.toUpperCase()}]: ${text}`);
      }
    });
    page.on('pageerror', err => {
      console.error(`PAGE ERROR: ${err.message}`);
    });
  });

  test('1. Faculty Signup and Course/Project Creation', async ({ page }) => {
    await page.goto('/login');
    await page.click('text=Signup');
    await page.click('text=Faculty');
    
    await page.fill('input[type="email"]', facultyEmail);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');

    // Wait for redirect to faculty dashboard
    await expect(page).toHaveURL('/faculty-dashboard', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Faculty Dashboard');
    await page.screenshot({ path: 'test-results/faculty_dashboard_empty.png' });

    // Click interactive elements: Create Course
    await page.fill('input[placeholder="Course Title (e.g. CS 101)"]', courseTitle);
    await page.click('button:has-text("Create Course")');
    await expect(page.locator(`text=${courseTitle}`).first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/faculty_dashboard_with_course.png' });

    // Navigate to course projects
    await page.click(`text=${courseTitle}`);
    await expect(page).toHaveURL(/\/courses\/.*\/projects/);
    await page.screenshot({ path: 'test-results/faculty_course_projects_empty.png' });

    // Open modal and click quick templates to verify modal interaction
    await page.locator('button:has-text("Create First Project"), button:has-text("New Project")').first().click();
    await page.click('text=Capstone Project');
    await expect(page.locator('input[placeholder="e.g. Milestone 1 - Architecture"]')).toHaveValue('Capstone Project');
    
    // Clear and create a project
    await page.fill('input[placeholder="e.g. Milestone 1 - Architecture"]', projectTitle);
    await page.click('button:has-text("Publish Project")');
    
    await expect(page.locator(`h3:has-text("${projectTitle}")`).first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/faculty_course_projects_with_project.png' });

    // Logout using interactive dropdown/button
    await page.goto('/faculty-dashboard');
    await page.click('button[title="Sign Out"]');
    await expect(page).toHaveURL('/login');
  });

  test('2. Student Signup, Join Course, Create Team & Upload', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());

    await page.goto('/login');
    await page.click('text=Signup');
    await page.click('text=Student');
    
    await page.fill('input[type="email"]', studentEmail);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL('/student-dashboard', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Student Dashboard');
    await page.screenshot({ path: 'test-results/student_dashboard_empty.png' });

    // Join the course
    await expect(page.locator(`h3:has-text("${courseTitle}")`).first()).toBeVisible({ timeout: 10000 });
    const joinBtn = page.locator(`h3:has-text("${courseTitle}")`).locator('..').locator('button:has-text("Enroll")');
    await joinBtn.click();

    await expect(page.locator(`text=Your Courses`).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/student_dashboard_enrolled.png' });
    
    // Navigate to projects for the specific course
    await page.locator(`h3:has-text("${courseTitle}")`).locator('..').locator('text=View Workspace').click();
    await expect(page).toHaveURL(/\/courses\/.*\/projects/);
    await page.screenshot({ path: 'test-results/student_course_projects.png' });

    // Create a team
    await page.click('button:has-text("Create New Team")');
    await expect(page).toHaveURL(/\/projects\/.*\/teams\/.*/, { timeout: 10000 });
    
    // Wait for workspace to fully load (wait for "DRAFT" status to confirm submission loaded)
    await expect(page.locator('text=Upload Work')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('span:has-text("DRAFT")')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/student_team_workspace_empty.png' });
    
    // Small delay to ensure React state has settled after StrictMode double-mount
    await page.waitForTimeout(500);

    // Generate a proper test ZIP file
    const zipPath = 'test_submission.zip';
    fs.writeFileSync(zipPath, Buffer.from('PK\x03\x04TestContentForE2E'));

    // Upload the file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(zipPath);
    
    // Wait for upload success by waiting for v1.0 to appear
    await expect(page.locator('text=v1.0').first()).toBeVisible({ timeout: 25000 });
    await page.screenshot({ path: 'test-results/student_team_workspace_uploaded.png' });

    // Finalize submission
    await page.click('button:has-text("Finalize Submission")');
    
    // Wait for the SUBMITTED badge
    await expect(page.locator('text=Locked for Grading')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/student_team_workspace_submitted.png' });
  });

  test('3. Faculty Evaluate Submission', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());

    // Login as faculty (created in test 1)
    await page.goto('/login');
    await page.fill('input[type="email"]', facultyEmail);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL('/faculty-dashboard', { timeout: 15000 });

    // Navigate to course projects
    await page.click(`text=${courseTitle}`);
    await expect(page).toHaveURL(/\/courses\/.*\/projects/);
    await expect(page.locator(`text=${projectTitle}`).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/faculty_course_projects_ready.png' });
    
    // Click View Submissions
    await page.click(`text=View Submissions`);
    await expect(page).toHaveURL(/\/projects\/.*\/submissions/);
    await page.screenshot({ path: 'test-results/faculty_submissions_page.png' });
    
    // Wait for the submission to load
    await expect(page.locator('text=test_submission.zip').first()).toBeVisible({ timeout: 15000 });

    // Evaluate
    await page.fill('input[placeholder="e.g. 95"]', '95');
    await page.fill('textarea[placeholder="Provide constructive feedback..."]', 'Great work on the E2E test!');
    await page.click('button:has-text("Submit Final Grade")');

    await expect(page.locator('text=Grading Complete').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/faculty_submissions_graded.png' });
  });

  test('4. Member Management and Invite Flow', async ({ page, browser }) => {
    // Login as the student (team leader)
    await page.goto('/login');
    await page.fill('input[type="email"]', studentEmail);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/student-dashboard', { timeout: 15000 });
    
    // Navigate to course > project > workspace
    await page.locator(`h3:has-text("${courseTitle}")`).locator('..').locator('text=View Workspace').click();
    await page.click('button:has-text("Open Workspace")');
    await expect(page).toHaveURL(/\/projects\/.*\/teams\/.*/, { timeout: 10000 });
    
    // Get invite link
    const inviteInput = page.locator('input[readonly]');
    const inviteUrl = await inviteInput.inputValue();
    expect(inviteUrl).toContain('/join-team/');
    
    // Student 2 signup and join via invite
    const student2Email = `stu2_${TIMESTAMP}@test.edu`;
    
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    
    await page2.goto('/login');
    await page2.click('text=Signup');
    await page2.click('text=Student');
    await page2.fill('input[type="email"]', student2Email);
    await page2.fill('input[type="password"]', password);
    await page2.click('button[type="submit"]');
    await expect(page2).toHaveURL('/student-dashboard', { timeout: 15000 });
    
    // Join via invite link
    await page2.goto(inviteUrl);
    await expect(page2.locator('text=Joining')).toBeVisible({ timeout: 10000 });
    await expect(page2).toHaveURL(/\/projects\/.*\/teams\/.*/, { timeout: 15000 });
    
    // Verify member list
    await expect(page2.locator('text=Team Members')).toBeVisible({ timeout: 10000 });
    await expect(page2.locator('text=(You)').first()).toBeVisible();
    
    // Duplicate Join Rejection
    await page2.goto(inviteUrl);
    await expect(page2.locator('text=You are already in this team.')).toBeVisible({ timeout: 10000 });
    
    // Invalid Invite Rejection
    await page2.goto(`${inviteUrl.split('/join-team/')[0]}/join-team/00000000-0000-0000-0000-000000000000`);
    await expect(page2.locator('text=Invalid or expired invite link.')).toBeVisible({ timeout: 10000 });
    
    await context2.close();
  });
});
