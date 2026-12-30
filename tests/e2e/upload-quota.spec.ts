import { expect, test } from "@playwright/test";
import { cleanupTestUser, registerUser, signInAs, uniqueEmail } from "./helpers";

test.describe("Authenticated image upload quota", () => {
  const email = uniqueEmail("upload");
  const password = "UploadPassword123!";

  test.afterAll(async () => {
    await cleanupTestUser(email);
  });

  test("issues 20 image tokens per UTC day, then rejects the next request", async ({ page }) => {
    await registerUser(page, { name: "E2E Uploader", email, password });
    await signInAs(page, email, password);

    for (let index = 0; index < 21; index += 1) {
      const response = await page.request.post("/api/uploads", {
        data: {
          type: "blob.generate-client-token",
          payload: {
            pathname: `covers/e2e-quota-${index}.png`,
            clientPayload: null,
            multipart: false,
          },
        },
      });
      if (index < 20) {
        expect(response.status(), `token ${index + 1}`).toBe(200);
        expect((await response.json()).clientToken).toBeTruthy();
      } else {
        expect(response.status()).toBe(429);
        expect((await response.json()).error).toContain("Daily upload limit");
      }
    }
  });
});
