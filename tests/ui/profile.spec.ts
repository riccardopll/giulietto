import { expect, type Route } from "@playwright/test";
import { test } from "./helpers";

test("profile edits recover from failed saves and stats loads without shifting layout", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open your profile" }).click();
  await page.getByRole("button", { name: "Change name", exact: true }).click();
  await page.getByLabel("New name").fill("bot_1");
  await expect(page.getByRole("radio")).toHaveCount(0);
  let statsRefresh: Route | undefined;
  await page.route("**/api/stats", (route) => {
    statsRefresh = route;
  });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Change name" })).toBeHidden();
  await expect.poll(() => !!statsRefresh).toBe(true);

  await page.getByRole("button", { name: "Edit your avatar", exact: true }).click();
  await expect(page.getByLabel("New name")).toHaveCount(0);
  await page.getByRole("radio", { name: "King of Cups", exact: true }).check();
  const avatarDialog = page.getByRole("dialog", { name: "Choose your avatar" });
  await expect(avatarDialog).toHaveCSS("opacity", "1");
  const dialogBounds = await avatarDialog.boundingBox();
  await page.route(
    "**/api/profile",
    (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "profileFailed" }),
      }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.locator("[role=alert]").filter({ hasText: "Could not save your profile." }),
  ).toBeVisible();
  expect(await avatarDialog.boundingBox()).toEqual(dialogBounds);
  await statsRefresh!.fulfill({ status: 503 });
  await page.unroute("**/api/stats");
  const statsError = page
    .locator("[role=alert]")
    .filter({ hasText: "Could not load player stats." });
  await expect(statsError).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(avatarDialog).toBeHidden();
  await page.waitForLoadState("networkidle");

  const editName = page.getByRole("button", { name: "Change name", exact: true });
  const editAvatar = page.getByRole("button", { name: "Edit your avatar", exact: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  const avatarBounds = await editAvatar.boundingBox();
  await page.route("**/api/stats", (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.reload();
  await expect(statsError).toBeVisible();
  await expect(editName).toBeDisabled();
  await expect(editAvatar).toBeDisabled();
  await page.getByRole("main").evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
  });
  expect(await editAvatar.boundingBox()).toEqual(avatarBounds);
  let statsRetry: Route | undefined;
  await page.route(
    "**/api/stats",
    (route) => {
      statsRetry = route;
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByRole("button", { name: "Open your profile" }).click();
  await expect.poll(() => !!statsRetry).toBe(true);
  await expect(editName).toBeDisabled();
  await expect(editAvatar).toBeDisabled();
  await statsRetry!.continue();
  await expect(statsError).toBeHidden();
  await expect(editName).toHaveText("bot_1");
  await expect(editAvatar.locator("img")).toHaveAttribute("src", "/avatars/king-cups.webp");

  await editName.click();
  await page.getByLabel("New name").fill("bot_1");
  const nameSave = page.waitForResponse("**/api/profile");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await nameSave).request().postDataJSON()).toEqual({
    name: "bot_1",
    avatar: "king-cups",
  });
  await expect(page.getByRole("dialog", { name: "Change name" })).toBeHidden();
});

test("the profile does not move while a logged-in player's stats load", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: "giulietto-login", value: "1", url: baseURL! }]);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/stats", async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response, json: { ...(await response.json()), loggedIn: true } });
  });
  await page.goto("/?page=profile");
  await page.getByRole("main").evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
  });
  const avatar = page.getByRole("button", { name: "Edit your avatar", exact: true });
  const before = await avatar.boundingBox();
  release();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log in to keep your stats" })).toHaveCount(0);
  expect(await avatar.boundingBox()).toEqual(before);
});
