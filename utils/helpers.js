export async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function retryWithBackoff(fn, maxRetries = 3, initialDelay = 1000) {
  let lastError;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      console.warn(`Attempt ${i + 1} failed: ${error.message}`);
      
      if (i < maxRetries - 1) {
        const delayTime = initialDelay * Math.pow(2, i);
        console.log(`Retrying in ${delayTime}ms...`);
        await delay(delayTime);
      }
    }
  }
  
  throw lastError;
}

export function sanitizeFilename(filename) {
  const parts = filename.split('.');
  const extension = parts.length > 1 ? '.' + parts.pop() : '';
  const name = parts.join('.');
  return name.replace(/[^a-z0-9]/gi, '_').toLowerCase() + extension;
}