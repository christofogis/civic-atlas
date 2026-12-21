// A batch request to the Anthropic API refused because the account's monthly spending limit is reached
// ("You have reached your specified API usage limits. You will regain access on <date>"). That isn't
// a broken job: the AI step is skipped until the limit resets, with a warning in the run, rather than
// failing and opening an alert issue every run. Anything else still throws.
export async function batchRefused(res) {
  const body = (await res.text()).slice(0, 300);
  if (res.status === 400 && /usage limits/i.test(body)) {
    const until = body.match(/regain access on ([0-9-]+)/)?.[1];
    console.log(`::warning::AI summaries skipped: the Anthropic API spending limit is reached${until ? ` until ${until}` : ""}. Nothing was sent.`);
    process.exit(0);
  }
  throw new Error(`send batch: HTTP ${res.status} ${body}`);
}
