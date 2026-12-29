import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "../src/admin/admin-csv";

describe("admin CSV helpers", () => {
  it("serializes and parses quoted cells with Arabic text", () => {
    const csv = toCsv(
      [{ id: "1", name: "أحمد, \"علي\"", note: "line1\nline2" }],
      [
        { key: "id", label: "id" },
        { key: "name", label: "name" },
        { key: "note", label: "note" }
      ]
    );
    expect(csv.startsWith("\uFEFFid,name,note")).toBe(true);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('أحمد, "علي"');
    expect(rows[0]?.note).toBe("line1\nline2");
  });

  it("handles empty input and blank rows", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("id,name\r\n1,A\r\n\r\n2,B\r\n")).toEqual([
      { id: "1", name: "A" },
      { id: "2", name: "B" }
    ]);
  });
});
