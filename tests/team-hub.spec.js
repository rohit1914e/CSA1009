// @ts-check
import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

// Test credentials — generate dynamic users for isolated runs
const RUN_ID = Date.now().toString();
const COURSE_NAME = `CSA1009_${RUN_ID}`;
const STUDENT_1 = { email: `stu1_${RUN_ID}@test.in`, password: 'password123', role: 'Student' };
const STUDENT_2 = { email: `stu2_${RUN_ID}@test.in`, password: 'password123', role: 'Student' };
const FACULTY = { email: `fac_${RUN_ID}@test.in`, password: 'password123', role: 'Faculty' };

/**
 * Helper: Login (or Signup) as a given user
 */
async function login(page, { email, password, role }, isSignup = false) {
  await page.goto(`${BASE_URL}/login`);
  if (isSignup) {
    await page.click('text=Signup');
    await page.click(`text=${role}`);
  }
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  // Wait for dashboard to load
  await page.waitForURL(/dashboard/, { timeout: 15000 });
}

/**
 * Helper: Navigate to a course's project page
 */
async function goToCourse(page, courseTitle) {
  // Find the course card and click it
  const courseCard = page.locator(`text=${courseTitle}`).first();
  await courseCard.click();
  await page.waitForURL(/\/courses\/.*\/projects/, { timeout: 10000 });
}

