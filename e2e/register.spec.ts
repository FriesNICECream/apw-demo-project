import { expect, test, type Page } from "@playwright/test";

const endpoint = "**/api/v1/auth/register";

function registration(page: Page) {
  const username = page.getByLabel("用户名", { exact: true });
  const password = page.getByLabel("密码", { exact: true });
  const confirmation = page.getByLabel("确认密码", { exact: true });
  return {
    username,
    password,
    confirmation,
    submit: page.getByRole("button", { name: "注册", exact: true }),
    async fill(name: string, secret: string, repeat = secret) {
      // 登录页也有用户名和密码，等待注册页独有的字段出现。
      await expect(confirmation).toBeVisible();
      await username.fill(name);
      await password.fill(secret);
      await confirmation.fill(repeat);
    },
  };
}

test("从登录页注册，重名不覆盖账号，手动登录后恢复会话并退出", async ({ page }) => {
  const name = "New_" + crypto.randomUUID();
  const secret = " " + crypto.randomUUID() + " ";
  await page.goto("/login");
  await page.getByRole("link", { name: "立即注册" }).click();
  await expect(page).toHaveURL("/register");
  const form = registration(page);
  await expect(form.submit).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("register.png") });
  await form.fill("  " + name + "  ", secret);
  const created = page.waitForResponse(endpoint);
  await form.submit.click();
  const response = await created;
  expect(response.status()).toBe(201);
  expect(Object.keys(response.request().postDataJSON()).sort()).toEqual(["password", "username"]);
  // 跳转会释放响应体，公开字段由后端 test_register 校验。
  await expect(page).toHaveURL("/login?registered=1");
  await expect(page.getByText("注册成功，请登录")).toBeVisible();
  expect((await page.request.get("/api/v1/auth/me")).status()).toBe(401);

  await page.getByRole("link", { name: "立即注册" }).click();
  await form.fill(name, crypto.randomUUID());
  const duplicate = page.waitForResponse(endpoint);
  await form.submit.click();
  expect((await duplicate).status()).toBe(409);
  await expect(page.getByText("用户名已被占用")).toBeVisible();
  await expect(form.submit).toBeEnabled();
  await page.getByRole("link", { name: "立即登录" }).click();
  await expect(page).toHaveURL("/login");
  await form.username.fill(name);
  await form.password.fill(secret);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page).toHaveURL("/");
  await page.reload();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.goto("/register");
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.request.get("/api/v1/auth/me")).status()).toBe(401);
});

test("无效用户名、密码和确认密码不触发请求", async ({ page }) => {
  let requests = 0;
  await page.route(endpoint, (route) => {
    requests++;
    return route.abort();
  });
  await page.goto("/register");
  const form = registration(page);
  const valid = crypto.randomUUID();
  for (const name of ["   ", "a".repeat(65), "a\u0007b"]) {
    await form.fill(name, valid);
    await form.submit.click();
    await expect(form.username).toHaveAttribute("aria-invalid", "true");
  }
  for (const secret of ["a".repeat(7), " ".repeat(8), "a".repeat(1025)]) {
    await form.fill("test", secret);
    await form.submit.click();
    await expect(form.password).toHaveAttribute("aria-invalid", "true");
  }
  await form.fill("test", valid, valid + " ");
  await form.submit.click();
  await expect(form.confirmation).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("两次输入的密码不一致")).toBeVisible();
  expect(requests).toBe(0);
});

test("提交中禁用注册，限流、服务异常和断网后允许重试", async ({ page }) => {
  let requests = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(endpoint, async (route) => {
    requests++;
    if (requests === 1) {
      await pending;
      return route.fulfill({
        status: 429,
        json: { code: "RATE_LIMITED", message: "尝试过于频繁，请稍后再试" },
      });
    }
    if (requests === 2) {
      return route.fulfill({
        status: 503,
        json: { code: "SERVICE_UNAVAILABLE", message: "服务暂不可用，请稍后重试" },
      });
    }
    return route.abort("failed");
  });
  await page.goto("/register");
  const form = registration(page);
  await form.fill("a", "b".repeat(8));
  await form.submit.click();
  try {
    await expect(page.locator("button[type=submit]")).toBeDisabled();
    await expect.poll(() => requests).toBe(1);
  } finally {
    release();
  }
  await expect(page.getByRole("alert").filter({ hasText: "频繁" })).toBeVisible();
  await form.fill("a".repeat(64), "b".repeat(1024));
  await form.submit.click();
  await expect(page.getByRole("alert").filter({ hasText: /服务/ })).toBeVisible();
  await form.submit.click();
  await expect(page.getByRole("alert").filter({ hasText: "尝试登录" })).toBeVisible();
  await expect(form.submit).toBeEnabled();
  await expect(page).toHaveURL("/register");
  expect(requests).toBe(3);
});
