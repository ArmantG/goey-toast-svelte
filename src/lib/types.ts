// @ts-nocheck
import type { Snippet } from 'svelte'

export type GoeyToastType = 'success' | 'error' | 'warning' | 'info' | 'default'
export type GoeyToastPhase = GoeyToastType | 'loading'

export interface GoeyToastAction {
  label: string
  onClick: () => void
  successLabel?: string
}

export interface GoeyToastClassNames {
  wrapper?: string
  icon?: string
  title?: string
  description?: string
  actionButton?: string
}

export interface GoeyToastTimings {
  expandDuration?: number
  collapseDuration?: number
  morphDuration?: number
  displayDuration?: number
}

// Re-map React node to Svelte Snippet
export type SnippetOrString = Snippet | string | undefined | null

export interface GoeyToastOptions {
  id?: string | number
  description?: SnippetOrString
  action?: GoeyToastAction
  icon?: SnippetOrString
  duration?: number
  classNames?: GoeyToastClassNames
  fillColor?: string
  borderColor?: string
  borderWidth?: number
  timing?: GoeyToastTimings
  spring?: boolean
  bounce?: number
}

export interface GoeyPromiseData<T = unknown> {
  loading: string
  success: string | ((data: T) => string)
  error: string | ((error: unknown) => string)
  description?: {
    loading?: SnippetOrString
    success?: SnippetOrString | ((data: T) => SnippetOrString)
    error?: SnippetOrString | ((error: unknown) => SnippetOrString)
  }
  action?: {
    success?: GoeyToastAction
    error?: GoeyToastAction
  }
  classNames?: GoeyToastClassNames
  fillColor?: string
  borderColor?: string
  borderWidth?: number
  timing?: GoeyToastTimings
  spring?: boolean
  bounce?: number
}
