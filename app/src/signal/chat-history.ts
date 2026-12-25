// TypeScript fallback; Metro selects .native.ts or .web.ts for the actual platform.
export {
  saveSignalMessage,
  loadSignalConversation,
  loadSignalConversations,
  clearSignalHistory,
} from './chat-history.native';
