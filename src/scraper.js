import { launchBrowser, getBrowserConfig } from '../config/browser.js';
import { takeScreenshot } from '../utils/screenshot.js';
import { retryWithBackoff, sanitizeFilename } from '../utils/helpers.js';

export class WebScraper {
  constructor(options = {}) {
    this.browser = null;
    this.context = null;
    this.page = null;
    this.options = options;
  }

  async init() {
    this.browser = await launchBrowser(this.options.launchOptions);
    const config = getBrowserConfig();
    
    this.context = await this.browser.newContext({
      userAgent: config.userAgent,
      viewport: config.viewport,
      ...this.options.contextOptions
    });
    
    this.context.setDefaultTimeout(config.defaultTimeout);
    this.context.setDefaultNavigationTimeout(config.navigationTimeout);
    
    this.page = await this.context.newPage();
  }

  async navigate(url) {
    if (!this.page) {
      throw new Error('Scraper not initialized. Call init() first.');
    }
    
    await retryWithBackoff(async () => {
      await this.page.goto(url, { waitUntil: 'networkidle' });
    });
  }

  async scrapeText(selector) {
    await this.page.waitForSelector(selector);
    return await this.page.textContent(selector);
  }

  async scrapeAllText(selector) {
    await this.page.waitForSelector(selector);
    const elements = await this.page.$$(selector);
    return await Promise.all(elements.map(el => el.textContent()));
  }

  async scrapeAttribute(selector, attribute) {
    await this.page.waitForSelector(selector);
    return await this.page.getAttribute(selector, attribute);
  }

  async scrapeTable(tableSelector) {
    await this.page.waitForSelector(tableSelector);
    
    return await this.page.evaluate((selector) => {
      const table = document.querySelector(selector);
      const rows = Array.from(table.querySelectorAll('tr'));
      
      return rows.map(row => {
        const cells = Array.from(row.querySelectorAll('td, th'));
        return cells.map(cell => cell.textContent.trim());
      });
    }, tableSelector);
  }

  async screenshot(filename) {
    const sanitized = sanitizeFilename(filename);
    return await takeScreenshot(this.page, sanitized);
  }

  async fillForm(formData) {
    for (const [selector, value] of Object.entries(formData)) {
      await this.page.fill(selector, value);
    }
  }

  async click(selector) {
    await this.page.click(selector);
  }

  async waitForNavigation(options = {}) {
    await this.page.waitForNavigation(options);
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}