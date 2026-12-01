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
  await page.getByLabel(/I agree to the Terms of Use/).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

async function goToStep3(page: Page) {
  await fillStep1(page);
  await page.getByPlaceholder(/street address/i).fill("123 Main St, Springfield, IL");
  await page.getByLabel("Month").selectOption("01");
  await page.getByLabel("Day").selectOption("01");
  await page.getByLabel("Year", { exact: true }).selectOption("1990");
  await page.getByLabel("Driver license number").fill("D1234567");
  await page.getByLabel("Years licensed").selectOption("5+");
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("tapping the coverage info button opens and closes the explanation modal", async ({
    page,
  }) => {
    await page.goto(QUOTE);
    await goToStep3(page);

    await page.getByRole("button", { name: "What do the coverage options mean?" }).tap();
    const dialog = page.getByRole("dialog", { name: "Coverage options" });
    await expect(dialog).toContainText("High Limits");

    await dialog.getByRole("button", { name: "Close" }).tap();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel("Coverage", { exact: true })).toBeVisible();
  });

  test("coverage modal is fully visible on a narrow phone without any scrolling", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(QUOTE);
    await goToStep3(page);

    await page.getByRole("button", { name: "What do the coverage options mean?" }).tap();

    await expect(page.getByRole("dialog")).toBeInViewport({ ratio: 1 });
    const overflowsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowsSideways).toBe(false);
  });
});

test.describe("field validation in a real browser", () => {
  async function expectNextBlockedWith(page: Page, message: string) {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(message)).toBeVisible();
  }

  test("rejects a first name with digits", async ({ page }) => {
    await page.goto(QUOTE);
    await page.getByLabel("First name").fill("J4ne");
    await page.getByLabel("Last name").fill("Doe");
    await page.getByLabel("Email").fill("jane@example.com");
    await page.getByLabel("Phone").fill("5551234567");
    await page.getByLabel(/I agree to the Terms of Use/).check();

    await expectNextBlockedWith(page, "Enter a valid first name.");
  });

  test("rejects a too-short driver license number", async ({ page }) => {
    await page.goto(QUOTE);
    await fillStep1(page);
    await page.getByPlaceholder(/street address/i).fill("123 Main St");
    await page.getByLabel("Month").selectOption("01");
    await page.getByLabel("Day").selectOption("01");
    await page.getByLabel("Year", { exact: true }).selectOption("1990");
    await page.getByLabel("Years licensed").selectOption("5+");
    await page.getByLabel("Driver license number").fill("D1");

    await expectNextBlockedWith(page, "Enter a valid driver license number.");
  });

  test("rejects a bad vehicle year, an unknown make, and a mistyped VIN", async ({ page }) => {
    await page.route("**vpic.nhtsa.dot.gov/**", (route) => route.fulfill({ json: { Results: [] } }));
    await page.route("**/api/submit-survey", (route) => route.fulfill({ json: { ok: true } }));
    await page.goto(QUOTE);
    await goToStep3(page);
    const submit = page.getByRole("button", { name: "Submit" });

    await page.getByLabel("Year", { exact: true }).fill("356");
    await page.getByLabel("Make", { exact: true }).fill("te");
    await page.getByLabel("Model", { exact: true }).fill("Accord");
    await page.getByLabel("Coverage", { exact: true }).selectOption("Basic");
    await submit.click();
    const maxYear = new Date().getFullYear() + 1;
    await expect(page.getByText(`Enter a valid year (1900–${maxYear}).`)).toBeVisible();

    await page.getByLabel("Year", { exact: true }).fill("2020");
    await submit.click();
    await expect(page.getByText("Enter a valid make.")).toBeVisible();

    await page.getByLabel("Make", { exact: true }).fill("toy");
    await page.getByRole("option", { name: "Toyota" }).click();
    await page.getByLabel("VIN (optional)").fill("1HGCM82633A004353");
    await submit.click();
    await expect(page.getByText("Enter a valid VIN.")).toBeVisible();

    await page.getByLabel("VIN (optional)").fill("");
    await submit.click();
    await expect(page.getByText("Thank you!")).toBeVisible();
  });
});

test("hovering the coverage info button does not open the modal", async ({ page }) => {
  await page.goto(QUOTE);
  await goToStep3(page);

  await page.getByRole("button", { name: "What do the coverage options mean?" }).hover();

  await expect(page.getByRole("dialog")).toBeHidden();
});

