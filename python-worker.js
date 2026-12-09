importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js");

let pyodide = null;
let isRunning = false;

self.onmessage = async (event) => {
  const msg = event.data || {};

  if (msg.type === "init") {
    try {
      if (!pyodide) {
        pyodide = await loadPyodide({
          indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/"
        });
      }
      self.postMessage({ type: "ready" });
    } catch (error) {
      self.postMessage({ type: "init-error", error: String(error?.stack || error) });
    }
    return;
  }

  if (msg.type === "run") {
    if (!pyodide) {
      self.postMessage({
        type: "result", id: msg.id, output: "", stderr: "",
        error: "Python runtime is not initialized. Reload the page and try again."
      });
      return;
    }
    if (isRunning) {
      self.postMessage({
        type: "result", id: msg.id, output: "", stderr: "",
        error: "A Python program is already running. Wait for it to finish."
      });
      return;
    }

    isRunning = true;
    let output = "";
    let stderr = "";
    const lines = String(msg.input ?? "").replace(/\r/g, "").split("\n");

    try {
      pyodide.setStdin({ stdin: () => lines.length ? lines.shift() : "" });
      pyodide.setStdout({ batched: (line) => { output += line + "\n"; } });
      pyodide.setStderr({ batched: (line) => { stderr += line + "\n"; } });

      pyodide.globals.set("__logiclab_student_code", String(msg.code ?? ""));
      await pyodide.runPythonAsync(
        "exec(compile(__logiclab_student_code, '<student>', 'exec'), {'__name__': '__main__'})"
      );
      self.postMessage({ type: "result", id: msg.id, output, stderr, error: null });
    } catch (error) {
      self.postMessage({
        type: "result", id: msg.id, output, stderr,
        error: String(error?.stack || error)
      });
    } finally {
      try { pyodide.globals.delete("__logiclab_student_code"); } catch (_) {}
      isRunning = false;
    }
  }
};
