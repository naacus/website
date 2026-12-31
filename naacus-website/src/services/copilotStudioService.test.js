// The chat gets short-lived Direct Line tokens from our server and keeps them fresh.
const TOKEN_URL = 'https://example.test/api/chat-token';

function loadService() {
  let service;
  jest.isolateModules(() => {
    process.env.REACT_APP_COPILOT_TOKEN_ENDPOINT = TOKEN_URL;
    service = require('./copilotStudioService').default;
  });
  return service;
}

function json(body, ok = true) {
  return Promise.resolve({ ok, statusText: ok ? 'OK' : 'Forbidden', json: () => Promise.resolve(body) });
}

describe('copilotStudioService tokens', () => {
  let service;
  let calls;

  beforeEach(() => {
    calls = [];
    let n = 0;
    global.fetch = jest.fn((url, options = {}) => {
      calls.push({ url: String(url), auth: options.headers && options.headers.Authorization });
      if (String(url) === TOKEN_URL) { n += 1; return json({ token: `server-${n}`, expires_in: 1800 }); }
      if (String(url).endsWith('/conversations')) return json({ conversationId: `conv-${n}` });
      if (String(url).endsWith('/tokens/refresh')) return json({ token: 'refreshed', expires_in: 1800 });
      if (String(url).includes('/activities')) return json({ id: 'a1', activities: [], watermark: '1' });
      return json({});
    });
    service = loadService();
  });

  afterEach(() => {
    delete process.env.REACT_APP_COPILOT_TOKEN_ENDPOINT;
    delete global.fetch;
  });

  it('starts with a server-issued token, never a secret', async () => {
    await service.startConversation();
    expect(calls[0].url).toBe(TOKEN_URL);
    expect(calls[1].auth).toBe('Bearer server-1');
    expect(service.conversationId).toBe('conv-1');
  });

  it('refreshes a token that is about to expire', async () => {
    await service.startConversation();
    service.tokenExpiresAt = Date.now() + 60000;
    await service.sendMessage('hello');
    expect(calls.map((c) => c.url).some((u) => u.endsWith('/tokens/refresh'))).toBe(true);
    expect(calls[calls.length - 1].auth).toBe('Bearer refreshed');
  });

  it('starts over when the token expires while a refresh is failing', async () => {
    await service.startConversation();
    service.tokenExpiresAt = Date.now() + 60000;
    global.fetch.mockImplementationOnce(() => {
      service.tokenExpiresAt = Date.now() - 1;
      return json({}, false);
    });
    await service.sendMessage('hello');
    expect(service.conversationId).toBe('conv-2');
    expect(calls[calls.length - 1].auth).toBe('Bearer server-2');
  });

  it('starts a new conversation when the token has expired', async () => {
    await service.startConversation();
    service.tokenExpiresAt = Date.now() - 1000;
    service.watermark = '9';
    await service.sendMessage('hello');
    expect(calls.map((c) => c.url).some((u) => u.endsWith('/tokens/refresh'))).toBe(false);
    expect(service.conversationId).toBe('conv-2');
    expect(calls[calls.length - 1].url).toContain('/conversations/conv-2/activities');
    expect(calls[calls.length - 1].auth).toBe('Bearer server-2');
  });

  it('overlapping calls after expiry share one new conversation', async () => {
    await service.startConversation();
    service.tokenExpiresAt = Date.now() - 1000;
    await Promise.all([service.sendMessage('one'), service.sendMessage('two'), service.getMessages()]);
    expect(calls.filter((c) => c.url === TOKEN_URL)).toHaveLength(2);
    expect(service.conversationId).toBe('conv-2');
    const activityCalls = calls.filter((c) => c.url.includes('/activities'));
    expect(activityCalls.every((c) => c.url.includes('/conversations/conv-2/'))).toBe(true);
  });

  it('drops a late poll answer from a conversation that was replaced', async () => {
    await service.startConversation();
    let answerOld;
    global.fetch.mockImplementationOnce(() => new Promise((resolve) => { answerOld = resolve; }));
    const poll = service.getMessages();
    await new Promise((r) => setTimeout(r, 0));
    await service.restartConversation();
    service.watermark = 'new-1';
    answerOld({ ok: true, json: () => Promise.resolve({
      watermark: 'old-9',
      activities: [{ id: 'x', type: 'message', from: { id: 'bot' }, text: 'old reply' }],
    }) });
    await expect(poll).resolves.toEqual([]);
    expect(service.watermark).toBe('new-1');
    expect(service.conversationId).toBe('conv-2');
  });

  it('keeps the conversation when a refresh fails while the token still works', async () => {
    await service.startConversation();
    global.fetch.mockImplementationOnce(() => json({}, false));
    service.tokenExpiresAt = Date.now() + 60000;
    await service.getMessages();
    expect(service.conversationId).toBe('conv-1');
    expect(service.token).toBe('server-1');
    await service.getMessages();
    expect(service.token).toBe('refreshed');
    expect(service.conversationId).toBe('conv-1');
  });
});
