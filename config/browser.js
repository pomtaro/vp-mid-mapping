import { chromium, firefox, webkit } from 'playwright';
import dotenv from 'dotenv';

dotenv.config();

const browserTypes = {
  chromium,
  firefox,
  webkit
};

export async function launchBrowser(options = {}) {
  const browserType = process.env.BROWSER || 'chromium';
  const browser = browserTypes[browserType];
  
  if (!browser) {
    throw new Error(`Unknown browser type: ${browserType}`);
  }

  const defaultOptions = {
    headless: process.env.HEADLESS === 'true',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  };

  return await browser.launch({ ...defaultOptions, ...options });
}

export function getBrowserConfig() {
  return {
    defaultTimeout: parseInt(process.env.DEFAULT_TIMEOUT || '30000'),
    navigationTimeout: parseInt(process.env.NAVIGATION_TIMEOUT || '60000'),
    userAgent: process.env.USER_AGENT || undefined,
    viewport: { width: 1920, height: 1080 }
  };
}