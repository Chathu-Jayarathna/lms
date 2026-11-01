import dotenv from 'dotenv';
import path from 'path';
import OpenAI from 'openai';

// Ensure environment variables are loaded
dotenv.config();
if (!process.env.OPENAI_API_KEY) {
  dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
}

async function runSmokeTest() {
  console.log('====================================================');
  console.log('   TGL LMS - REAL OPENAI PROVIDER SMOKE TEST        ');
  console.log('====================================================');

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const isConfigured = Boolean(
    apiKey &&
    apiKey.trim() !== '' &&
    apiKey !== 'placeholder-key' &&
    apiKey !== 'your_openai_api_key_here' &&
    apiKey !== 'mock-or-placeholder-key-for-local-dev' &&
    !apiKey.includes('placeholder')
  );

  console.log(`Configured Model : ${model}`);
  console.log(`Key Configured   : ${isConfigured ? 'YES (Valid non-placeholder key detected)' : 'NO (Standby Mode)'}`);

  if (!isConfigured) {
    console.log('\n[STANDBY NOTICE]');
    console.log('OPENAI_API_KEY is currently set to a development placeholder or is empty.');
    console.log('The LMS is functioning in standby mode, gracefully communicating provider unavailability.');
    console.log('To activate genuine OpenAI completions:');
    console.log('  1. Obtain an API key from https://platform.openai.com/api-keys');
    console.log('  2. Configure OPENAI_API_KEY in backend/.env');
    console.log('  3. Refer to docs/production-remediation/OPENAI_SETUP.md for full instructions.\n');
    process.exit(0);
  }

  console.log('\n[CONNECTING TO OPENAI API...]');
  const startTime = Date.now();

  try {
    const openai = new OpenAI({
      apiKey: apiKey,
      timeout: 25000,
      maxRetries: 1,
    });

    const completion = await openai.chat.completions.create({
      model: model,
      messages: [
        {
          role: 'system',
          content: 'You are the TGL AI Academic Tutor. Provide a concise, professional pedagogical response.',
        },
        {
          role: 'user',
          content: 'In 2 sentences, explain why critical thinking is essential in modern workplace problem-solving.',
        },
      ],
      temperature: 0.3,
      max_tokens: 150,
    });

    const durationMs = Date.now() - startTime;
    const answer = completion.choices[0]?.message?.content?.trim();

    console.log(`[HTTP 200 OK] Response received in ${durationMs}ms`);
    console.log('\n--- MODEL RESPONSE ---');
    console.log(answer);
    console.log('----------------------\n');
    console.log('[RESULT] SUCCESS: Real OpenAI completion verified end-to-end!');
    console.log('====================================================\n');
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    console.error(`\n[ERROR] OpenAI request failed after ${durationMs}ms:`, err?.message || err);
    if (err?.status === 401) {
      console.error('Diagnostic: The provided OPENAI_API_KEY was rejected by OpenAI (HTTP 401 Unauthorized). Please check your key at https://platform.openai.com/api-keys');
    } else if (err?.status === 429) {
      console.error('Diagnostic: OpenAI returned HTTP 429 (Rate Limit or Quota Exceeded). Ensure your OpenAI account has available credits or an active billing plan.');
    }
    process.exit(1);
  }
}

runSmokeTest();
