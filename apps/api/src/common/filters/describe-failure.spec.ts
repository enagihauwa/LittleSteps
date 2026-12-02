import { describeFailure } from "./all-exceptions.filter";

describe("describeFailure (what may be logged about an unexpected error)", () => {
  it("keeps the kind, code and places, and never the message", () => {
    const error = Object.assign(
      new Error('Unique constraint failed on email = "secret-person@example.test"'),
      { code: "P2002" },
    );
    const logged = describeFailure(error);
    expect(logged.type).toBe("Error");
    expect(logged.code).toBe("P2002");
    expect(logged.where.length).toBeGreaterThan(0);
    expect(JSON.stringify(logged)).not.toContain("secret-person");
  });

  it("copes with something that is not an error", () => {
    expect(describeFailure("a string with secret-person@example.test")).toEqual({
      type: "string",
      where: [],
    });
  });
});
