import { WebScraper } from '../scraper.js';

async function basicScrapingExample() {
  const scraper = new WebScraper();
  
  try {
    console.log('Initializing browser...');
    await scraper.init();
    
    console.log('Navigating to example.com...');
    await scraper.navigate('https://example.com');
    
    console.log('Taking screenshot...');
    await scraper.screenshot('example-homepage.png');
    
    console.log('Scraping page title...');
    const title = await scraper.scrapeText('h1');
    console.log(`Page title: ${title}`);
    
    console.log('Scraping paragraph text...');
    const paragraphs = await scraper.scrapeAllText('p');
    console.log('Paragraphs found:');
    paragraphs.forEach((p, index) => {
      console.log(`${index + 1}: ${p}`);
    });
    
  } catch (error) {
    console.error('Scraping failed:', error);
  } finally {
    await scraper.close();
    console.log('Browser closed.');
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  basicScrapingExample();
}