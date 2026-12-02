export interface Storage {
  /**
   * Deletes every object under the prefix. Deleting a prefix that holds no
   * objects succeeds. Rejects when the storage service cannot be reached.
   */
  deletePrefix(prefix: string): Promise<void>;
}