test("logo stays pinned on screen after scrolling down the main page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto("/");
  const logo = page.getByRole("button", { name: "Back to top" });
  const before = (await logo.boundingBox())!;

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);

  await expect(logo).toBeInViewport({ ratio: 1 });
  const after = (await logo.boundingBox())!;
  expect(after.y).toBeCloseTo(before.y, 0);
});

test("logo scrolls away with the page content on the quote form", async ({ page }) => {
  await page.goto(QUOTE);
  const logo = page.getByRole("link", { name: "Home", exact: true });

  const position = await logo.evaluate((el) => getComputedStyle(el).position);

  expect(position).toBe("absolute");
});

test("hero headline uses regular bold with relaxed letter and line spacing", async ({
  page,
}) => {
  await page.goto("/");

  const style = await page
    .getByRole("heading", { level: 1 })
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        weight: Number(s.fontWeight),
        letterSpacing: s.letterSpacing === "normal" ? 0 : parseFloat(s.letterSpacing),
        lineHeightRatio: parseFloat(s.lineHeight) / parseFloat(s.fontSize),
      };
    });

  expect(style.weight).toBe(700);
  expect(style.letterSpacing).toBeGreaterThan(0);
  expect(style.lineHeightRatio).toBeGreaterThanOrEqual(1.2);
});

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`hero text sits above the middle of the screen on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");

    const hero = page.getByTestId("hero-section");
    const top = (await hero.getByRole("heading", { level: 1 }).boundingBox())!.y;
    const lastPill = (await hero.getByText("High-risk & new drivers welcome").boundingBox())!;
    const blockCenter = (top + lastPill.y + lastPill.height) / 2;

    expect(blockCenter).toBeLessThanOrEqual(viewport.height / 2 - 30);
  });
}

test("hero leaves at least 3rem between the tagline and the quote button", async ({ page }) => {
  await page.goto("/");

  const tagline = (await page.getByText("Great coverage. Great price. Great service.").boundingBox())!;
  const button = (await page
    .getByTestId("hero-section")
    .getByRole("link", { name: "Start my free quote" })
    .boundingBox())!;

  expect(button.y - (tagline.y + tagline.height)).toBeGreaterThanOrEqual(48);
});

test("shows a 404 page for an unknown business slug", async ({ page }) => {
  const response = await page.goto("/survey/not-a-real-business");
  expect(response?.status()).toBe(404);
});

for (const viewport of [
  { name: "desktop", width: 1440, height: 900, heightFraction: 1 },
  { name: "mobile", width: 390, height: 844, heightFraction: 0.85 },
]) {
  test(`hero fills the first screen on ${viewport.name}, with the rest of the page below it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");

    const hero = await page.getByTestId("hero-section").boundingBox();
    expect(hero).not.toBeNull();
    expect(hero!.y).toBe(0);
    expect(hero!.height).toBeCloseTo(viewport.height * viewport.heightFraction, 0);

    const nextSection = await page
      .getByRole("heading", { name: "Great rates" })
      .boundingBox();
    expect(nextSection!.y).toBeGreaterThanOrEqual(hero!.height);
  });
}

test("QR landing page leads to the quote form for the same business", async ({
  page,
}) => {
  await page.goto(LANDING);
  await expect(
    page.getByRole("heading", { level: 1, name: "Car insurance across California" })
  ).toBeVisible();

  await page.getByRole("link", { name: "Start my free quote" }).first().click();

  await expect(page).toHaveURL(new RegExp(`${QUOTE}$`));
  await expect(page.getByLabel("First name")).toBeVisible();
});

test("logo on the quote form returns to the business landing page", async ({
  page,
}) => {
  await page.goto(QUOTE);

  await page.getByRole("link", { name: "Home", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`${LANDING}$`));
});

