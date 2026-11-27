const { chromium } = require('../../backend/target/ui-check/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = 'http://127.0.0.1:5173';

async function main() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext({
    viewport: { width: 1440, height: 1000 },
  })));
  const pages = await Promise.all(contexts.map(context => context.newPage()));
  const [student, lecturer, admin] = pages;
  const errors = [];
  for (const page of pages) page.on('pageerror', error => errors.push(error.message));
  const visible = locator => locator.filter({ visible: true }).first();

  async function login(page, user, password) {
    await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#username').fill(user);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL(url => url.pathname !== '/login');
  }

  try {
    await login(student, process.env.TEST_STUDENT_B, process.env.TEST_ACCOUNT_PASSWORD);
    await visible(student.getByRole('button', { name: 'Tài liệu', exact: true })).click();
    await student.getByRole('button', { name: 'Đóng góp tài liệu' }).click();
    const form = student.getByRole('form', { name: 'Đóng góp tài liệu' });
    const title = 'Browser persistent resource ' + Date.now();
    await form.getByLabel('Tên tài liệu', { exact: true }).fill(title);
    await form.locator('select').first().selectOption('SQL101');
    await form.getByLabel('Mô tả', { exact: true }).fill('Browser cross role SQL document');
    await form.locator('input[type=file]').setInputFiles({
      name: 'browser-resource.pdf', mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\nBrowser resource bytes'),
    });
    await form.getByRole('button', { name: 'Chia sẻ tài liệu', exact: true }).click();
    await student.getByRole('heading', { name: title, exact: true }).waitFor();

    const searchResponse = student.waitForResponse(response =>
      response.url().includes('/api/v1/resources?') &&
      new URL(response.url()).searchParams.get('keyword') === title && response.status() === 200);
    await student.getByPlaceholder('Tìm kiếm theo tên tài liệu, môn học (#CS311, CMU-SE)...').fill(title);
    await searchResponse;
    await student.getByRole('combobox', { name: 'Lọc theo môn học', exact: true }).click();
    await student.getByRole('option', { name: /SQL101/ }).click();
    await student.getByRole('heading', { name: title, exact: true }).waitFor();
    const downloadPromise = student.waitForEvent('download');
    await student.getByRole('button', { name: 'Tải xuống', exact: true }).first().click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'browser-resource.pdf');
    assert.ok(fs.readFileSync(await download.path(), 'utf8').includes('Browser resource bytes'));

    await login(lecturer, process.env.TEST_LECTURER, process.env.TEST_ACCOUNT_PASSWORD);
    await lecturer.getByText(process.env.TEST_LECTURER, { exact: true }).first().waitFor();
    await visible(lecturer.getByRole('button', { name: 'Kho tài liệu', exact: true })).click();
    await lecturer.getByRole('heading', { name: title, exact: true }).waitFor();
    const previewResponse = lecturer.waitForResponse(response =>
      response.url().includes('/file') && response.status() === 200);
    await lecturer.getByRole('button', { name: 'Xem trước', exact: true }).first().click();
    await previewResponse;
    await lecturer.getByRole('button', { name: 'Báo cáo tài liệu', exact: true }).first().click();
    await lecturer.getByLabel('Lý do báo cáo tài liệu').fill('Browser document report');
    await lecturer.getByRole('button', { name: 'Gửi báo cáo', exact: true }).click();
    await lecturer.getByText('Đã lưu báo cáo tài liệu.', { exact: true }).waitFor();

    await login(admin, process.env.TEST_ADMIN_EMAIL, process.env.TEST_ADMIN_PASSWORD);
    await visible(admin.getByRole('button', { name: 'Tài liệu', exact: true })).click();
    await admin.getByRole('button').filter({ hasText: title }).click();
    await admin.getByRole('button', { name: 'Ẩn tài liệu', exact: true }).click();
    await admin.getByText('Đang ẩn', { exact: true }).waitFor();
    await student.reload({ waitUntil: 'domcontentloaded' });
    await visible(student.getByRole('button', { name: 'Tài liệu', exact: true })).click();
    await student.getByRole('heading', { name: 'Kho Tài Liệu Học Thuật DTU (Resource Hub)', exact: true }).waitFor();
    await student.getByText('SQL persistent resource', { exact: true }).first().waitFor();
    assert.equal(await student.getByRole('heading', { name: title, exact: true }).count(), 0);
    assert.equal(errors.length, 0, errors.join('\n'));
    await admin.waitForFunction(() => document.querySelector('.sa-workspace').getBoundingClientRect().left >=
      document.querySelector('.sa-sidebar').getBoundingClientRect().right);
    await admin.screenshot({ path: 'target/ui-check/resource-admin.png', fullPage: true, animations: 'disabled' });
    console.log('PASSED browser upload, server search/subject filter, named file download, cross-role preview, report, admin hide, refresh');
  } catch (error) {
    for (const [index, page] of pages.entries()) {
      console.error('PAGE', index, (await page.locator('body').innerText()).slice(-4000));
      await page.screenshot({ path: 'target/ui-check/resource-failure-' + index + '.png', fullPage: true });
    }
    throw error;
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
