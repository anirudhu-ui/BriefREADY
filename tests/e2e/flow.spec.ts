import { expect, test } from "@playwright/test";

test("paste sample, analyse, edit a label, copy brief and questions", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Try sample" }).click();
  await page.getByRole("button", { name: "Analyse" }).click();

  await expect(page.getByText("Review board")).toBeVisible();
  await expect(page.getByRole("button", { name: /Unclear: modern/ })).toBeVisible();

  // highlight -> card jump
  await page.getByRole("button", { name: /Unclear: modern/ }).click();
  await expect(page.locator(".note-active")).toContainText("modern");

  // edit a label: make the budget Confirmed with a typed value
  const budget = page.locator("article", { hasText: "around 20k" }).first();
  await budget.getByLabel("Change label").selectOption("confirmed");
  await budget.getByLabel("Confirmed value").fill("INR 20000");
  await budget.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("edited by you").first()).toBeVisible();

  await page.locator("#copy-brief").click();
  const brief = await page.evaluate(() => navigator.clipboard.readText());
  expect(brief).toContain("Budget: INR 20000");
  expect(brief).toContain("To be confirmed");

  await page.locator("#copy-questions").click();
  const qs = await page.evaluate(() => navigator.clipboard.readText());
  expect(qs).toMatch(/1\. /);
});
