import { test, expect } from "@playwright/test";

// No NEXT_PUBLIC_GOOGLE_PLACES_API_KEY is set for the test server, so
// AddressField renders as a plain text input (its documented fallback) —
// this keeps the suite deterministic and free of live Google API calls.

test("shows a 404 page for an unknown business slug", async ({ page }) => {
  const response = await page.goto("/survey/not-a-real-business");
  expect(response?.status()).toBe(404);
});

test("completes the full 3-step survey and submits successfully", async ({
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

  await page.route("**/api/submit-survey", async (route) => {
    await route.fulfill({ json: { ok: true } });
  });

  await page.goto("/survey/joes-auto-repair");
  await expect(page.getByText("Referred by")).toContainText(
    "Joe's Auto Repair"
  );

  // Step 1
  await page.getByLabel("First name").fill("Jane");
  await page.getByLabel("Last name").fill("Doe");
  await page.getByPlaceholder(/street address/i).fill("123 Main St, Springfield, IL");
  await page.getByLabel("Email").fill("jane@example.com");
  await page.getByLabel("Phone").fill("5551234567");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 2
  await expect(page.getByLabel("Month")).toBeVisible();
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
});

test("does not advance past step 1 when required fields are empty", async ({
  page,
}) => {
  await page.goto("/survey/joes-auto-repair");

  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText("First name is required.")).toBeVisible();
  await expect(page.getByLabel("Month")).not.toBeVisible();
});
