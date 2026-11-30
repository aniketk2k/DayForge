import { createContext } from 'react'

export type ToastTone = 'success' | 'error' | 'info'
export type ToastAction = { label: string; onClick: () => void }
export type ToastItem = { id: number; message: string; tone: ToastTone; action?: ToastAction }
export type ToastContextValue = { showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void }

export const ToastContext = createContext<ToastContextValue | null>(null)