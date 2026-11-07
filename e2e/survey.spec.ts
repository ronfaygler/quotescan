import { test, expect, type Page } from "@playwright/test";

// No NEXT_PUBLIC_GOOGLE_PLACES_API_KEY is set for the test server, so
// AddressField renders as a plain text input (its documented fallback) —
// this keeps the suite deterministic and free of live Google API calls.

const LANDING = "/survey/joes-auto-repair";
const QUOTE = "/survey/joes-auto-repair/quote";

async function fillStep1(page: Page) {
  await page.getByLabel("First name").fill("Jane");
  await page.getByLabel("Last name").fill("Doe");
  await page.getByLabel("Email").fill("jane@example.com");
  await page.getByLabel("Phone").fill("5551234567");
  await page.getByLabel(/תנאי השימוש/).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

test("shows a 404 page for an unknown business slug", async ({ page }) => {
  const response = await page.goto("/survey/not-a-real-business");
  expect(response?.status()).toBe(404);
});

test("QR landing page leads to the quote form for the same business", async ({
  page,
}) => {
  await page.goto(LANDING);
  await expect(
    page.getByRole("heading", { level: 1, name: "Car Insurance Across California" })
  ).toBeVisible();

  await page.getByRole("link", { name: "Start My Free Quote" }).first().click();

  await expect(page).toHaveURL(new RegExp(`${QUOTE}$`));
  await expect(page.getByLabel("First name")).toBeVisible();
});

test("Back to Home returns from the quote form to the business landing page", async ({
  page,
}) => {
  await page.goto(QUOTE);

  await page.getByRole("link", { name: /back to home/i }).click();

  await expect(page).toHaveURL(new RegExp(`${LANDING}$`));
});

test("completes the full 3-step survey and submits it tagged with the referring business", async ({
  page,
}) => {
  await page.route("**vpic.nhtsa.dot.gov/**", async (route) => {
    await route.fulfill({
      json: {
        Results: [
          { Variable: "Model Year", Value: "2003" },
          { Variable: "Make", Value: "HONDA" },
          { Variable: "Model", Value: "Accord" },
        ],
      },
    });
  });

  let submitted: Record<string, unknown> | null = null;
  await page.route("**/api/submit-survey", async (route) => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });

  await page.goto(QUOTE);

  // Step 1 — contact info + terms
  await fillStep1(page);

  // Step 2 — address + primary driver
  await page.getByPlaceholder(/street address/i).fill("123 Main St, Springfield, IL");
  await page.getByLabel("Month").selectOption("01");
  await page.getByLabel("Day").selectOption("01");
  await page.getByLabel("Year", { exact: true }).selectOption("1990");
  await page.getByLabel("Driver license number").fill("D1234567");
  await page.getByLabel("Years licensed").selectOption("5+");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 3 — VIN is optional; filling it exercises the NHTSA auto-fill
  await page.getByLabel("VIN (optional)").fill("1HGCM82633A004352");
  await expect(page.getByLabel("Year")).toHaveValue("2003");
  await expect(page.getByLabel("Make")).toHaveValue("HONDA");
  await expect(page.getByLabel("Model")).toHaveValue("Accord");
  await page.getByLabel("Coverage").selectOption("Basic");

  await page.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByText("Thank you!")).toBeVisible();
  expect(submitted).toMatchObject({
    businessId: "joes-auto-repair",
    primaryDriver: {
      firstName: "Jane",
      address: "123 Main St, Springfield, IL",
    },
  });
});

test("does not advance past step 1 when required fields are empty", async ({
  page,
}) => {
  await page.goto(QUOTE);

  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText("First name is required.")).toBeVisible();
  await expect(page.getByLabel("Month")).not.toBeVisible();
});

test("reports a missing address first and outlines it in red", async ({
  page,
}) => {
  await page.goto(QUOTE);
  await fillStep1(page);

  // Every step-2 field is still empty; address must be the one reported.
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText("Address is required.")).toBeVisible();
  await expect(page.getByPlaceholder(/street address/i)).toHaveClass(
    /border-red-400/
  );
});
