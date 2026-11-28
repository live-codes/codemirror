type IoMode = "normal" | "string" | "tripleString";

interface IoState {
  mode: IoMode;
  commentDepth: number;
}

interface IoStream {
  string: string;
  pos: number;
  next(): string;
  peek(): string;
  eatSpace(): boolean;
  eol(): boolean;
  skipToEnd(): void;
  match(pattern: string | RegExp): RegExpMatchArray | null;
}

const atoms = new Set(["true", "false", "nil"]);

const keywords = new Set([
  "and",
  "break",
  "call",
  "continue",
  "for",
  "foreach",
  "foreachSlot",
  "if",
  "ifFalse",
  "ifNil",
  "ifNonNil",
  "ifTrue",
  "loop",
  "method",
  "or",
  "resend",
  "return",
  "self",
  "super",
  "switch",
  "thisContext",
  "thisLocalContext",
  "thisMessage",
  "try",
  "wait",
  "while",
  "yield",
]);

const protos = new Set([
  "Object",
  "List",
  "Map",
  "Sequence",
  "MutableSequence",
  "Symbol",
  "Number",
  "Block",
  "Call",
  "CFunction",
  "Coroutine",
  "Scheduler",
  "Date",
  "Duration",
  "File",
  "Directory",
  "Path",
  "System",
  "Message",
  "Error",
  "Exception",
  "Compiler",
  "Collector",
  "Debugger",
  "Importer",
  "FileImporter",
  "Vector",
  "Sandbox",
  "Continuation",
  "WeakLink",
  "Profiler",
  "Tag",
  "State",
  "EvalFrame",
  "UnitTest",
  "TestRunner",
  "DirectoryCollector",
  "FileCollector",
  "OperatorTable",
  "Lobby",
  "Protos",
  "Core",
]);

const operator = /^(?:::=|:=|==|!=|<=|>=|<<|>>|\*\*|&&|\|\||\.\.|@@|[+\-*/%&|^~<>!?@=])/;

const readBlockComment = (stream: IoStream, state: IoState) => {
  while (!stream.eol()) {
    if (stream.match("/*")) {
      state.commentDepth++;
      continue;
    }
    if (stream.match("*/")) {
      state.commentDepth--;
      if (state.commentDepth === 0) break;
      continue;
    }
    stream.next();
  }
  return "comment";
};

const readString = (stream: IoStream, state: IoState) => {
  while (!stream.eol()) {
    const char = stream.next();
    if (char === "\\") {
      stream.next();
      continue;
    }
    if (char === '"') {
      state.mode = "normal";
      break;
    }
  }
  return "string";
};

const readTripleString = (stream: IoStream, state: IoState) => {
  while (!stream.eol()) {
    if (stream.match('"""')) {
      state.mode = "normal";
      break;
    }
    stream.next();
  }
  return "string";
};

export const io = {
  name: "io",

  startState: (): IoState => ({ mode: "normal", commentDepth: 0 }),

  token: (stream: IoStream, state: IoState): string | null => {
    if (state.commentDepth > 0) return readBlockComment(stream, state);
    if (state.mode === "string") return readString(stream, state);
    if (state.mode === "tripleString") return readTripleString(stream, state);

    if (stream.eatSpace()) return null;

    if (stream.match("/*")) {
      state.commentDepth = 1;
      return readBlockComment(stream, state);
    }

    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }

    if (stream.peek() === "#") {
      stream.skipToEnd();
      return "comment";
    }

    if (stream.match('"""')) {
      state.mode = "tripleString";
      return readTripleString(stream, state);
    }

    if (stream.peek() === '"') {
      stream.next();
      return readString(stream, state);
    }

    if (stream.match(/^0[xX][0-9a-fA-F]+/)) return "number";
    if (
      stream.match(
        /^(?:\d[\d_]*\.[\d_]*|\.[\d_]+|\d[\d_]*)(?:[eE][+-]?\d+)?/,
      )
    ) {
      return "number";
    }

    if (stream.match(/^\?[A-Za-z_]\w*/)) return "operator";

    const word = stream.match(/^[A-Za-z_]\w*/);
    if (word) {
      const name = word[0];
      if (atoms.has(name)) return "atom";
      if (keywords.has(name)) return "keyword";
      if (protos.has(name)) return "type";
      if (/^\s*\(/.test(stream.string.slice(stream.pos))) {
        return "variableName.function";
      }
      if (/^[A-Z]/.test(name)) return "type";
      return "variable";
    }

    if (stream.match(operator)) return "operator";

    if (stream.match(/^[()[\]{}]/)) return "bracket";

    if (stream.match(/^[,;.]/)) return "punctuation";

    stream.next();
    return null;
  },

  languageData: {
    commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
    closeBrackets: { brackets: ["(", "[", "{", '"'] },
    indentOnInput: /^\s*[)\]}]+$/,
  },
};
