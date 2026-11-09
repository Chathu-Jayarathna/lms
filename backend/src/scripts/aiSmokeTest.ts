import dotenv from 'dotenv';
import path from 'path';
import OpenAI from 'openai';

// Ensure environment variables are loaded
dotenv.config();
if (!process.env.DATABASE_URL && !process.env.AI_PROVIDER) {
  dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
}

async function runSmokeTest() {
  const provider = (process.env.AI_PROVIDER || 'ollama').toLowerCase();

  console.log('====================================================');
  console.log('   TGL LMS - ACTIVE AI PROVIDER SMOKE TEST          ');
  console.log('====================================================');
  console.log(`Active Provider  : ${provider.toUpperCase()}`);

  if (provider === 'ollama') {
    const baseUrl = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
    const model = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

    console.log(`Ollama Base URL  : ${baseUrl}`);
    console.log(`Target Model     : ${model}`);
    console.log(`API Key Required : NO (Free local inference)`);
    console.log('\n[1/2] Checking local Ollama daemon & model availability...');

    let installedModels: string[] = [];
    try {
      const tagsRes = await fetch(`${baseUrl}/api/tags`, {
        signal: globalThis.AbortSignal.timeout(5000),
      });

      if (!tagsRes.ok) {
        console.error(`[ERROR] Ollama daemon responded with HTTP status ${tagsRes.status}`);
        process.exit(1);
      }

      const tagsData: any = await tagsRes.json();
      installedModels = (tagsData.models || []).map((m: any) => m.name);
      console.log(`Installed Models : [ ${installedModels.join(', ')} ]`);

      const modelFound = installedModels.some(
        (m: string) => m === model || m.startsWith(`${model}:`) || model.startsWith(`${m}:`)
      );

      if (!modelFound) {
        console.error(`\n[WARNING] Model "${model}" is not installed in local Ollama.`);
        console.error(`Run "ollama pull ${model}" to download this model.\n`);
        process.exit(1);
      }

      console.log(`Model Check      : PASSED ("${model}" is available locally)`);
    } catch (err: any) {
      console.error(`\n[ERROR] Could not connect to local Ollama server at ${baseUrl}.`);
      console.error(`Reason: ${err.message}`);
      console.error('Make sure the Ollama background service is running ("ollama serve").\n');
      process.exit(1);
    }

    console.log('\n[2/2] Sending live chat completion to local model...');
    const testPrompt = 'In two concise sentences, explain why active listening is essential in professional team communication.';
    console.log(`Prompt: "${testPrompt}"\n`);

    const startTime = Date.now();
    try {
      const chatRes = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content: 'You are the TGL AI Academic Assistant. Provide concise, high-impact vocational guidance.',
            },
            {
              role: 'user',
              content: testPrompt,
            },
          ],
          stream: false,
          options: {
            temperature: 0.3,
            num_predict: 250,
          },
        }),
        signal: globalThis.AbortSignal.timeout(90000),
      });

      const latencyMs = Date.now() - startTime;

      if (!chatRes.ok) {
        const errorText = await chatRes.text().catch(() => '');
        console.error(`[ERROR] Ollama API returned status ${chatRes.status}: ${errorText}`);
        process.exit(1);
      }

      const chatData: any = await chatRes.json();
      const outputText = chatData?.message?.content?.trim();

      console.log('====================================================');
      console.log(`[RESULT] SUCCESS: Real local model response in ${latencyMs}ms`);
      console.log(`[MODEL]  ${chatData.model || model}`);
      console.log('----------------------------------------------------');
      console.log(outputText);
      console.log('====================================================');
      console.log('Local Ollama integration verified! No cloud API tokens consumed.\n');
      process.exit(0);
    } catch (err: any) {
      const latencyMs = Date.now() - startTime;
      console.error(`\n[ERROR] Local inference failed after ${latencyMs}ms: ${err.message}`);
      process.exit(1);
    }
  } else if (provider === 'openai') {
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
    console.log(`Key Configured   : ${isConfigured ? 'YES' : 'NO (Standby)'}`);

    if (!isConfigured) {
      console.log('\n[STANDBY NOTICE]');
      console.log('OPENAI_API_KEY is not configured.');
      process.exit(0);
    }

    try {
      const openai = new OpenAI({ apiKey });
      const startTime = Date.now();
      const completion = await openai.chat.completions.create({
        model,
        messages: [{ role: 'user', content: 'Say hello in one short sentence.' }],
        max_tokens: 50,
      });
      const latencyMs = Date.now() - startTime;
      console.log(`[SUCCESS] OpenAI responded in ${latencyMs}ms:`);
      console.log(completion.choices[0]?.message?.content);
      process.exit(0);
    } catch (err: any) {
      console.error(`[ERROR] OpenAI request failed: ${err.message}`);
      process.exit(1);
    }
  } else {
    console.error(`[ERROR] Unknown AI_PROVIDER: "${provider}". Expected "ollama" or "openai".`);
    process.exit(1);
  }
}

runSmokeTest().catch((err) => {
  console.error('Unhandled smoke test error:', err);
  process.exit(1);
});
