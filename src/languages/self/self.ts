type SelfMode = "normal" | "comment" | "string" | "blockArgs";

interface SelfState {
  mode: SelfMode;
}

interface SelfStream {
  string: string;
  pos: number;
  next(): string;
  peek(): string;
  eatSpace(): boolean;
  eol(): boolean;
  match(pattern: string | RegExp): RegExpMatchArray | null;
}

const atoms = new Set(["nil", "true", "false"]);

const special = new Set(["self", "resend", "thisContext"]);

const protos = new Set([
  "lobby",
  "globals",
  "Object",
  "traits",
  "clonable",
  "vector",
  "list",
  "set",
  "dictionary",
  "byteVector",
  "sequence",
  "number",
  "integer",
  "float",
  "block",
  "mirror",
  "error",
  "message",
  "point",
  "time",
  "date",
  "duration",
  "file",
  "process",
  "scheduler",
]);

const operator = /^(?:<-|->|==|~=|!=|<=|>=|&&|\|\||\^\^|\*\*|\/\/|@@|[+\-*/\\~<>=!@%^&|,?])/;

const readComment = (stream: SelfStream, state: SelfState) => {
  while (!stream.eol()) {
    if (stream.next() === '"') {
      state.mode = "normal";
      break;
    }
  }
  return "comment";
};

const readString = (stream: SelfStream, state: SelfState) => {
  while (!stream.eol()) {
    const char = stream.next();
    if (char === "\\") {
      stream.next();
      continue;
    }
    if (char === "'") {
      if (stream.peek() === "'") {
        stream.next();
        continue;
      }
      state.mode = "normal";
      break;
    }
  }
  return "string";
};

const readBlockArgs = (stream: SelfStream, state: SelfState) => {
  if (stream.eatSpace()) return null;
  if (stream.match("|")) {
    state.mode = "normal";
    return "bracket";
  }
  if (stream.match(/^:[A-Za-z_]\w*/)) return "variable-2";
  if (stream.match(/^[A-Za-z_]\w*/)) return "variable-2";
  if (stream.match(/^[.;,]/)) return "punctuation";
  stream.next();
  return null;
};

export const self = {
  name: "self",

  startState: (): SelfState => ({ mode: "normal" }),

  token: (stream: SelfStream, state: SelfState): string | null => {
    if (state.mode === "comment") return readComment(stream, state);
    if (state.mode === "string") return readString(stream, state);
    if (state.mode === "blockArgs") return readBlockArgs(stream, state);

    if (stream.eatSpace()) return null;

    if (stream.peek() === '"') {
      stream.next();
      return readComment(stream, state);
    }

    if (stream.peek() === "'") {
      stream.next();
      return readString(stream, state);
    }

    if (stream.match("(|") || stream.match("|)")) return "bracket";

    if (stream.match("[|")) {
      state.mode = "blockArgs";
      return "bracket";
    }

    if (stream.match(/^[()[\]{}]/)) return "bracket";

    if (stream.match(/^\d+[rR][0-9A-Za-z]+/)) return "number";
    if (stream.match(/^\d+\.\d+(?:[eE][+-]?\d+)?/)) return "number";
    if (stream.match(/^\d+[eE][+-]?\d+/)) return "number";
    if (stream.match(/^\d+/)) return "number";

    if (stream.match(/^_[A-Za-z]\w*:?/)) return "keyword";

    if (stream.match(/^[A-Za-z_]\w*:(?!=)/)) return "keyword";

    const word = stream.match(/^[A-Za-z_]\w*/);
    if (word) {
      const name = word[0];
      if (atoms.has(name)) return "atom";
      if (special.has(name)) return "keyword";
      if (protos.has(name)) return "type";
      if (/^\s*(?:<-|=)(?!=)/.test(stream.string.slice(stream.pos))) {
        return "def";
      }
      return "variable";
    }

    if (stream.match(operator)) return "operator";

    if (stream.match(/^[.;:]/)) return "punctuation";

    stream.next();
    return null;
  },

  languageData: {
    commentTokens: { block: { open: '"', close: '"' } },
    closeBrackets: { brackets: ["(", "[", "'"] },
    indentOnInput: /^\s*[\]|)]+$/,
  },
};
