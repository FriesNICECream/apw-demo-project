import { test, expect, type Page } from "@playwright/test";

function loginForm(page: Page) {
  return {
    username: page.getByLabel("用户名", { exact: true }),
    password: page.getByLabel("密码", { exact: true }),
    submit: page.getByRole("button", { name: "登录", exact: true }),
  };
}

async function checkWidth(page: Page) {
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fits).toBe(true);
}

test("访客重定向，必填校验和密码可见性", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  const form = loginForm(page);
  await expect(form.submit).toBeVisible();
  await checkWidth(page);
  await page.screenshot({ path: test.info().outputPath("login.png") });
  await form.submit.click();
  await expect(page.getByText("请输入用户名", { exact: true })).toBeVisible();
  await expect(page.getByText("请输入密码", { exact: true })).toBeVisible();

  await form.password.fill("visibility-test");
  await expect(form.password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "显示密码" }).click();
  await expect(form.password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "隐藏密码" }).click();
  await expect(form.password).toHaveAttribute("type", "password");
});

test("认证失败时保留登录页并提示错误", async ({ page }) => {
  await page.goto("/login");
  const form = loginForm(page);
  await form.username.fill("missing-" + crypto.randomUUID());
  await form.password.fill("invalid-password");
  const result = page.waitForResponse("**/api/v1/auth/login");
  await form.submit.click();
  const response = await result;
  expect(response.status()).toBe(401);
  const { message } = await response.json();
  await expect(page.getByText(message, { exact: true })).toBeVisible();
  await expect(page).toHaveURL("/login");
  await expect(form.submit).toBeEnabled();
});

test("网络中断时显示提示并允许重试", async ({ page }) => {
  await page.route("**/api/v1/auth/login", (route) => route.abort("failed"));
  await page.goto("/login");
  const form = loginForm(page);
  await form.username.fill("offline-user");
  await form.password.fill("offline-password");
  await form.submit.click();
  await expect(page.getByText(/暂时无法连接服务/)).toBeVisible();
  await expect(form.submit).toBeEnabled();
  await expect(page).toHaveURL("/login");
});

test("回车登录，刷新恢复，已登录重定向和退出", async ({ page }) => {
  const { E2E_USERNAME, E2E_PASSWORD } = process.env;
  if (!E2E_USERNAME || !E2E_PASSWORD) {
    throw new Error("请设置专用测试账号 E2E_USERNAME 和 E2E_PASSWORD");
  }
  await page.goto("/login");
  const form = loginForm(page);
  await form.username.fill(E2E_USERNAME);
  await form.password.fill(E2E_PASSWORD);
  await form.password.press("Enter");

  const heading = page.getByRole("heading", { name: "敬请期待" });
  await expect(page).toHaveURL("/");
  await expect(heading).toBeVisible();
  await expect(page.getByText(E2E_USERNAME, { exact: true })).toBeVisible();
  await checkWidth(page);
  await page.screenshot({ path: test.info().outputPath("home.png") });
  await page.reload();
  await expect(heading).toBeVisible();
  await page.goto("/login");
  await expect(page).toHaveURL("/");
  await expect(heading).toBeVisible();

  const logout = page.waitForResponse("**/api/v1/auth/logout");
  await page.getByRole("button", { name: "退出登录" }).click();
  expect((await logout).status()).toBe(204);
  await expect(page).toHaveURL("/login");
  const me = await page.request.get("/api/v1/auth/me");
  expect(me.status()).toBe(401);
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(form.submit).toBeVisible();
});
