import {
  asDate,
  formatShortDate,
  type SubmissionStatus,
  type TimestampLike,
} from '@engagement/shared';

export function setText(selector: string, value: string): void {
  const node = document.querySelector<HTMLElement>(selector);
  if (node) node.textContent = value;
}

export function clearNode(node: HTMLElement | null | undefined): void {
  if (node) node.replaceChildren();
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function badge(text: string, className = ''): HTMLSpanElement {
  return el('span', `badge ${className}`.trim(), text);
}

export type MessageKind = 'error' | 'success' | 'info';

export function showMessage(
  errorNode: HTMLElement | null | undefined,
  successNode: HTMLElement | null | undefined,
  kind: MessageKind,
  message: string,
): void {
  errorNode?.classList.add('hidden');
  successNode?.classList.add('hidden');
  const target = kind === 'error' ? errorNode : successNode;
  if (target) {
    target.textContent = message;
    target.classList.remove('hidden');
  }
}

export function formatDashboardDate(value: unknown, fallback = 'Date inconnue'): string {
  const date = asDate(value as TimestampLike | null | undefined);
  return date && !Number.isNaN(date.getTime()) ? formatShortDate(date) : fallback;
}

export function statusBadgeClass(status: SubmissionStatus | string): string {
  if (status === 'valide') return 'bg-success/10 text-success';
  if (status === 'rejete') return 'bg-danger/10 text-danger';
  return 'bg-pending/10 text-pending';
}
