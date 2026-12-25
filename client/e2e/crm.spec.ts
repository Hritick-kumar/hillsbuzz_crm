import { test, expect } from '@playwright/test';

test.describe('HillsBuzz CRM E2E Browser Flow', () => {
  test('logs in as Super Admin and navigates across core CRM modules', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/login');
    await expect(page.getByText('HillsBuzz Private Limited')).toBeVisible();

    await page.getByLabel('Work Email').fill('admin@hillsbuzz.com');
    await page.getByLabel('Password').fill('HillsBuzz@2026!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText('Executive Dashboard')).toBeVisible({ timeout: 15000 });

    // Navigate through key modules
    for (const nav of [
      { link: 'Leads', heading: 'Lead Management' },
      { link: 'Clients', heading: 'Clients & Contacts' },
      { link: 'Sales & Deals', heading: 'Sales & Deals Pipeline' },
      { link: 'Quotations', heading: 'Quotations & Proposals' },
      { link: 'Projects', heading: 'Projects' },
      { link: 'Tasks', heading: 'Tasks' },
      { link: 'Employees', heading: 'Employee Directory' },
      { link: 'Invoices', heading: 'Invoices & GST' },
      { link: 'Reports', heading: 'Reports & Analytics' },
      { link: 'Settings', heading: 'Settings & Administration' },
    ]) {
      await page.getByRole('link', { name: nav.link, exact: true }).click();
      await expect(page.getByRole('heading', { name: nav.heading })).toBeVisible();
    }

    expect(errors).toEqual([]);
  });
});
