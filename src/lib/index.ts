import { toast } from 'svelte-sonner'
import GoeyToaster from './components/GoeyToaster.svelte'
import GoeyToastWrapper from './components/GoeyToastWrapper.svelte'
import PromiseToastWrapper from './components/PromiseToastWrapper.svelte'

import type {
  GoeyPromiseData,
  GoeyToastAction,
  GoeyToastClassNames,
  GoeyToastOptions,
  GoeyToastPhase,
  GoeyToastTimings,
  GoeyToastType,
  SnippetOrString
} from './types'

// Re-export specific types
export type {
  GoeyPromiseData, GoeyToastAction,
  GoeyToastClassNames, GoeyToastOptions, GoeyToastPhase, GoeyToastTimings, GoeyToastType, SnippetOrString
}

export { GoeyToaster }

const COLLAPSE_BUFFER_MS = 1200  // extra time for collapse animation before Sonner removes

function createGoeyToast(title: string, type: GoeyToastType, options?: GoeyToastOptions) {
  const displayDuration = options?.timing?.displayDuration ?? options?.duration ?? 4000
  // Expanded toasts need extra time for the collapse animation before Sonner removes them
  const hasExpandedContent = Boolean(options?.description || options?.action)
  const sonnerDuration = hasExpandedContent ? displayDuration + COLLAPSE_BUFFER_MS : displayDuration

  const toastId = options?.id ?? Math.random().toString(36).slice(2)

  return toast.custom(
    GoeyToastWrapper,
    {
      componentProps: {
        initialPhase: type,
        title,
        type,
        description: options?.description,
        action: options?.action,
        icon: options?.icon,
        classNames: options?.classNames,
        fillColor: options?.fillColor,
        borderColor: options?.borderColor,
        borderWidth: options?.borderWidth,
        timing: options?.timing,
        spring: options?.spring,
        bounce: options?.bounce,
        toastId,
      }
    },
    {
      duration: sonnerDuration,
      id: toastId
    }
  )
}

export const goeyToast = Object.assign(
  (title: string, options?: GoeyToastOptions) => createGoeyToast(title, 'default', options),
  {
    success: (title: string, options?: GoeyToastOptions) =>
      createGoeyToast(title, 'success', options),
    error: (title: string, options?: GoeyToastOptions) => createGoeyToast(title, 'error', options),
    warning: (title: string, options?: GoeyToastOptions) =>
      createGoeyToast(title, 'warning', options),
    info: (title: string, options?: GoeyToastOptions) => createGoeyToast(title, 'info', options),
    promise: <T>(promise: Promise<T>, data: GoeyPromiseData<T>) => {
      const id = Math.random().toString(36).slice(2)
      const displayDuration = data.timing?.displayDuration ?? 4000
      return toast.custom(
        PromiseToastWrapper,
        {
          componentProps: {
            promise,
            data,
            toastId: id
          }
        },
        {
          id,
          // Large but finite: after promise resolves, GoeyToast's internal timer
          // controls the visual collapse; Sonner removes after this duration.
          duration: displayDuration + COLLAPSE_BUFFER_MS + 2000
        }
      )
    },
    dismiss: toast.dismiss
  }
)
