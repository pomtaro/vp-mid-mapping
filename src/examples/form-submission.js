import { WebScraper } from '../scraper.js';

async function formSubmissionExample() {
  const scraper = new WebScraper({
    launchOptions: { headless: false }
  });
  
  try {
    console.log('Initializing browser...');
    await scraper.init();
    
    console.log('Navigating to form page...');
    await scraper.navigate('https://www.google.com');
    
    console.log('Filling search form...');
    await scraper.fillForm({
      'textarea[name="q"]': 'Playwright web scraping'
    });
    
    console.log('Submitting form...');
    await Promise.all([
      scraper.page.keyboard.press('Enter'),
      scraper.waitForNavigation()
    ]);
    
    console.log('Taking screenshot of results...');
    await scraper.screenshot('google-search-results.png');
    
    console.log('Scraping search results...');
    await scraper.page.waitForSelector('h3');
    const results = await scraper.scrapeAllText('h3');
    
    console.log('Search results:');
    results.slice(0, 5).forEach((result, index) => {
      console.log(`${index + 1}: ${result}`);
    });
    
  } catch (error) {
    console.error('Form submission failed:', error);
  } finally {
    await scraper.close();
    console.log('Browser closed.');
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  formSubmissionExample();
}