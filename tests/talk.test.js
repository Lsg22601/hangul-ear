// Диалог с ИИ: что уходит в запрос, как чинится ответ, как сохраняется разговор.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mem = new Map();
vi.stubGlobal('localStorage', { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) });
const { normalizeReview, normalizeTurn, talkPrompt, talkSystem, TalkReviewSchema, TalkTurnSchema, TALK_EXAMPLE, REVIEW_EXAMPLE } = await import('../src/lib/talk');
const { addTalkTurn, dayPoints, finishTalk, fmtDay, freshState, getState, replaceState, startTalk } = await import('../src/lib/storage');
const { setKey, setProvider } = await import('../src/lib/aiSettings');
const { talkReview, talkTurn } = await import('../src/lib/aiIndex');
const { MAX_TURNS, TALKS } = await import('../src/data/talks');

const talk = TALKS[0];
const turn = { ko: '어디에서 왔어요?', ru: 'Откуда вы?', goals: [0], hints: [], finished: false };
const reply = (content, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(status < 400 ? { choices: [{ message: { content }, finish_reason: 'stop' }] } : { error: { message: content } }) });

beforeEach(() => { replaceState(freshState()); });

describe('ответ модели', () => {
  it('примеры для DeepSeek подходят под схему', () => {
    expect(TalkTurnSchema.safeParse(JSON.parse(TALK_EXAMPLE)).success).toBe(true);
    expect(TalkReviewSchema.safeParse(JSON.parse(REVIEW_EXAMPLE)).success).toBe(true);
  });
  it('номера задач приводятся к списку, лишнее отбрасывается', () => {
    expect(normalizeTurn({ reply_ko: '네', goals_done: [1, '3', 3, 0, 9, 'x'], hints: [{ ko: 'hello' }, { ko: '네', ru: 'да' }] })).toEqual(
      { ko: '네', ru: '', goals: [0, 2], hints: [{ ko: '네', ru: 'да' }], finished: false });
  });
  it('ответ без корейского текста не принимается', () => {
    for (const bad of [null, {}, { reply_ko: 'Hello' }, []]) expect(normalizeTurn(bad)).toBe(null);
    for (const bad of [null, {}, { summary: '' }]) expect(normalizeReview(bad)).toBe(null);
  });
  it('исправление, которое отличается только пробелом или знаком, не считается ошибкой', () => {
    const r = normalizeReview({ summary: 'ок', mistakes: [{ said: '커피주세요', better: '커피 주세요.', why: '' }, { said: '하나 잔', better: '한 잔', why: 'счёт' }] });
    expect(r.mistakes).toEqual([{ said: '하나 잔', better: '한 잔', why: 'счёт' }]);
    expect([r.good, r.words, r.tip]).toEqual([[], [], '']);
  });
});

describe('запрос', () => {
  it('в нём есть роль, задачи, уровень и вся переписка', () => {
    expect(talkSystem({ talk, level: 2 })).toMatch(new RegExp(`${talk.role}[\\s\\S]*${talk.goals[2]}[\\s\\S]*2급`));
    expect(talkSystem({ talk, level: 6 })).not.toContain('undefined');
    const p = talkPrompt({ lines: [{ who: 'ai', ko: '이름이 뭐예요?' }, { who: 'me', ko: '안나예요' }], text: '반가워요' });
    expect(p).toContain('Персонаж: 이름이 뭐예요?\nУченик: 안나예요');
    expect(p).not.toContain('последняя');
  });
  it('на последней реплике ИИ просят попрощаться', () => {
    const lines = Array.from({ length: MAX_TURNS - 1 }, () => ({ who: 'me', ko: '네' }));
    expect(talkPrompt({ lines, text: '네' })).toContain('finished = true');
  });

  it.each(['deepseek', 'qwen'])('%s: ход и разбор', async (p) => {
    setProvider(p); setKey(p, 'test-key');
    const f = vi.fn().mockResolvedValueOnce(reply(TALK_EXAMPLE)).mockResolvedValueOnce(reply(REVIEW_EXAMPLE));
    vi.stubGlobal('fetch', f);
    expect(await talkTurn({ talk, level: 1, lines: [], text: '네' })).toMatchObject({ ko: '네, 여기서 드세요?', goals: [0], finished: false });
    expect((await talkReview({ talk, level: 1, lines: [] })).mistakes[0].better).toBe('커피 한 잔 주세요');
    expect(JSON.parse(f.mock.calls[0][1].body).messages.at(-1).content).toContain('네');
  });
  it('неверный ключ и нечитаемый ответ дают понятную ошибку', async () => {
    setProvider('deepseek'); setKey('deepseek', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply('bad key', 401)));
    await expect(talkTurn({ talk, level: 1, lines: [], text: '네' })).rejects.toMatchObject({ code: 'auth' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply('не JSON')));
    await expect(talkTurn({ talk, level: 1, lines: [], text: '네' })).rejects.toMatchObject({ code: 'parse' });
  });
  it('Claude: ход разговора через SDK', async () => {
    setProvider('claude'); setKey('claude', 'sk-ant-test');
    vi.stubGlobal('window', { document: {} }); vi.stubGlobal('navigator', { userAgent: 'test' });
    const body = { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: TALK_EXAMPLE }], usage: { input_tokens: 1, output_tokens: 1 } };
    const f = vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', f);
    expect(await talkTurn({ talk, level: 1, lines: [], text: '안녕하세요' })).toMatchObject({ ko: '네, 여기서 드세요?', goals: [0] });
    const sent = JSON.parse(f.mock.calls[0][1].body);
    expect(sent.output_config.effort).toBe('low');
    expect(sent.output_config.format.type).toBe('json_schema');
    expect(sent.messages[0].content).toContain('안녕하세요');
  });
});

describe('сохранение разговора', () => {
  it('ход, очки и завершение', () => {
    startTalk('meet', 1, talk.open);
    const { at } = getState().talks.meet.draft;
    addTalkTurn('meet', at, '저는 안나예요', turn);
    addTalkTurn('meet', at, '러시아에서 왔어요', { ...turn, goals: [1] });
    const d = getState().talks.meet.draft;
    expect(d.lines.map((l) => l.who)).toEqual(['ai', 'me', 'ai', 'me', 'ai']);
    expect(d.goals).toEqual([0, 1]);
    expect(dayPoints(getState(), fmtDay(new Date()))).toBe(4);
    finishTalk('meet', at, { summary: 'ок' });
    expect(getState().talks.meet).toMatchObject({ n: 1, last: { goals: [0, 1], review: { summary: 'ок' } } });
    expect(getState().talks.meet.draft).toBeUndefined();
  });
  it('запоздалый ответ не попадает в новый разговор', () => {
    startTalk('meet', 1, talk.open);
    const old = getState().talks.meet.draft.at;
    addTalkTurn('meet', old - 1, '네', turn);
    finishTalk('meet', old - 1, { summary: 'ок' });
    expect(getState().talks.meet.draft.lines).toHaveLength(1);
    expect(getState().talks.meet.n).toBe(0);
  });
});
