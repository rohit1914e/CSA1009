// @ts-check
import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

// Generate a run ID to isolate this simulation from previous E2E runs
const RUN_ID = Date.now().toString();

const facultyEmail = `prof_${RUN_ID}@test.edu`;
const student1Email = `student1_${RUN_ID}@test.edu`;
const student2Email = `student2_${RUN_ID}@test.edu`;
const password = 'TestPassword123!';

const courses = [
  `CSA1009 Software Engineering ${RUN_ID}`,
  `CSA2001 DBMS ${RUN_ID}`,
  `CSA3004 Operating Systems ${RUN_ID}`
];
const projectTitle = `Final Milestone ${RUN_ID}`;

test.describe.serial('Final Production Simulation & Visual QA', () => {
  
  test.beforeAll(() => {
    // Ensure screenshot directories exist (though Playwright creates them, explicit is good)
    if (!fs.existsSync('screenshots/faculty-flow')) fs.mkdirSync('screenshots/faculty-flow', { recursive: true });
    if (!fs.existsSync('screenshots/student-flow')) fs.mkdirSync('screenshots/student-flow', { recursive: true });
  });

  test('TASK 1: FACULTY WORKFLOW', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());
    
    // 1. LOGIN
    await page.goto('/login');
    await page.click('text=Signup');
    await page.click('text=Faculty');
    
    await page.fill('input[type="email"]', facultyEmail);
    await page.fill('input[type="password"]', password);
    await page.screenshot({ path: 'screenshots/faculty-flow/01-login.png' });
    
    await page.click('button[type="submit"]');
    
    // Dashboard Loaded
    await expect(page).toHaveURL('/faculty-dashboard', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Faculty Dashboard');
    await page.screenshot({ path: 'screenshots/faculty-flow/02-dashboard-empty.png' });

    // 2. CREATE COURSES
    for (const course of courses) {
      await page.fill('input[placeholder="Course Title (e.g. CS 101)"]', course);
      await page.click('button:has-text("Create Course")');
      await expect(page.locator(`text=${course}`).first()).toBeVisible({ timeout: 10000 });
    }
    await page.screenshot({ path: 'screenshots/faculty-flow/03-courses-created.png' });

    // 3. CREATE PROJECTS
    for (const course of courses) {
      await page.click(`text=${course}`);
      await expect(page).toHaveURL(/\/courses\/.*\/projects/);
      
      // Handle potential empty state or existing project state
      await page.locator('button:has-text("Create First Project"), button:has-text("New Project")').first().click();
      
      await page.fill('input[placeholder="e.g. Milestone 1 - Architecture"]', projectTitle);
      
      await page.click('button:has-text("Publish Project")');
      await expect(page.locator(`h3:has-text("${projectTitle}")`).first()).toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: `screenshots/faculty-flow/04-project-created-${course.split(' ')[0]}.png` });
      
      // Go back to dashboard to select next course
      await page.goto('/faculty-dashboard');
    }

    // 4. TEST DELETE COURSE (We'll delete the 3rd course: Operating Systems)
    const courseToDelete = courses[2];
    await expect(page.locator(`text=${courseToDelete}`).first()).toBeVisible({ timeout: 15000 });
    
    // Click the delete button on the course card (hover state makes it visible, but playwright can force click)
    const courseCard = page.locator('div.group').filter({ hasText: courseToDelete }).first();
    await courseCard.locator('button[title="Delete Course"]').click({ force: true });
    
    await expect(page.locator('text=Delete Course?')).toBeVisible();
    await page.screenshot({ path: 'screenshots/faculty-flow/05-delete-course-modal.png' });
    
    await page.fill('input[placeholder="DELETE"]', 'DELETE');
    await page.locator('.fixed button').filter({ hasText: 'Delete Permanently' }).click(); // Confirm deletion
    await expect(page.locator(`text=${courseToDelete}`).first()).toBeHidden({ timeout: 10000 });
    await page.screenshot({ path: 'screenshots/faculty-flow/06-dashboard-after-delete.png' });

    await page.click('button[title="Sign Out"]');
  });

  test('TASK 2: STUDENT WORKFLOW', async ({ browser }) => {
    // --- STUDENT 1 (Leader) ---
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();
    page1.on('dialog', dialog => dialog.accept());
    
    await page1.goto('/login');
    await page1.click('text=Signup');
    await page1.click('text=Student');
    await page1.fill('input[type="email"]', student1Email);
    await page1.fill('input[type="password"]', password);
    await page1.click('button[type="submit"]');

    await expect(page1).toHaveURL('/student-dashboard', { timeout: 15000 });
    await page1.screenshot({ path: 'screenshots/student-flow/01-dashboard-empty.png' });

    // Join the first course (Software Engineering)
    const courseTitle = courses[0];
    await expect(page1.locator(`h3:has-text("${courseTitle}")`).first()).toBeVisible({ timeout: 10000 });
    const joinBtn = page1.locator(`h3:has-text("${courseTitle}")`).locator('..').locator('button:has-text("Enroll")');
    await joinBtn.click();

    await expect(page1.locator(`text=Your Courses`).first()).toBeVisible();
    await page1.screenshot({ path: 'screenshots/student-flow/02-enrolled.png' });
    
    // Navigate to projects
    await page1.locator(`h3:has-text("${courseTitle}")`).locator('..').locator('text=View Workspace').click();
    await expect(page1).toHaveURL(/\/courses\/.*\/projects/);

    // Create Team
    await page1.click('button:has-text("Create New Team")');
    await expect(page1).toHaveURL(/\/projects\/.*\/teams\/.*/, { timeout: 10000 });
    
    // Wait for workspace to fully load
    await expect(page1.locator('text=Upload Work')).toBeVisible({ timeout: 10000 });
    await expect(page1.locator('span:has-text("DRAFT")')).toBeVisible({ timeout: 10000 });
    
    await page1.screenshot({ path: 'screenshots/student-flow/03-workspace-created.png' });

    // Get invite link
    const inviteInput = page1.locator('input[readonly]');
    const inviteUrl = await inviteInput.inputValue();
    
    // --- STUDENT 2 (Member) ---
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    page2.on('dialog', dialog => dialog.accept());
    
    await page2.goto('/login');
    await page2.click('text=Signup');
    await page2.click('text=Student');
    await page2.fill('input[type="email"]', student2Email);
    await page2.fill('input[type="password"]', password);
    await page2.click('button[type="submit"]');
    await expect(page2).toHaveURL('/student-dashboard', { timeout: 15000 });

    // Join via Invite
    await page2.goto(inviteUrl);
    await expect(page2.locator('text=Joining')).toBeVisible({ timeout: 10000 });
    await expect(page2).toHaveURL(/\/projects\/.*\/teams\/.*/, { timeout: 15000 });
    
    // Member list
    await expect(page2.locator('text=Team Members')).toBeVisible();
    await page2.screenshot({ path: 'screenshots/student-flow/04-member-joined.png' });

    // Duplicate join test
    await page2.goto(inviteUrl);
    await expect(page2.locator('text=You are already in this team.')).toBeVisible({ timeout: 10000 });
    await page2.screenshot({ path: 'screenshots/student-flow/05-duplicate-join.png' });

    // --- STUDENT 1 (Upload & Submit) ---
    // Generate ZIP
    const zipPath = 'test_qa_submission.zip';
    fs.writeFileSync(zipPath, Buffer.from('PK\x03\x04QA_TEST_PAYLOAD'));

    const fileInput = page1.locator('input[type="file"]');
    await fileInput.setInputFiles(zipPath);
    
    // Wait for upload success
    await expect(page1.locator('text=v1.0').first()).toBeVisible({ timeout: 25000 });
    await page1.screenshot({ path: 'screenshots/student-flow/06-file-uploaded.png' });

    // Finalize
    await page1.click('button:has-text("Finalize Submission")');
    await expect(page1.locator('text=Locked for Grading')).toBeVisible({ timeout: 10000 });
    await page1.screenshot({ path: 'screenshots/student-flow/07-submission-locked.png' });

    await context1.close();
    await context2.close();
    
    // Clean up
    try { fs.unlinkSync(zipPath); } catch {}
  });

  test('TASK 3: FACULTY EVALUATION & DELETION QA', async ({ page }) => {
    // 1. Login Faculty
    await page.goto('/login');
    await page.fill('input[type="email"]', facultyEmail);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/faculty-dashboard', { timeout: 15000 });

    // 2. Go to first course -> View Submissions
    await page.click(`text=${courses[0]}`);
    await page.click(`text=View Submissions`);
    await expect(page).toHaveURL(/\/projects\/.*\/submissions/);
    
    // 3. Evaluate Team
    await expect(page.locator('text=test_qa_submission.zip').first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: 'screenshots/faculty-flow/07-review-center.png' });

    await page.fill('input[placeholder="e.g. 95"]', '98');
    await page.fill('textarea[placeholder="Provide constructive feedback..."]', 'Excellent architecture.');
    await page.click('button:has-text("Submit Final Grade")');

    await expect(page.locator('text=Grading Complete').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'screenshots/faculty-flow/08-grading-complete.png' });

    // 4. Test Delete Team
    // Hover on team and click delete
    const teamBtn = page.locator('button[title="Delete Team"]').first();
    await teamBtn.click({ force: true });
    
    await expect(page.locator('text=Delete Team?')).toBeVisible();
    await page.screenshot({ path: 'screenshots/faculty-flow/09-delete-team-modal.png' });
    
    await page.fill('input[placeholder="DELETE"]', 'DELETE');
    await page.locator('.fixed button').filter({ hasText: 'Delete Permanently' }).click();
    await expect(page.locator('text=No Submissions Yet')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'screenshots/faculty-flow/10-team-deleted.png' });
  });

});
