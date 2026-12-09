// I5's links to the team (F34c): the chat only as https:, the call as tel: with + and digits.
import { describe, expect, it } from "vitest";
import { chatHref, telegramHref, telHref } from "./support-links";

describe("chatHref: Chat with us only for an https: link", () => {
  it.each([
    ["https://chat.drop.et/help", "https://chat.drop.et/help"],
    ["HTTPS://chat.drop.et", "https://chat.drop.et/"],
  ])("%s → %s", (url, href) => expect(chatHref(url)).toBe(href));

  it.each([
    null,
    "",
    "http://chat.drop.et",
    "javascript:alert(1)",
    "tel:+251110000000",
    "//chat.drop.et",
    "not a url",
  ])("%s → no button", (url) => expect(chatHref(url)).toBeNull());
});

describe("telHref: Call us as tel: with the line's + and digits", () => {
  it.each([
    ["+251 11 000 0000", "tel:+251110000000"],
    ["011-000-0000", "tel:0110000000"],
    ["+251 11 000 0000;ext=1<script>", "tel:+251110000000"],
    ["+251 11 000 0000 ext 1", "tel:+251110000000"],
    ["(011) 000-0000", "tel:0110000000"],
    ["+251 11 000 0000 x12", "tel:+251110000000"],
  ])("%s → %s", (phone, href) => expect(telHref(phone)).toBe(href));

  it.each(["", "  ", "+", "12", "+2519XXXXXXXX", "call 011 000 0000"])("%j → no button", (phone) =>
    expect(telHref(phone)).toBeNull(),
  );
});

describe("telegramHref: the desktop Telegram card only for an https: t.me or telegram.me link (F99)", () => {
  it.each([
    ["https://t.me/drop_support", "https://t.me/drop_support"],
    ["https://telegram.me/drop_support", "https://telegram.me/drop_support"],
    ["HTTPS://T.ME/drop_support", "https://t.me/drop_support"],
  ])("%s → %s", (url, href) => expect(telegramHref(url)).toBe(href));

  it.each([
    null,
    "",
    "http://t.me/drop_support",
    "https://chat.drop.et/help",
    "https://t.me.evil.example/drop_support",
    "https://evil.example/t.me/drop_support",
    "https://www.t.me/drop_support",
    "javascript:alert(1)",
    "tg://resolve?domain=drop_support",
  ])("%s → no card", (url) => expect(telegramHref(url)).toBeNull());
});
