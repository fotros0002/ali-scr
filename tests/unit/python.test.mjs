import { describe, it, expect } from "vitest";
import { findPython, runPython } from "../../scripts/python.mjs";

describe("python interpreter selection", () => {
  it("finds a working Python interpreter on this machine", () => {
    const py = findPython();
    expect(py).not.toBeNull();
    expect(typeof py.cmd).toBe("string");
    expect(Array.isArray(py.prefix)).toBe(true);
  });

  it("the selected interpreter actually runs Python", () => {
    const { found, result } = runPython(["-c", "print(2 + 2)"]);
    expect(found).toBe(true);
    expect(result.status).toBe(0);
    expect((result.stdout || "").trim()).toBe("4");
  });

  it("the selected interpreter can verify a zip archive", () => {
    const { found, result } = runPython(["-c", "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); print('entries:',len(z.namelist())); sys.exit(0)", "package.json"], { /* placeholder */ });
    // package.json is not a zip; expect a non-zero exit with a real Python error,
    // proving the interpreter ran (not a missing-command failure).
    expect(found).toBe(true);
    expect(result.status).not.toBe(0);
    const output = (result.stderr || "") + (result.stdout || "");
    expect(output.toLowerCase()).not.toContain("not found");
    expect(output.toLowerCase()).not.toContain("was not found");
  });
});
