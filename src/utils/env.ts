interface ProcessLike {
  env?: {
    NODE_ENV?: string
  }
}

declare const process: ProcessLike | undefined

export const isNonProductionEnvironment = (): boolean =>
  typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production'
