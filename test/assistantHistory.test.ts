import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HISTORY_PAGE_INCREMENT,
  INITIAL_HISTORY_LIMIT,
  sliceConversationHistory,
  type ConversationSummary,
} from '../src/services/assistantPagination.ts';
import { nativeAuthFetch } from '../src/services/nativeAuthFetch.ts';

function makeConversations(count: number): ConversationSummary[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    title: `Chat ${idx + 1}`,
    createdAt: '2026-12-09T10:00:00Z',
    updatedAt: '2026-12-09T10:05:00Z',
    lastMessage: `Message ${idx + 1}`,
  }));
}

test('conversation history paginates 7 -> button disappears +10 -> infinite scroll +10', () => {
  const all = makeConversations(25);

  const initial = sliceConversationHistory(all, INITIAL_HISTORY_LIMIT, false);
  assert.equal(initial.items.length, 7);
  assert.equal(initial.canShowMoreButton, true);
  assert.equal(initial.hasMoreOnScroll, false);

  // Click "Xem thêm" once -> button disappears permanently and +10 items appear (17 total)
  const afterShowMore = sliceConversationHistory(all, INITIAL_HISTORY_LIMIT + HISTORY_PAGE_INCREMENT, true);
  assert.equal(afterShowMore.items.length, 17);
  assert.equal(afterShowMore.canShowMoreButton, false);
  assert.equal(afterShowMore.hasMoreOnScroll, true);

  // Scroll to bottom -> loads +10 more items (capped at 25 total)
  const afterScroll = sliceConversationHistory(
    all,
    INITIAL_HISTORY_LIMIT + HISTORY_PAGE_INCREMENT * 2,
    true,
  );
  assert.equal(afterScroll.items.length, 25);
  assert.equal(afterScroll.canShowMoreButton, false);
  assert.equal(afterScroll.hasMoreOnScroll, false);
});

test('conversation history with <= 7 items hides Show More button', () => {
  const small = makeConversations(7);
  const res = sliceConversationHistory(small, INITIAL_HISTORY_LIMIT, false);
  assert.equal(res.items.length, 7);
  assert.equal(res.canShowMoreButton, false);
  assert.equal(res.hasMoreOnScroll, false);
});

test('nativeAuthFetch does not force application/json Content-Type for FormData uploads', async () => {
  let capturedHeaders: Headers | null = null;
  const formData = new FormData();
  formData.append('file', new Blob(['x'], { type: 'image/png' }), 'avatar.png');

  await nativeAuthFetch(
    '/api/accounts/me/avatar',
    { method: 'POST', body: formData },
    {
      baseUrl: 'https://api.example.com',
      getAccessToken: async () => 'token-123',
      refresh: async () => 'token-123',
      fetch: async (_url, init) => {
        capturedHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify({ data: {} }), { status: 200 });
      },
    },
  );

  assert.ok(capturedHeaders);
  assert.equal((capturedHeaders as Headers).has('Content-Type'), false);
  assert.equal((capturedHeaders as Headers).get('X-Client-Type'), 'mobile');
  assert.equal((capturedHeaders as Headers).get('Authorization'), 'Bearer token-123');
});
