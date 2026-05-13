import { describe, expect, it } from "vitest";

import { hashInviteToken } from "@/lib/security/tokens";

describe("invite tokens", () => {
  it("hashe le token cote serveur", () => {
    const token = "token-de-test-avec-assez-de-longueur-123456789";

    expect(hashInviteToken(token)).not.toBe(token);
    expect(hashInviteToken(token)).toBe(hashInviteToken(token));
    expect(hashInviteToken(`${token}x`)).not.toBe(hashInviteToken(token));
  });
});
