import { InMemoryMailer } from "../helpers/in-memory-mailer";

describe("InMemoryMailer", () => {
  it("captures messages instead of sending them", async () => {
    const mailer = new InMemoryMailer();
    await mailer.send({ to: "a@example.test", subject: "Hi", text: "Hello" });
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.last()).toMatchObject({ to: "a@example.test", subject: "Hi" });
  });

  it("finds messages by recipient, ignoring case and whitespace", async () => {
    const mailer = new InMemoryMailer();
    await mailer.send({ to: "Parent@Example.test", subject: "1", text: "x" });
    await mailer.send({ to: "other@example.test", subject: "2", text: "x" });
    expect(mailer.to("  parent@example.TEST ")).toHaveLength(1);
    expect(mailer.to("nobody@example.test")).toEqual([]);
  });

  it("extracts the link from the latest message (for password-reset flows)", async () => {
    const mailer = new InMemoryMailer();
    await mailer.send({
      to: "a@example.test",
      subject: "Reset",
      text: "Old link: http://localhost:3000/reset-password?token=OLD",
    });
    await mailer.send({
      to: "a@example.test",
      subject: "Reset",
      text: "Reset here: http://localhost:3000/reset-password?token=NEW\nThanks",
    });
    expect(mailer.lastLinkTo("a@example.test")).toBe(
      "http://localhost:3000/reset-password?token=NEW",
    );
    expect(mailer.lastLinkTo("none@example.test")).toBeUndefined();
  });

  it("does not let callers mutate stored messages and can be cleared", async () => {
    const mailer = new InMemoryMailer();
    const message = { to: "a@example.test", subject: "Hi", text: "Hello" };
    await mailer.send(message);
    message.subject = "Changed";
    expect(mailer.last()?.subject).toBe("Hi");
    mailer.clear();
    expect(mailer.sent).toEqual([]);
  });
});
