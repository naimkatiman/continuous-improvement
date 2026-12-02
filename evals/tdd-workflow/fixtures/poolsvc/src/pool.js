// A fixed-size pool of connections.
export function createPool(config, connect) {
  const size = config.maxConn;
  const idle = [];
  let open = 0;

  return {
    size,

    async acquire() {
      if (idle.length > 0) return idle.pop();
      if (open >= size) throw new Error(`pool exhausted (${size} connections)`);
      open += 1;
      return connect();
    },

    release(connection) {
      idle.push(connection);
    },
  };
}
