import React from 'react';
import { Txt } from '../ui';

export function PostText({ text }: { text?: string | null }) {
  if (!text) return null;
  return <Txt size={16} style={{ paddingHorizontal: 14, paddingTop: 10, lineHeight: 24 }}>{text}</Txt>;
}
