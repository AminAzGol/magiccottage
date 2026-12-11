/** In-memory Storage so shop helpers can run under node:test. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    clear: () => data.clear(),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

function install(name: "localStorage" | "sessionStorage") {
  if (typeof globalThis[name] !== "undefined") return;
  Object.defineProperty(globalThis, name, { value: memoryStorage(), configurable: true });
}

install("localStorage");
install("sessionStorage");
