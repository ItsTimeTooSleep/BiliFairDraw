export type CollectionState =
  'scheduled' | 'running' | 'failed' | 'frozen' | 'reviewing' | 'complete'
export type CollectionReport = {
  method: 'server' | 'extension' | 'import'
  state: CollectionState
  started?: number
  collected?: number
  raw?: number
  authenticated?: boolean
  error?: string
  attempts?: number
}
export type BiliSession = {
  state: 'waiting' | 'scanned' | 'connected' | 'expired' | 'off'
  expires?: number
  name?: string
  uid?: string
  url?: string
}