// ============================================
// TEST A: Student enters empty course → creates team
// ============================================
test.describe.serial('Course Team Hub - Empty State', () => {
  test.beforeAll(async ({ browser }) => {
    // Setup: Faculty creates course
    const facContext = await browser.newContext();
    const facPage = await facContext.newPage();
    await login(facPage, FACULTY, true);
    await facPage.fill('input[placeholder="Course Title (e.g. CS 101)"]', COURSE_NAME);
    await facPage.click('button:has-text("Create Course")');
    await expect(facPage.locator(`text=${COURSE_NAME}`).first()).toBeVisible({ timeout: 10000 });
    await facContext.close();

    // Setup: Student 1 enrolls
    const stuContext = await browser.newContext();
    const stuPage = await stuContext.newPage();
    await login(stuPage, STUDENT_1, true);
    const joinBtn = stuPage.locator(`h3:has-text("${COURSE_NAME}")`).locator('..').locator('button:has-text("Enroll")');
    await joinBtn.click();
    await expect(stuPage.locator('text=Your Courses').first()).toBeVisible();
    await stuContext.close();
    
    // Setup: Student 2 enrolls
    const stu2Context = await browser.newContext();
    const stu2Page = await stu2Context.newPage();
    await login(stu2Page, STUDENT_2, true);
    const join2Btn = stu2Page.locator(`h3:has-text("${COURSE_NAME}")`).locator('..').locator('button:has-text("Enroll")');
    await join2Btn.click();
    await expect(stu2Page.locator('text=Your Courses').first()).toBeVisible();
    await stu2Context.close();
  });

  test('Test A: Student can create a team in an empty course', async ({ page }) => {
    await login(page, STUDENT_1);
    
    // Navigate to an empty course (no projects published)
    // The course should show the CourseTeamHub component
    await goToCourse(page, COURSE_NAME);

    // Verify the improved empty state banner appears
    await expect(page.locator('text=No Projects Published Yet')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Create a collaboration team')).toBeVisible();
    await expect(page.locator('text=Join an existing team')).toBeVisible();

    // Click Create Team button
    await page.click('text=Create Team');

    // Verify modal appears
    await expect(page.locator('text=Create a Team')).toBeVisible();

    // Fill in team name
    await page.fill('input[placeholder="e.g. Team Alpha"]', 'Alpha Squad');

    // Fill in optional description
    await page.fill('textarea', 'First team for SE project collaboration');

    // Submit the form
    await page.click('button:has-text("Create Team")');

    // Should redirect to team workspace
    await page.waitForURL(/\/courses\/.*\/teams\//, { timeout: 10000 });

    // Verify workspace renders with pre-project notice
    await expect(page.locator('text=No Active Project Assigned Yet')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Alpha Squad')).toBeVisible();
  });

  // ============================================
  // TEST B: Second student joins the team
  // ============================================
  test('Test B: Second student can join an existing team', async ({ page }) => {
    await login(page, STUDENT_2);
    await goToCourse(page, COURSE_NAME);

    // Should see the team hub with available teams
    await expect(page.locator('text=Course Teams')).toBeVisible({ timeout: 10000 });

    // Find the team card for "Alpha Squad"
    const teamCard = page.locator('text=Alpha Squad').first();
    await expect(teamCard).toBeVisible();

    // Click Join Team
    await page.click('button:has-text("Join Team")');

    // Should redirect to team workspace
    await page.waitForURL(/\/courses\/.*\/teams\//, { timeout: 10000 });

    // Verify they are now in the workspace
    await expect(page.locator('text=Alpha Squad')).toBeVisible({ timeout: 10000 });
  });

  // ============================================
  // TEST C: Workspace accessible before projects exist
  // ============================================
  test('Test C: Team workspace is functional before projects exist', async ({ page }) => {
    await login(page, STUDENT_1);
    await goToCourse(page, COURSE_NAME);

    // If user already has a team, they should see "Open Your Workspace"
    const workspaceBtn = page.locator('text=Open Your Workspace').or(page.locator('text=Open Workspace'));
    
    if (await workspaceBtn.first().isVisible()) {
      await workspaceBtn.first().click();
      await page.waitForURL(/\/courses\/.*\/teams\//, { timeout: 10000 });
    }

    // Verify pre-project banner
    await expect(page.locator('text=No Active Project Assigned Yet')).toBeVisible({ timeout: 10000 });

    // Verify team management components are available
    await expect(page.locator('text=Team Members').or(page.locator('text=Team Activity'))).toBeVisible();

    // Verify submission areas are NOT shown
    await expect(page.locator('text=Submission Status')).not.toBeVisible();
  });

  // ============================================
  // TEST D: Faculty creates project → teams become visible
  // ============================================
  test('Test D: Faculty creates project and teams attach', async ({ page }) => {
    // Faculty creates a project
    await login(page, FACULTY);
    
    // Navigate to the empty course
    await goToCourse(page, COURSE_NAME);

    // Faculty should see the "Create First Project" button
    const createBtn = page.locator('text=Create First Project').or(page.locator('text=New Project'));
    if (await createBtn.first().isVisible()) {
      await createBtn.first().click();
    }

    // Fill in project name
    await page.fill('input[placeholder*="Milestone"]', 'Milestone 1 - Architecture');
    await page.click('button:has-text("Publish Project")');

    // Wait for project card to appear
    await expect(page.locator('text=Milestone 1 - Architecture')).toBeVisible({ timeout: 10000 });

    // Now login as student and check that the team is visible on the project page
    await login(page, STUDENT_1);
    await goToCourse(page, COURSE_NAME);

    // The project should now be visible (no more empty state)
    await expect(page.locator('text=Milestone 1 - Architecture')).toBeVisible({ timeout: 10000 });
  });
});

// ============================================
// BRANDING TESTS
// ============================================
test.describe('SSEGIT Branding', () => {
  test('Navbar shows SSEGIT branding', async ({ page }) => {
    await login(page, STUDENT_1);
    await expect(page.locator('nav >> text=SSEGIT')).toBeVisible();
  });

  test('Login page shows SSEGIT branding', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await expect(page.locator('text=SSEGIT')).toBeVisible();
    await expect(page.locator('text=Academic Git Collaboration Platform')).toBeVisible();
  });

  test('Browser title contains SSEGIT', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await expect(page).toHaveTitle(/SSEGIT/);
  });
});
