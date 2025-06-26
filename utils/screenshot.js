import { mkdir } from 'fs/promises';
import { dirname } from 'path';

export async function takeScreenshot(page, filename, options = {}) {
  const screenshotDir = process.env.SCREENSHOT_DIR || './screenshots';
  const fullPath = `${screenshotDir}/${filename}`;
  
  try {
    await mkdir(dirname(fullPath), { recursive: true });
    await page.screenshot({ path: fullPath, fullPage: true, ...options });
    console.log(`Screenshot saved: ${fullPath}`);
    return fullPath;
  } catch (error) {
    console.error(`Failed to take screenshot: ${error.message}`);
    throw error;
  }
}