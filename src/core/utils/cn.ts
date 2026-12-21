import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind 클래스 합치기: 조건부(clsx) + 충돌 정리(tailwind-merge). shadcn/ui 표준 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
