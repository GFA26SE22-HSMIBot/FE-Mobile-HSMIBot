export interface ConversationSummary {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string | null;
}

export interface HistoryPaginationState {
  visibleCount: number;
  hasClickedShowMore: boolean;
  items: ConversationSummary[];
  canShowMoreButton: boolean;
  hasMoreOnScroll: boolean;
}

export const INITIAL_HISTORY_LIMIT = 7;
export const HISTORY_PAGE_INCREMENT = 10;

export function filterConversationHistory(rows: ConversationSummary[], search: string): ConversationSummary[] {
  const query = search.trim().toLowerCase();
  // Creating a conversation and saving its first message are separate requests.
  return rows.filter(({ title, lastMessage }) =>
    lastMessage?.trim() && (!query || title?.toLowerCase().includes(query) || lastMessage.toLowerCase().includes(query)),
  );
}

export function sliceConversationHistory(
  all: ConversationSummary[],
  visibleCount: number,
  hasClickedShowMore: boolean,
): HistoryPaginationState {
  const safeCount = Math.max(INITIAL_HISTORY_LIMIT, visibleCount);
  const items = all.slice(0, safeCount);
  const remaining = all.length > items.length;
  return {
    visibleCount: safeCount,
    hasClickedShowMore,
    items,
    canShowMoreButton: !hasClickedShowMore && all.length > INITIAL_HISTORY_LIMIT,
    hasMoreOnScroll: hasClickedShowMore && remaining,
  };
}