test("logo freezes again after returning from the quote form to a landing page", async ({
  page,
}) => {
  await page.goto(QUOTE);

  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${LANDING}$`));

  const logo = page.getByRole("button", { name: "Back to top" });
  const position = await logo.evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe("fixed");
});

test("the direct-visitor quote form's logo returns to /survey/direct and freezes there", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start my free quote" }).first().click();
  await expect(page).toHaveURL(/\/survey\/direct\/quote$/);

  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/survey\/direct$/);

  const logo = page.getByRole("button", { name: "Back to top" });
  const position = await logo.evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe("fixed");
});

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`logo does not cover the quote page's content on ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(QUOTE);

    const logo = (await page.getByRole("link", { name: "Home", exact: true }).boundingBox())!;
    const heading = (
      await page.getByRole("heading", { name: "Get your auto insurance quote" }).boundingBox()
    )!;

    expect(heading.y).toBeGreaterThanOrEqual(logo.y + logo.height);
  });
}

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
  await expect(page.getByLabel("Year", { exact: true })).toHaveValue("2003");
  await expect(page.getByLabel("Make", { exact: true })).toHaveValue("Honda");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue("Accord");
  await page.getByLabel("Coverage", { exact: true }).selectOption("Basic");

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

test("form fields stay black text on a white background even on a phone in dark mode", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(QUOTE);

  const firstName = page.getByLabel("First name");
  const styles = await firstName.evaluate((el) => {
    // Compare against fresh reference elements carrying the exact utility
    // classes this input is expected to have, rather than a hardcoded color
    // string — Tailwind v4 can report computed colors in lab()/oklch(), not
    // always rgb().
    const textRef = document.createElement("div");
    textRef.className = "text-zinc-900";
    document.body.appendChild(textRef);
    const bgRef = document.createElement("div");
    bgRef.className = "bg-white";
    document.body.appendChild(bgRef);

    const s = getComputedStyle(el);
    const result = {
      colorMatches: s.color === getComputedStyle(textRef).color,
      backgroundMatches: s.backgroundColor === getComputedStyle(bgRef).backgroundColor,
    };
    textRef.remove();
    bgRef.remove();
    return result;
  });

  expect(styles.colorMatches).toBe(true);
  expect(styles.backgroundMatches).toBe(true);
});

test.describe("save & resume", () => {
  test("reloading with a saved draft does not trigger a hydration mismatch", async ({
    page,
  }) => {
    await page.goto(QUOTE);
    await fillStep1(page);
    await page.waitForFunction(() =>
      localStorage.getItem("quotescan:survey-draft:joes-auto-repair") !== null
    );

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.reload();
    await expect(page.getByRole("dialog", { name: /resume/i })).toBeVisible();

    expect(consoleErrors.filter((e) => /hydration/i.test(e))).toEqual([]);
  });

  test("reloading shows a resume dialog, and Resume restores previously entered fields", async ({
    page,
  }) => {
    await page.goto(QUOTE);
    await fillStep1(page);
    await page.getByPlaceholder(/street address/i).fill("123 Main St, Springfield, IL");

    // Autosave is debounced — wait for it to actually land before reloading.
    await page.waitForFunction(() =>
      localStorage.getItem("quotescan:survey-draft:joes-auto-repair") !== null
    );

    await page.reload();

    const dialog = page.getByRole("dialog", { name: /resume/i });
    await expect(dialog).toBeVisible();
    await expect(page.getByLabel("First name")).not.toBeVisible();

    await dialog.getByRole("button", { name: "Resume" }).click();

    await expect(page.getByPlaceholder(/street address/i)).toHaveValue(
      "123 Main St, Springfield, IL"
    );
  });

  test("Start Over clears the draft, so a later reload shows no dialog and an empty form", async ({
    page,
  }) => {
    await page.goto(QUOTE);
    await fillStep1(page);

    await page.waitForFunction(() =>
      localStorage.getItem("quotescan:survey-draft:joes-auto-repair") !== null
    );

    await page.reload();
    const dialog = page.getByRole("dialog", { name: /resume/i });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /start over/i }).click();

    await expect(page.getByLabel("First name")).toHaveValue("");

    await page.reload();
    await expect(page.getByRole("dialog", { name: /resume/i })).toBeHidden();
    await expect(page.getByLabel("First name")).toBeVisible();
  });
});

test("pressing the browser back button on the form asks for confirmation before leaving", async ({
  page,
}) => {
  await page.goto(LANDING);
  await page.goto(QUOTE);
  await expect(page.getByLabel("First name")).toBeVisible();

  await page.goBack();

  const dialog = page.getByRole("dialog", { name: "Leave this form?" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${QUOTE}$`));

  await dialog.getByRole("button", { name: "Stay" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("First name")).toBeVisible();

  await page.goBack();
  await page.getByRole("dialog", { name: "Leave this form?" }).getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(new RegExp(`${LANDING}$`));
});
